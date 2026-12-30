from datetime import datetime, timedelta, timezone
from typing import AsyncGenerator

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.database import Base, get_db
from app.main import app

TEST_DB_URL = "sqlite+aiosqlite:///:memory:"


@pytest.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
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


async def test_full_licensing_lifecycle_and_device_limits(client: AsyncClient) -> None:
    # 1. Register & login seller
    reg_res = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "seller@example.com",
            "password": "StrongPassword123!",
            "full_name": "Test Seller",
        },
    )
    assert reg_res.status_code == 201

    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": "seller@example.com", "password": "StrongPassword123!"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Create product with max_devices=2, max_ips=3
    prod_res = await client.post(
        "/api/v1/products",
        headers=headers,
        json={
            "name": "API Security Handbook",
            "slug_prefix": "SEC",
            "max_devices": 2,
            "max_ips": 3,
        },
    )
    assert prod_res.status_code == 201
    product_id = prod_res.json()["id"]

    # 3. Issue license
    lic_res = await client.post(
        "/api/v1/licenses",
        headers=headers,
        json={
            "product_id": product_id,
            "customer_name": "Alice Buyer",
            "customer_email": "alice@example.com",
        },
    )
    assert lic_res.status_code == 201
    lic_data = lic_res.json()
    license_id = lic_data["id"]
    license_key = lic_data["license_key"]
    assert license_key.startswith("SEC-")

    # 4. Activate Device 1
    act1 = await client.post(
        "/api/v1/licenses/activate",
        json={
            "license_key": license_key,
            "hwid_fingerprint": "HWID-DEVICE-001",
            "ip_address": "192.168.1.10",
            "device_label": "MacBook Pro",
        },
    )
    assert act1.status_code == 200
    assert act1.json()["active_devices"] == 1

    # 5. Re-activate Device 1 (should not consume extra slot)
    act1_repeat = await client.post(
        "/api/v1/licenses/activate",
        json={
            "license_key": license_key,
            "hwid_fingerprint": "HWID-DEVICE-001",
            "ip_address": "192.168.1.10",
        },
    )
    assert act1_repeat.status_code == 200
    assert act1_repeat.json()["active_devices"] == 1

    # 6. Activate Device 2
    act2 = await client.post(
        "/api/v1/licenses/activate",
        json={
            "license_key": license_key,
            "hwid_fingerprint": "HWID-DEVICE-002",
            "ip_address": "192.168.1.11",
        },
    )
    assert act2.status_code == 200
    assert act2.json()["active_devices"] == 2

    # 7. Attempt Device 3 -> Expect 403 Forbidden
    act3 = await client.post(
        "/api/v1/licenses/activate",
        json={
            "license_key": license_key,
            "hwid_fingerprint": "HWID-DEVICE-003",
            "ip_address": "192.168.1.12",
        },
    )
    assert act3.status_code == 403
    assert "Device activation limit reached" in act3.json()["detail"]

    # 8. Verify license for bound vs unbound device
    verify_res = await client.post(
        "/api/v1/licenses/verify",
        json={"license_key": license_key, "hwid_fingerprint": "HWID-DEVICE-001"},
    )
    assert verify_res.status_code == 200
    assert verify_res.json()["valid"] is True
    assert verify_res.json()["device_bound"] is True

    # 9. Revoke license and confirm 403 Forbidden on verify & activate
    revoke_res = await client.post(
        f"/api/v1/licenses/{license_id}/revoke",
        headers=headers,
    )
    assert revoke_res.status_code == 200
    assert revoke_res.json()["status"] == "revoked"

    verify_revoked = await client.post(
        "/api/v1/licenses/verify",
        json={"license_key": license_key},
    )
    assert verify_revoked.status_code == 403


