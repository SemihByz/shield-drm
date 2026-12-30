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
    for page_num in range(1, 3):
        page = doc.new_page(width=595, height=842)
        page.insert_text((72, 100), f"Sample Digital Book - Page {page_num}", fontsize=16)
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


async def test_dynamic_pdf_watermark_and_forensic_inspection(client: AsyncClient) -> None:
    # 1. Register & login seller
    await client.post(
        "/api/v1/auth/register",
        json={
            "email": "author@example.com",
            "password": "StrongPassword123!",
            "full_name": "Author Seller",
        },
    )
    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": "author@example.com", "password": "StrongPassword123!"},
    )
    headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

    # 2. Create product & upload sample PDF
    prod_res = await client.post(
        "/api/v1/products",
        headers=headers,
        json={"name": "Forensic Guide", "slug_prefix": "BOOK", "max_devices": 2},
    )
    product_id = prod_res.json()["id"]

    sample_pdf = _create_sample_pdf_bytes()
    upload_res = await client.post(
        f"/api/v1/products/{product_id}/upload",
        headers=headers,
        files={"file": ("guide.pdf", sample_pdf, "application/pdf")},
    )
    assert upload_res.status_code == 200
    assert upload_res.json()["original_filename"] == "guide.pdf"

    # 3. Issue license for Bob
    lic_res = await client.post(
        "/api/v1/licenses",
        headers=headers,
        json={
            "product_id": product_id,
            "customer_name": "Bob Reader",
            "customer_email": "bob@example.com",
        },
    )
    license_id = lic_res.json()["id"]
    license_key = lic_res.json()["license_key"]

    # 4. Download dynamically watermarked PDF
    dl_res = await client.get(
        f"/api/v1/products/{product_id}/download",
        params={"license_key": license_key},
    )
    assert dl_res.status_code == 200
    assert dl_res.headers["content-type"] == "application/pdf"
    assert "X-Forensic-Ref" in dl_res.headers

    # 5. Verify visible watermark exists on every page of the downloaded PDF
    watermarked_doc = pymupdf.open(stream=dl_res.content, filetype="pdf")
    assert len(watermarked_doc) == 2
    for page in watermarked_doc:
        text = page.get_text()
        assert "Bob Reader" in text
        assert "bob@example.com" in text
        assert license_key in text
    watermarked_doc.close()

    # 6. Verify original stored PDF was NOT modified
    original_path = Path(settings.STORAGE_DIR) / f"{product_id}.pdf"
    orig_doc = pymupdf.open(original_path)
    assert "Bob Reader" not in orig_doc[0].get_text()
    orig_doc.close()

    # 7. Inspect downloaded PDF via Leak Inspector endpoint (both Layer 1 & Layer 2)
    inspect_res = await client.post(
        "/api/v1/downloads/inspect",
        headers=headers,
        files={"file": ("leaked.pdf", dl_res.content, "application/pdf")},
    )
    assert inspect_res.status_code == 200
    inspect_data = inspect_res.json()
    assert inspect_data["detected"] is True
    assert inspect_data["detection_method"] == "metadata_and_steganography"
    assert inspect_data["layer1_metadata_present"] is True
    assert inspect_data["layer2_steganography_present"] is True
    assert inspect_data["metadata_stripped"] is False
    assert inspect_data["stego_license_id"] == license_id
    assert inspect_data["payload"]["license_key"] == license_key
    assert inspect_data["payload"]["customer_email"] == "bob@example.com"

    # 7b. Attacker wipes ALL PDF metadata and removes/crops visible footer watermark
    stripped_doc = pymupdf.open(stream=dl_res.content, filetype="pdf")
    stripped_doc.set_metadata({})
    try:
        stripped_doc.del_xml_metadata()
    except Exception:
        pass
    # Redact bottom visible watermark area on every page
    for page in stripped_doc:
        r = page.rect
        page.add_redact_annot(pymupdf.Rect(r.x0, r.y1 - 60, r.x1, r.y1))
        page.apply_redactions()
    stripped_pdf_bytes = stripped_doc.tobytes(garbage=4, deflate=True)
    stripped_doc.close()

    stripped_inspect_res = await client.post(
        "/api/v1/downloads/inspect",
        headers=headers,
        files={"file": ("stripped_leaked.pdf", stripped_pdf_bytes, "application/pdf")},
    )
    assert stripped_inspect_res.status_code == 200
    stripped_data = stripped_inspect_res.json()
    assert stripped_data["detected"] is True
    assert stripped_data["detection_method"] == "steganography_only"
    assert stripped_data["layer1_metadata_present"] is False
    assert stripped_data["layer2_steganography_present"] is True
    assert stripped_data["metadata_stripped"] is True
    assert stripped_data["stego_license_id"] == license_id
    assert stripped_data["payload"]["license_key"] == license_key
    assert stripped_data["payload"]["customer_email"] == "bob@example.com"
    assert stripped_data["payload"]["customer_name"] == "Bob Reader"

    # 7c. Attacker prints/rescales PDF (0.85x Fit-to-A4) + wipes metadata + redacts footer
    src_doc = pymupdf.open(stream=dl_res.content, filetype="pdf")
    scaled_doc = pymupdf.open()
    for p_idx in range(len(src_doc)):
        r = src_doc[p_idx].rect
        new_p = scaled_doc.new_page(width=r.width * 0.85, height=r.height * 0.85)
        new_p.show_pdf_page(new_p.rect, src_doc, p_idx)
        nr = new_p.rect
        new_p.add_redact_annot(pymupdf.Rect(nr.x0, nr.y1 - 60, nr.x1, nr.y1))
        new_p.apply_redactions()
    scaled_doc.set_metadata({})
    scaled_bytes = scaled_doc.tobytes(garbage=4, deflate=True)
    src_doc.close()
    scaled_doc.close()

    scaled_inspect_res = await client.post(
        "/api/v1/downloads/inspect",
        headers=headers,
        files={"file": ("scaled_leaked.pdf", scaled_bytes, "application/pdf")},
    )
    assert scaled_inspect_res.status_code == 200
    scaled_data = scaled_inspect_res.json()
    assert scaled_data["detected"] is True
    assert scaled_data["layer2_steganography_present"] is True
    assert scaled_data["metadata_stripped"] is True
    assert scaled_data["stego_license_id"] == license_id
    assert scaled_data["payload"]["customer_email"] == "bob@example.com"

    # 7d. Inspect clean unwatermarked PDF -> no false positives
    clean_inspect_res = await client.post(
        "/api/v1/downloads/inspect",
        headers=headers,
        files={"file": ("clean.pdf", sample_pdf, "application/pdf")},
    )
    assert clean_inspect_res.status_code == 200
    clean_data = clean_inspect_res.json()
    assert clean_data["detected"] is False
    assert clean_data["layer1_metadata_present"] is False
    assert clean_data["layer2_steganography_present"] is False

    # 8. Verify DownloadLog recorded
    logs_res = await client.get("/api/v1/downloads/logs", headers=headers)
    assert logs_res.status_code == 200
    assert len(logs_res.json()) == 1

    # 9. Revoke license and confirm download is blocked (403 Forbidden)
    await client.post(f"/api/v1/licenses/{license_id}/revoke", headers=headers)
    blocked_res = await client.get(
        f"/api/v1/products/{product_id}/download",
        params={"license_key": license_key},
    )
    assert blocked_res.status_code == 403


