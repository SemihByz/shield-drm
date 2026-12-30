from datetime import datetime, timedelta, timezone
import hashlib

import pymupdf
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.crypto import generate_license_key
from app.core.security import generate_api_key, hash_password
from app.models.activation import Activation
from app.models.download_log import DownloadLog
from app.models.license import EmailStatus, License, LicenseStatus
from app.models.product import Product
from app.models.user import User
from app.services.storage_service import has_product_pdf, save_product_pdf


def _generate_sample_ebook_pdf() -> bytes:
    """Create a clean 3-page sample PDF via PyMuPDF for instant live demo testing."""
    doc = pymupdf.open()

    pages_content = [
        (
            "ShieldDRM — Dijital Urun Koruma Rehberi",
            "Ornek Korumali PDF Kopyasi (Canli Demo)",
            [
                "Bu belge, ShieldDRM canli demosu icin otomatik olarak uretilmistir.",
                "Bu dosyayi teslimat linkinden indirdiginizde her sayfasina hem zarif bir",
                "gorunur filigran hem de 3 katmanli gorunmez adli bilisim izi islenir.",
                "",
                "Nasil Test Edebilirsiniz?",
                "1. Musteriler & Erisim sekmesinden herhangi bir lisansin teslimat linkini acin.",
                "2. Filigranli PDF kopyasini bilgisayariniza indirin.",
                "3. Sizinti Kontrolu ekranina geri donup indirdiginiz PDF'i surukleyip birakin.",
                "4. ShieldDRM bu kopyanin hangi musteri tarafindan indirildigini aninda cozer.",
            ],
        ),
        (
            "Bolum 1: Neden Cok Katmanli Iz?",
            "Gorunur filigran tek basina yeterli degildir",
            [
                "Klasik PDF filigranlari bazi araclarla kirpilabilir veya ust verileri",
                "(metadata) sifirlanabilir. ShieldDRM buna karsi uc bagimsiz katman kullanir:",
                "",
                "- Katman 1: Sifreli (Fernet) belge ust verisi",
                "- Katman 2A/2B: Sayfa ici gorunmez karakter araligi steganografisi",
                "- Katman 2C: Yeniden boyutlandirmaya dayanikli mikro-vektor kare izi",
                "- Katman 3: Okunabilirligi bozmayan zarif gorunur alici damgasi",
            ],
        ),
        (
            "Bolum 2: Cihaz Limiti ve Tek Tikla Iptal",
            "Izinsiz paylasimi gercek zamanli durdurun",
            [
                "Her urun icin maksimum cihaz ve IP siniri belirleyebilirsiniz.",
                "Lisans anahtari limitin uzerinde bir cihaza aktarildiginda sistem",
                "otomatik olarak erisimi engeller.",
                "",
                "Supheli bir sizinti tespit ettiginizde tek tikla erisimi kapatarak",
                "gelecekteki tum indirme ve cihaz aktivasyonlarini aninda sonlandirirsiniz.",
            ],
        ),
    ]

    for idx, (title, subtitle, lines) in enumerate(pages_content, start=1):
        page = doc.new_page(width=595, height=842)
        # Subtle editorial header bar
        header_rect = pymupdf.Rect(0, 0, 595, 92)
        page.draw_rect(header_rect, color=None, fill=(0.059, 0.239, 0.18))
        page.insert_text(
            (48, 42),
            "SHIELDDRM CANLI DEMO",
            fontsize=9.5,
            fontname="helv",
            color=(0.73, 0.96, 0.81),
        )
        page.insert_text(
            (48, 68),
            title,
            fontsize=18,
            fontname="helv",
            color=(1, 1, 1),
        )
        page.insert_text(
            (48, 128),
            subtitle,
            fontsize=12,
            fontname="helv",
            color=(0.17, 0.42, 0.31),
        )
        page.draw_line((48, 140), (547, 140), color=(0.86, 0.9, 0.87), width=1)

        y = 172
        for line in lines:
            page.insert_text(
                (48, y),
                line,
                fontsize=11,
                fontname="helv",
                color=(0.15, 0.22, 0.19),
            )
            y += 22

        page.insert_text(
            (500, 800),
            f"Sayfa {idx} / 3",
            fontsize=9,
            fontname="helv",
            color=(0.5, 0.58, 0.54),
        )

    pdf_bytes = doc.tobytes(garbage=4, deflate=True)
    doc.close()
    return pdf_bytes