async def test_ip_spoofing_protection_and_proxy_override(client: AsyncClient) -> None:
    # Seller A
    reg_a = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "sellera@example.com",
            "password": "StrongPassword123!",
            "full_name": "Seller A",
        },
    )
    assert reg_a.status_code == 201
    api_key_a = reg_a.json()["api_key"]
    login_a = await client.post(
        "/api/v1/auth/login",
        json={"email": "sellera@example.com", "password": "StrongPassword123!"},
    )
    headers_a = {"Authorization": f"Bearer {login_a.json()['access_token']}"}

    # Seller B
    reg_b = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "sellerb@example.com",
            "password": "StrongPassword123!",
            "full_name": "Seller B",
        },
    )
    assert reg_b.status_code == 201
    api_key_b = reg_b.json()["api_key"]

    prod = await client.post(
        "/api/v1/products",
        headers=headers_a,
        json={"name": "IP Guard Product", "slug_prefix": "IPG", "max_devices": 5, "max_ips": 2},
    )
    assert prod.status_code == 201
    product_id = prod.json()["id"]

    lic = await client.post(
        "/api/v1/licenses",
        headers=headers_a,
        json={
            "product_id": product_id,
            "customer_name": "Charlie Buyer",
            "customer_email": "charlie@example.com",
            "send_email": False,
        },
    )
    assert lic.status_code == 201
    license_key = lic.json()["license_key"]

    # 1. Public request attempting to spoof ip_address AND X-Forwarded-For -> ignored!
    pub_act = await client.post(
        "/api/v1/licenses/activate",
        headers={"X-Forwarded-For": "198.51.100.9"},
        json={
            "license_key": license_key,
            "hwid_fingerprint": "HWID-PUB-1",
            "ip_address": "203.0.113.55",
        },
    )
    assert pub_act.status_code == 200
    assert pub_act.json()["ip_address"] == "127.0.0.1"

    # 2. Invalid X-API-Key -> 401
    bad_key_act = await client.post(
        "/api/v1/licenses/activate",
        headers={"X-API-Key": "sk_live_invalid"},
        json={
            "license_key": license_key,
            "hwid_fingerprint": "HWID-BADKEY-1",
            "ip_address": "198.51.100.10",
        },
    )
    assert bad_key_act.status_code == 401

    # 3. Wrong seller X-API-Key attempting IP override -> 403
    wrong_seller_act = await client.post(
        "/api/v1/licenses/activate",
        headers={"X-API-Key": api_key_b},
        json={
            "license_key": license_key,
            "hwid_fingerprint": "HWID-OTHER-1",
            "ip_address": "198.51.100.10",
        },
    )
    assert wrong_seller_act.status_code == 403

    # 4. Owning seller with malformed IP -> 400
    malformed_ip_act = await client.post(
        "/api/v1/licenses/activate",
        headers={"X-API-Key": api_key_a},
        json={
            "license_key": license_key,
            "hwid_fingerprint": "HWID-PROXY-1",
            "ip_address": "not-an-ip",
        },
    )
    assert malformed_ip_act.status_code == 400

    # 5. Owning seller with valid IP override -> accepted (unique IP #2)
    proxy_act = await client.post(
        "/api/v1/licenses/activate",
        headers={"X-API-Key": api_key_a},
        json={
            "license_key": license_key,
            "hwid_fingerprint": "HWID-PROXY-1",
            "ip_address": "198.51.100.10",
        },
    )
    assert proxy_act.status_code == 200
    assert proxy_act.json()["ip_address"] == "198.51.100.10"
    assert proxy_act.json()["active_ips"] == 2

    # 6. Owning seller exceeding max_ips (IP #3) -> 403
    ip_limit_act = await client.post(
        "/api/v1/licenses/activate",
        headers={"X-API-Key": api_key_a},
        json={
            "license_key": license_key,
            "hwid_fingerprint": "HWID-PROXY-2",
            "ip_address": "198.51.100.11",
        },
    )
    assert ip_limit_act.status_code == 403
    assert "IP address limit reached" in ip_limit_act.json()["detail"]


async def test_expired_license_status_and_product_filter(client: AsyncClient) -> None:
    await client.post(
        "/api/v1/auth/register",
        json={
            "email": "expiry@example.com",
            "password": "StrongPassword123!",
            "full_name": "Expiry Seller",
        },
    )
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "expiry@example.com", "password": "StrongPassword123!"},
    )
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    prod_a = (
        await client.post(
            "/api/v1/products",
            headers=headers,
            json={"name": "Product A", "slug_prefix": "PRDA"},
        )
    ).json()["id"]
    prod_b = (
        await client.post(
            "/api/v1/products",
            headers=headers,
            json={"name": "Product B", "slug_prefix": "PRDB"},
        )
    ).json()["id"]

    past_dt = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
    exp_lic = (
        await client.post(
            "/api/v1/licenses",
            headers=headers,
            json={
                "product_id": prod_a,
                "customer_name": "Expired User",
                "customer_email": "expired@example.com",
                "expires_at": past_dt,
                "send_email": False,
            },
        )
    ).json()
    assert exp_lic["status"] == "expired"

    await client.post(
        "/api/v1/licenses",
        headers=headers,
        json={
            "product_id": prod_b,
            "customer_name": "Active User",
            "customer_email": "active@example.com",
            "send_email": False,
        },
    )

    filtered = await client.get(
        f"/api/v1/licenses?product_id={prod_a}", headers=headers
    )
    assert filtered.status_code == 200
    assert len(filtered.json()) == 1
    assert filtered.json()[0]["status"] == "expired"

    verify_exp = await client.post(
        "/api/v1/licenses/verify",
        json={"license_key": exp_lic["license_key"]},
    )
    assert verify_exp.status_code == 403
    assert "expired" in verify_exp.json()["detail"].lower()

    act_exp = await client.post(
        "/api/v1/licenses/activate",
        json={"license_key": exp_lic["license_key"], "hwid_fingerprint": "HWID-EXP-1"},
    )
    assert act_exp.status_code == 403