async def test_multi_tenant_inspect_isolation_and_limits(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Seller A creates product + license + downloads watermarked PDF
    await client.post(
        "/api/v1/auth/register",
        json={
            "email": "tenant_a@example.com",
            "password": "StrongPassword123!",
            "full_name": "Tenant A",
        },
    )
    token_a = (
        await client.post(
            "/api/v1/auth/login",
            json={"email": "tenant_a@example.com", "password": "StrongPassword123!"},
        )
    ).json()["access_token"]
    headers_a = {"Authorization": f"Bearer {token_a}"}

    # Seller B
    await client.post(
        "/api/v1/auth/register",
        json={
            "email": "tenant_b@example.com",
            "password": "StrongPassword123!",
            "full_name": "Tenant B",
        },
    )
    token_b = (
        await client.post(
            "/api/v1/auth/login",
            json={"email": "tenant_b@example.com", "password": "StrongPassword123!"},
        )
    ).json()["access_token"]
    headers_b = {"Authorization": f"Bearer {token_b}"}

    prod_a = (
        await client.post(
            "/api/v1/products",
            headers=headers_a,
            json={"name": "Secret Book A", "slug_prefix": "SECA"},
        )
    ).json()["id"]
    await client.post(
        f"/api/v1/products/{prod_a}/upload",
        headers=headers_a,
        files={"file": ("secret.pdf", _create_sample_pdf_bytes(), "application/pdf")},
    )
    lic_a = (
        await client.post(
            "/api/v1/licenses",
            headers=headers_a,
            json={
                "product_id": prod_a,
                "customer_name": "Private Buyer",
                "customer_email": "private@example.com",
                "send_email": False,
            },
        )
    ).json()
    dl_a = await client.get(
        f"/api/v1/products/{prod_a}/download",
        params={"license_key": lic_a["license_key"]},
    )
    assert dl_a.status_code == 200

    # Seller B inspects Seller A's watermarked PDF -> NO PII leaked!
    inspect_b = await client.post(
        "/api/v1/downloads/inspect",
        headers=headers_b,
        files={"file": ("leaked_a.pdf", dl_a.content, "application/pdf")},
    )
    assert inspect_b.status_code == 200
    data_b = inspect_b.json()
    assert data_b["detected"] is True
    assert data_b["payload"] is None
    assert data_b["stego_license_id"] is None

    # Metadata-stripped copy inspected by Seller B -> still NO PII leaked!
    stripped_doc = pymupdf.open(stream=dl_a.content, filetype="pdf")
    stripped_doc.set_metadata({})
    stripped_bytes = stripped_doc.tobytes(garbage=4, deflate=True)
    stripped_doc.close()
    inspect_b_stripped = await client.post(
        "/api/v1/downloads/inspect",
        headers=headers_b,
        files={"file": ("stripped_a.pdf", stripped_bytes, "application/pdf")},
    )
    assert inspect_b_stripped.status_code == 200
    assert inspect_b_stripped.json()["detected"] is True
    assert inspect_b_stripped.json()["payload"] is None
    assert inspect_b_stripped.json()["stego_license_id"] is None

    # Visible watermark fallback test (no metadata, no stego layers)
    fallback_doc = pymupdf.open()
    pg = fallback_doc.new_page(width=595, height=842)
    pg.insert_text((40, 780), f"License: {lic_a['license_key']} | 2026-12-23 UTC", fontsize=9)
    fallback_bytes = fallback_doc.tobytes()
    fallback_doc.close()

    fb_res = await client.post(
        "/api/v1/downloads/inspect",
        headers=headers_a,
        files={"file": ("fallback.pdf", fallback_bytes, "application/pdf")},
    )
    assert fb_res.status_code == 200
    fb_data = fb_res.json()
    assert fb_data["detected"] is True
    assert fb_data["detection_method"] == "visible_watermark_fallback"
    assert fb_data["payload"]["license_id"] == lic_a["id"]
    assert fb_data["payload"]["customer_email"] == "private@example.com"

    # Page limit protection
    monkeypatch.setattr(settings, "MAX_INSPECT_PAGES", 1)
    too_many_pages = await client.post(
        "/api/v1/downloads/inspect",
        headers=headers_a,
        files={"file": ("two_pages.pdf", dl_a.content, "application/pdf")},
    )
    assert too_many_pages.status_code == 400
    assert "page limit" in too_many_pages.json()["detail"].lower()

    # Upload size limit protection
    monkeypatch.setattr(settings, "MAX_UPLOAD_SIZE_MB", 1)
    oversized = b"%PDF-1.7\n" + (b"0" * (1024 * 1024 + 16))
    too_large = await client.post(
        "/api/v1/downloads/inspect",
        headers=headers_a,
        files={"file": ("huge.pdf", oversized, "application/pdf")},
    )
    assert too_large.status_code == 413

    # Logs filtered by product_id
    logs_a = await client.get(f"/api/v1/downloads/logs?product_id={prod_a}", headers=headers_a)
    assert logs_a.status_code == 200
    assert len(logs_a.json()) == 1
    logs_b = await client.get(f"/api/v1/downloads/logs?product_id={prod_a}", headers=headers_b)
    assert logs_b.status_code == 200
    assert len(logs_b.json()) == 0
