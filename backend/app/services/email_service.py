import asyncio
import base64
from email.mime.application import MIMEApplication
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr
import html
import logging
import smtplib
from typing import Optional, Tuple
from urllib.parse import quote

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.security import create_delivery_token
from app.models.license import EmailStatus, License
from app.services.pdf_watermark import apply_dynamic_watermark
from app.services.storage_service import read_product_pdf_bytes

logger = logging.getLogger("itp_platform.email")


def build_delivery_url(license_key: str, product_id: str) -> str:
    """Construct the customer one-click delivery portal URL (static-export & GitHub Pages friendly)."""
    token = create_delivery_token(license_key=license_key, product_id=product_id)
    base_url = settings.FRONTEND_URL.rstrip("/")
    return f"{base_url}/download/?token={quote(token, safe='')}"


def _build_html_body(
    customer_name: str,
    product_name: str,
    license_key: str,
    max_devices: int,
    delivery_url: str,
    has_attachment: bool,
) -> str:
    safe_name = html.escape(customer_name)
    safe_product = html.escape(product_name)
    safe_key = html.escape(license_key)
    safe_url = html.escape(delivery_url)
    attachment_note = (
        "<p style='font-size:13px;color:#4B665A;margin-top:16px;'>"
        "Not: Adınıza özel filigranlanmış PDF dosyası bu e-postaya ek olarak da iliştirilmiştir."
        "</p>"
        if has_attachment
        else ""
    )

    return f"""<!DOCTYPE html>
<html lang="tr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#FAFBF9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #DFE8E1;">
          <tr>
            <td style="background:#0F3D2E;padding:24px 32px;color:#ffffff;">
              <div style="font-size:18px;font-weight:700;letter-spacing:-0.3px;">ShieldDRM</div>
              <div style="font-size:12px;color:#BBF7D0;margin-top:4px;">Güvenli Dijital Ürün Teslimatı</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px 0;font-size:20px;color:#0F3D2E;">Merhaba {safe_name},</h1>
              <p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#3B5449;">
                <strong>{safe_product}</strong> ürünü için erişiminiz hazırlandı. Aşağıdaki bağlantıdan adınıza özel PDF kopyanızı güvenle indirebilirsiniz.
              </p>

              <div style="background:#F4F8F5;border:1px solid #D4E4DA;border-radius:12px;padding:18px;text-align:center;margin:20px 0;">
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#526F62;margin-bottom:6px;">Erişim / Lisans Kodunuz</div>
                <div style="font-family:'Courier New',Courier,monospace;font-size:20px;font-weight:700;color:#0F3D2E;letter-spacing:1px;">{safe_key}</div>
                <div style="font-size:12px;color:#526F62;margin-top:8px;">Maksimum Cihaz Hakkı: <strong>{max_devices} cihaz</strong></div>
              </div>

              <div style="text-align:center;margin:28px 0;">
                <a href="{safe_url}" style="display:inline-block;background:#0F3D2E;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 28px;border-radius:10px;">
                  Dosyayı Görüntüle ve İndir
                </a>
              </div>

              {attachment_note}

              <p style="margin:24px 0 0 0;font-size:12px;color:#6A8377;line-height:1.5;border-top:1px solid #E6EEE8;padding-top:16px;">
                Bu teslimat bağlantısı güvenliğiniz için {settings.DELIVERY_TOKEN_EXPIRE_HOURS} saat boyunca geçerlidir. İndirilen kopya yalnızca size özel kişisel iz içerir.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


def _send_smtp_sync(
    recipient_email: str,
    subject: str,
    html_body: str,
    text_body: str,
    attachment_bytes: Optional[bytes] = None,
    attachment_filename: Optional[str] = None,
) -> None:
    """Send an email synchronously via SMTP (STARTTLS on 587 or SSL on 465)."""
    smtp_user = (settings.SMTP_USER or "").strip()
    smtp_password = (settings.SMTP_PASSWORD or "").strip()

    if (
        not smtp_user
        or not smtp_password
        or smtp_user == "seninmailin@gmail.com"
        or smtp_password == "16_haneli_uygulama_sifresi"
    ):
        raise ValueError(
            "E-posta servisi yapılandırılmamış. RESEND_API_KEY veya SMTP bilgilerini tanımlayın (teslimat bağlantısını her zaman kopyalayabilirsiniz)."
        )

    msg = MIMEMultipart("mixed")
    msg["Subject"] = subject
    msg["From"] = formataddr((settings.SMTP_FROM_NAME, smtp_user))
    msg["To"] = recipient_email

    alt_part = MIMEMultipart("alternative")
    alt_part.attach(MIMEText(text_body, "plain", "utf-8"))
    alt_part.attach(MIMEText(html_body, "html", "utf-8"))
    msg.attach(alt_part)

    if attachment_bytes is not None:
        pdf_part = MIMEApplication(attachment_bytes, _subtype="pdf")
        safe_name = attachment_filename or "licensed-product.pdf"
        pdf_part.add_header("Content-Disposition", "attachment", filename=safe_name)
        msg.attach(pdf_part)

    port = int(settings.SMTP_PORT)
    if port == 465 or not settings.SMTP_USE_TLS:
        with smtplib.SMTP_SSL(settings.SMTP_HOST, port, timeout=20) as server:
            server.login(smtp_user, smtp_password)
            server.send_message(msg)
    else:
        with smtplib.SMTP(settings.SMTP_HOST, port, timeout=20) as server:
            server.ehlo()
            server.starttls()
            server.ehlo()
            server.login(smtp_user, smtp_password)
            server.send_message(msg)


async def _send_via_resend(
    recipient_email: str,
    subject: str,
    html_body: str,
    text_body: str,
    attachment_bytes: Optional[bytes] = None,
    attachment_filename: Optional[str] = None,
) -> None:
    """Send email via Resend HTTPS API (works reliably on cloud hosts like Render)."""
    payload: dict = {
        "from": settings.RESEND_FROM_EMAIL,
        "to": [recipient_email],
        "subject": subject,
        "html": html_body,
        "text": text_body,
    }
    if attachment_bytes is not None:
        payload["attachments"] = [
            {
                "filename": attachment_filename or "licensed-product.pdf",
                "content": base64.b64encode(attachment_bytes).decode("ascii"),
            }
        ]

    async with httpx.AsyncClient(timeout=20.0) as client:
        res = await client.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {settings.RESEND_API_KEY.strip()}",
                "Content-Type": "application/json",
            },
            json=payload,
        )
        if res.status_code >= 400:
            raise ValueError(f"Resend API hatası ({res.status_code}): {res.text}")


async def deliver_license_email(
    db: AsyncSession,
    license_obj: License,
    attach_pdf: bool = False,
) -> Tuple[bool, Optional[str]]:
    """Send the license delivery email via Resend API or SMTP and update email_status."""
    product = license_obj.product
    delivery_url = build_delivery_url(
        license_key=license_obj.license_key,
        product_id=license_obj.product_id,
    )

    attachment_bytes: Optional[bytes] = None
    attachment_filename: Optional[str] = None
    if attach_pdf and product.file_path:
        source_bytes = await read_product_pdf_bytes(product.file_path)
        if source_bytes:
            pdf_stream, _ = await asyncio.to_thread(
                apply_dynamic_watermark,
                source_bytes=source_bytes,
                customer_name=license_obj.customer_name,
                customer_email=license_obj.customer_email,
                license_key=license_obj.license_key,
                product_id=product.id,
                ip_address="email-delivery",
                license_id=license_obj.id,
            )
            attachment_bytes = pdf_stream.read()
            attachment_filename = (
                product.original_filename or f"{product.slug_prefix.lower()}.pdf"
            )

    subject = f"Erişiminiz Hazır: {product.name} — ShieldDRM"
    text_body = (
        f"Merhaba {license_obj.customer_name},\n\n"
        f"{product.name} ürünü için erişim kodunuz: {license_obj.license_key}\n"
        f"Maksimum cihaz hakkı: {product.max_devices}\n"
        f"Dosyayı görüntülemek ve indirmek için: {delivery_url}\n"
    )
    html_body = _build_html_body(
        customer_name=license_obj.customer_name,
        product_name=product.name,
        license_key=license_obj.license_key,
        max_devices=product.max_devices,
        delivery_url=delivery_url,
        has_attachment=attachment_bytes is not None,
    )

    try:
        if settings.RESEND_API_KEY.strip():
            await _send_via_resend(
                recipient_email=license_obj.customer_email,
                subject=subject,
                html_body=html_body,
                text_body=text_body,
                attachment_bytes=attachment_bytes,
                attachment_filename=attachment_filename,
            )
        else:
            await asyncio.to_thread(
                _send_smtp_sync,
                license_obj.customer_email,
                subject,
                html_body,
                text_body,
                attachment_bytes,
                attachment_filename,
            )
        license_obj.email_status = EmailStatus.SENT.value
        license_obj.email_error = None
        await db.commit()
        logger.info(
            "License delivery email sent to %s for license %s",
            license_obj.customer_email,
            license_obj.license_key,
        )
        return True, None
    except smtplib.SMTPAuthenticationError as exc:
        err_msg = f"SMTP Kimlik Doğrulama Hatası ({exc.smtp_code}): SMTP kullanıcı bilgilerini kontrol edin."
        license_obj.email_status = EmailStatus.FAILED.value
        license_obj.email_error = err_msg
        await db.commit()
        return False, err_msg
    except (smtplib.SMTPException, OSError, ValueError, httpx.HTTPError) as exc:
        err_msg = str(exc)
        license_obj.email_status = EmailStatus.FAILED.value
        license_obj.email_error = err_msg
        await db.commit()
        return False, err_msg


async def send_license_email_background(
    license_id: str,
    attach_pdf: bool = False,
) -> None:
    """FastAPI BackgroundTasks entrypoint with an isolated async DB session."""
    async with AsyncSessionLocal() as db:
        stmt = (
            select(License)
            .where(License.id == license_id)
            .options(selectinload(License.product))
        )
        result = await db.execute(stmt)
        license_obj = result.scalar_one_or_none()
        if not license_obj:
            return
        await deliver_license_email(db=db, license_obj=license_obj, attach_pdf=attach_pdf)
