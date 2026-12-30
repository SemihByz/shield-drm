from pathlib import Path
from typing import AsyncGenerator

import pymupdf
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings
from app.core.database import Base, get_db
from app.main import app

TEST_DB_URL = "sqlite+aiosqlite:///:memory:"


def _create_sample_pdf_bytes() -> bytes:
    doc = pymupdf.open()
    page = doc.new_page(width=595, height=842)
    page.insert_text((72, 100), "Delivery Portal Test PDF", fontsize=16)
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


@pytest.fixture
async def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> AsyncGenerator[AsyncClient, None]:
    monkeypatch.setattr(settings, "STORAGE_DIR", str(tmp_path / "originals"))

    engine = create_async_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
    session_factory = async_sessionmaker(
        bind=engine, class_=AsyncSession, expire_on_commit=False
    )

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async def override_get_db() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()
    await engine.dispose()


async def test_delivery_portal_and_email_status(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # 1. Register & login seller
    await client.post(
        "/api/v1/auth/register",
        json={
            "email": "seller_delivery@example.com",
            "password": "StrongPassword123!",
            "full_name": "Delivery Seller",
        },
    )
    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": "seller_delivery@example.com", "password": "StrongPassword123!"},
    )
    headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

    # 2. Create product & upload PDF
    prod_res = await client.post(
        "/api/v1/products",
        headers=headers,
        json={"name": "SMTP Delivery Guide", "slug_prefix": "DELIV", "max_devices": 2},
    )
    product_id = prod_res.json()["id"]

    await client.post(
        f"/api/v1/products/{product_id}/upload",
        headers=headers,
        files={"file": ("delivery-guide.pdf", _create_sample_pdf_bytes(), "application/pdf")},
    )

    # 3. Create license with send_email=False (returns delivery_url)
    lic_res = await client.post(
        "/api/v1/licenses",
        headers=headers,
        json={
            "product_id": product_id,
            "customer_name": "Deniz Buyer",
            "customer_email": "deniz@example.com",
            "send_email": False,
        },
    )
    assert lic_res.status_code == 201
    lic_data = lic_res.json()
    assert lic_data["email_status"] == "skipped"
    assert lic_data["delivery_url"] is not None
    token = lic_data["delivery_url"].split("/download/")[-1]

    # 4. Fetch delivery portal info
    info_res = await client.get(f"/api/v1/delivery/{token}/info")
    assert info_res.status_code == 200
    info = info_res.json()
    assert info["product_name"] == "SMTP Delivery Guide"
    assert info["license_key"] == lic_data["license_key"]
    assert info["has_pdf"] is True

    # 5. One-click watermarked PDF download via delivery token
    dl_res = await client.get(f"/api/v1/delivery/{token}/download")
    assert dl_res.status_code == 200
    assert dl_res.headers["content-type"] == "application/pdf"
    doc = pymupdf.open(stream=dl_res.content, filetype="pdf")
    assert "Deniz Buyer" in doc[0].get_text()
    doc.close()

    # 6. Resend email with unconfigured SMTP -> marks email_status="failed" with clear error
    monkeypatch.setattr(settings, "SMTP_USER", "")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "")
    resend_fail = await client.post(
        f"/api/v1/licenses/{lic_data['id']}/resend-email",
        headers=headers,
        json={"attach_pdf": False},
    )
    assert resend_fail.status_code == 200
    assert resend_fail.json()["email_status"] == "failed"
    assert resend_fail.json()["email_error"] is not None

    # 7. Resend email with mocked SMTP transport -> marks email_status="sent"
    sent_messages = []

    def fake_send_smtp(**kwargs):
        sent_messages.append(kwargs)

    monkeypatch.setattr(
        "app.services.email_service._send_smtp_sync",
        lambda recipient_email, subject, html_body, text_body, attachment_bytes=None, attachment_filename=None: sent_messages.append(
            {
                "to": recipient_email,
                "subject": subject,
                "has_attachment": attachment_bytes is not None,
            }
        ),
    )
    resend_ok = await client.post(
        f"/api/v1/licenses/{lic_data['id']}/resend-email",
        headers=headers,
        json={"attach_pdf": True},
    )
    assert resend_ok.status_code == 200
    assert resend_ok.json()["email_status"] == "sent"
    assert resend_ok.json()["email_error"] is None
    assert len(sent_messages) == 1
    assert sent_messages[0]["has_attachment"] is True
