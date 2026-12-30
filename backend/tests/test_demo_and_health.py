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


@pytest.fixture
async def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> AsyncGenerator[AsyncClient, None]:
    monkeypatch.setattr(settings, "STORAGE_BACKEND", "local")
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


async def test_health_and_one_click_demo_flow(client: AsyncClient) -> None:
    health_res = await client.get("/health")
    assert health_res.status_code == 200
    assert health_res.json()["status"] == "ok"

    # First call seeds demo workspace
    demo_res = await client.post("/api/v1/auth/demo-login")
    assert demo_res.status_code == 200
    token = demo_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Second call is idempotent
    demo_res_2 = await client.post("/api/v1/auth/demo-login")
    assert demo_res_2.status_code == 200

    prods = (await client.get("/api/v1/products", headers=headers)).json()
    assert len(prods) == 2
    assert prods[0]["original_filename"] is not None

    lics = (await client.get("/api/v1/licenses", headers=headers)).json()
    assert len(lics) == 3

    # Download watermarked PDF from demo delivery link and inspect it via Leak Inspector
    active_lic = next(l for l in lics if l["status"] == "active")
    delivery_token = active_lic["delivery_url"].split("token=")[-1]
    dl_res = await client.get(f"/api/v1/delivery/{delivery_token}/download")
    assert dl_res.status_code == 200
    assert dl_res.headers["content-type"] == "application/pdf"

    # Verify PDF opens cleanly
    doc = pymupdf.open(stream=dl_res.content, filetype="pdf")
    assert len(doc) == 3
    doc.close()

    # Leak inspection should pinpoint the exact demo buyer
    inspect_res = await client.post(
        "/api/v1/downloads/inspect",
        headers=headers,
        files={"file": ("leaked-demo.pdf", dl_res.content, "application/pdf")},
    )
    assert inspect_res.status_code == 200
    data = inspect_res.json()
    assert data["detected"] is True
    assert data["payload"]["customer_email"] == active_lic["customer_email"]
