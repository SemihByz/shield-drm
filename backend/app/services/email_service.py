import asyncio
from email.mime.application import MIMEApplication
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr
import html
import logging
from pathlib import Path
import smtplib
from typing import Optional, Tuple

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.core.security import create_delivery_token
from app.models.license import EmailStatus, License
from app.services.pdf_watermark import apply_dynamic_watermark

logger = logging.getLogger("itp_platform.email")


def build_delivery_url(license_key: str, product_id: str) -> str:
    """Construct the customer one-click delivery portal URL."""
    token = create_delivery_token(license_key=license_key, product_id=product_id)
    base_url = settings.FRONTEND_URL.rstrip("/")
    return f"{base_url}/download/{token}"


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
        "<p style='font-size:13px;color:#475569;margin-top:16px;'>"
        "Not: Adınıza özel filigranlanmış PDF dosyası bu e-postaya ek olarak da iliştirilmiştir."
        "</p>"
        if has_attachment
        else ""
    )

    return f"""<!DOCTYPE html>
<html lang="tr">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:#0f172a;padding:24px 32px;color:#ffffff;">
              <div style="font-size:18px;font-weight:700;letter-spacing:-0.3px;">ShieldDRM</div>
              <div style="font-size:12px;color:#94a3b8;margin-top:4px;">Dijital Ürün &amp; Lisans Teslimat Servisi</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 12px 0;font-size:20px;color:#0f172a;">Merhaba {safe_name},</h1>
              <p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#334155;">
                <strong>{safe_product}</strong> ürünü için lisansınız oluşturuldu. Aşağıdaki lisans anahtarını kullanarak ürününüzü aktive edebilir ve adınıza özel filigranlanmış PDF kopyasını indirebilirsiniz.
              </p>

              <div style="background:#f8fafc;border:1px dashed #cbd5e1;border-radius:12px;padding:18px;text-align:center;margin:20px 0;">
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#64748b;margin-bottom:6px;">Lisans Anahtarınız</div>
                <div style="font-family:'Courier New',Courier,monospace;font-size:20px;font-weight:700;color:#059669;letter-spacing:1px;">{safe_key}</div>
                <div style="font-size:12px;color:#64748b;margin-top:8px;">Maksimum Cihaz Limiti: <strong>{max_devices} cihaz</strong></div>
              </div>

              <div style="text-align:center;margin:28px 0;">
                <a href="{safe_url}" style="display:inline-block;background:#10b981;color:#022c22;text-decoration:none;font-weight:700;font-size:15px;padding:14px 28px;border-radius:10px;">
                  Ürünü Görüntüle ve Filigranlı PDF İndir
                </a>
              </div>

              {attachment_note}

              <p style="margin:24px 0 0 0;font-size:12px;color:#94a3b8;line-height:1.5;border-top:1px solid #e2e8f0;padding-top:16px;">
                Bu teslimat bağlantısı güvenliğiniz için {settings.DELIVERY_TOKEN_EXPIRE_HOURS} saat boyunca geçerlidir. İndirilen PDF dosyaları adınıza özel görünür ve görünmez adli bilişim (forensic) filigranı içerir.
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
            "SMTP kimlik bilgileri yapılandırılmamış. backend/.env dosyasında SMTP_USER ve SMTP_PASSWORD değerlerini güncelleyin."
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
        pdf_part.add_header(
            "Content-Disposition", "attachment", filename=safe_name
        )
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


async def deliver_license_email(
    db: AsyncSession,
    license_obj: License,
    attach_pdf: bool = False,
) -> Tuple[bool, Optional[str]]:
    """
    Send the real SMTP license delivery email for a License (with product loaded),
    updating email_status and email_error in the database.
    """
    product = license_obj.product
    delivery_url = build_delivery_url(
        license_key=license_obj.license_key,
        product_id=license_obj.product_id,
    )

    attachment_bytes: Optional[bytes] = None
    attachment_filename: Optional[str] = None
    if attach_pdf and product.file_path and Path(product.file_path).is_file():
        pdf_stream, _ = await asyncio.to_thread(
            apply_dynamic_watermark,
            source_path=product.file_path,
            customer_name=license_obj.customer_name,
            customer_email=license_obj.customer_email,
            license_key=license_obj.license_key,
            product_id=product.id,
            ip_address="smtp-delivery",
            license_id=license_obj.id,
        )
        attachment_bytes = pdf_stream.read()
        attachment_filename = (
            product.original_filename or f"{product.slug_prefix.lower()}.pdf"
        )

    subject = f"Lisansınız Hazır: {product.name} - Dijital Ürün Teslimatı"
    text_body = (
        f"Merhaba {license_obj.customer_name},\n\n"
        f"{product.name} ürünü için lisans anahtarınız: {license_obj.license_key}\n"
        f"Maksimum cihaz limiti: {product.max_devices}\n"
        f"Ürünü görüntülemek ve filigranlı PDF indirmek için: {delivery_url}\n"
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
        err_msg = f"SMTP Kimlik Doğrulama Hatası ({exc.smtp_code}): Gmail Uygulama Şifresi veya SMTP kullanıcı bilgilerini kontrol edin."
        license_obj.email_status = EmailStatus.FAILED.value
        license_obj.email_error = err_msg
        await db.commit()
        logger.error("SMTPAuthenticationError for %s: %s", license_obj.license_key, exc)
        return False, err_msg
    except (smtplib.SMTPException, OSError, ValueError) as exc:
        err_msg = str(exc)
        license_obj.email_status = EmailStatus.FAILED.value
        license_obj.email_error = err_msg
        await db.commit()
        logger.error("Email delivery failed for %s: %s", license_obj.license_key, exc)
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
            logger.warning("Background email skipped; license %s not found.", license_id)
            return
        await deliver_license_email(db=db, license_obj=license_obj, attach_pdf=attach_pdf)