async def ensure_demo_seller_and_data(db: AsyncSession) -> User:
    """Idempotently provision the live demo seller account, sample PDFs, licenses, and logs."""
    demo_email = settings.DEMO_EMAIL.lower()
    result = await db.execute(select(User).where(User.email == demo_email))
    user = result.scalar_one_or_none()

    if user is None:
        user = User(
            email=demo_email,
            password_hash=hash_password("ShieldDemo2026!"),
            full_name="ShieldDRM Demo Stüdyo",
            api_key=generate_api_key(),
            is_active=True,
        )
        db.add(user)
        await db.flush()

    existing_products = (
        await db.execute(select(Product).where(Product.seller_id == user.id))
    ).scalars().all()

    if existing_products:
        # Ensure primary product still has its PDF in storage (e.g., after fresh container boot)
        primary = existing_products[0]
        if not has_product_pdf(primary.file_path):
            pdf_bytes = _generate_sample_ebook_pdf()
            primary.file_path = await save_product_pdf(primary.id, pdf_bytes)
            primary.original_filename = "ShieldDRM-Ornek-Rehber.pdf"
            primary.file_size_bytes = len(pdf_bytes)
            await db.commit()
        return user

    # Create 2 realistic products
    pdf_bytes = _generate_sample_ebook_pdf()

    p1 = Product(
        seller_id=user.id,
        name="Modern UI Tasarım Rehberi (2026)",
        description="120 sayfalık tasarım sistemi ve arayüz pratikleri e-kitabı.",
        slug_prefix="UI26",
        max_devices=2,
        max_ips=3,
    )
    p2 = Product(
        seller_id=user.id,
        name="Python Otomasyon El Kitabı",
        description="İçerik üreticileri ve geliştiriciler için pratik otomasyon şablonları.",
        slug_prefix="PYTH",
        max_devices=2,
        max_ips=3,
    )
    db.add_all([p1, p2])
    await db.flush()

    p1.file_path = await save_product_pdf(p1.id, pdf_bytes)
    p1.original_filename = "Modern-UI-Tasarim-Rehberi-2026.pdf"
    p1.file_size_bytes = len(pdf_bytes)

    p2.file_path = await save_product_pdf(p2.id, pdf_bytes)
    p2.original_filename = "Python-Otomasyon-El-Kitabi.pdf"
    p2.file_size_bytes = len(pdf_bytes)

    now = datetime.now(timezone.utc)

    # Create 3 realistic licenses
    key1, sig1 = generate_license_key(p1.id, p1.slug_prefix)
    lic1 = License(
        product_id=p1.id,
        license_key=key1,
        customer_name="Zeynep Kaya",
        customer_email="zeynep.kaya@ornek.com",
        status=LicenseStatus.ACTIVE.value,
        signature=sig1,
        email_status=EmailStatus.SENT.value,
        created_at=now - timedelta(hours=6),
    )

    key2, sig2 = generate_license_key(p2.id, p2.slug_prefix)
    lic2 = License(
        product_id=p2.id,
        license_key=key2,
        customer_name="Mert Demir",
        customer_email="mert.demir@ornek.com",
        status=LicenseStatus.ACTIVE.value,
        signature=sig2,
        email_status=EmailStatus.SENT.value,
        created_at=now - timedelta(days=1),
    )

    key3, sig3 = generate_license_key(p1.id, p1.slug_prefix)
    lic3 = License(
        product_id=p1.id,
        license_key=key3,
        customer_name="Caner Aydın",
        customer_email="caner.aydin@ornek.com",
        status=LicenseStatus.REVOKED.value,
        signature=sig3,
        email_status=EmailStatus.SENT.value,
        created_at=now - timedelta(days=3),
    )

    db.add_all([lic1, lic2, lic3])
    await db.flush()

    # Add realistic device activations
    db.add_all(
        [
            Activation(
                license_id=lic1.id,
                hwid_fingerprint="HWID-MACBOOK-ZEYNEP-01",
                ip_address="88.241.14.22",
                device_label="MacBook Air M3",
                first_activated_at=now - timedelta(hours=5),
                last_seen_at=now - timedelta(minutes=18),
            ),
            Activation(
                license_id=lic1.id,
                hwid_fingerprint="HWID-IPAD-ZEYNEP-02",
                ip_address="88.241.14.22",
                device_label="iPad Pro",
                first_activated_at=now - timedelta(hours=3),
                last_seen_at=now - timedelta(hours=2),
            ),
            Activation(
                license_id=lic2.id,
                hwid_fingerprint="HWID-WIN-MERT-01",
                ip_address="176.88.45.109",
                device_label="Windows Dizüstü",
                first_activated_at=now - timedelta(hours=20),
                last_seen_at=now - timedelta(hours=4),
            ),
        ]
    )

    # Add realistic download logs
    db.add_all(
        [
            DownloadLog(
                license_id=lic1.id,
                product_id=p1.id,
                ip_address="88.241.14.22",
                user_agent="Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari/605.1.15",
                forensic_hash=hashlib.sha256(f"{lic1.id}-demo-1".encode()).hexdigest(),
                downloaded_at=now - timedelta(hours=5),
            ),
            DownloadLog(
                license_id=lic2.id,
                product_id=p2.id,
                ip_address="176.88.45.109",
                user_agent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0",
                forensic_hash=hashlib.sha256(f"{lic2.id}-demo-2".encode()).hexdigest(),
                downloaded_at=now - timedelta(hours=19),
            ),
            DownloadLog(
                license_id=lic3.id,
                product_id=p1.id,
                ip_address="95.70.192.41",
                user_agent="Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0",
                forensic_hash=hashlib.sha256(f"{lic3.id}-demo-3".encode()).hexdigest(),
                downloaded_at=now - timedelta(days=2),
            ),
        ]
    )

    await db.commit()
    return user
