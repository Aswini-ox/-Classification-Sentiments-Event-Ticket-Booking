"""Registration and login: POST /api/auth/register, POST /api/auth/login."""

from httpx import AsyncClient

ALICE = {"name": "Alice", "email": "alice@example.com", "password": "secret123"}


async def test_register_creates_user_and_hides_password(client: AsyncClient) -> None:
    response = await client.post("/api/auth/register", json=ALICE)

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "alice@example.com"
    assert body["name"] == "Alice"
    assert body["role"] == "user"
    assert "id" in body
    assert "password" not in body and "password_hash" not in body


async def test_register_rejects_duplicate_email(client: AsyncClient) -> None:
    await client.post("/api/auth/register", json=ALICE)

    response = await client.post("/api/auth/register", json=ALICE)

    assert response.status_code == 409
    assert response.json()["detail"] == "Email is already registered"


async def test_register_treats_email_case_insensitively(client: AsyncClient) -> None:
    await client.post("/api/auth/register", json=ALICE)

    response = await client.post(
        "/api/auth/register", json={**ALICE, "email": "ALICE@Example.com"}
    )

    assert response.status_code == 409


async def test_register_rejects_short_password(client: AsyncClient) -> None:
    response = await client.post("/api/auth/register", json={**ALICE, "password": "123"})

    assert response.status_code == 422


async def test_register_rejects_invalid_email(client: AsyncClient) -> None:
    response = await client.post("/api/auth/register", json={**ALICE, "email": "not-an-email"})

    assert response.status_code == 422


async def test_register_cannot_self_assign_admin_role(client: AsyncClient) -> None:
    response = await client.post("/api/auth/register", json={**ALICE, "role": "admin"})

    assert response.status_code == 201
    assert response.json()["role"] == "user"


async def test_login_returns_bearer_token_and_user(client: AsyncClient) -> None:
    await client.post("/api/auth/register", json=ALICE)

    response = await client.post(
        "/api/auth/login", json={"email": ALICE["email"], "password": ALICE["password"]}
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert isinstance(body["access_token"], str) and body["access_token"]
    assert body["user"]["email"] == ALICE["email"]


async def test_login_rejects_wrong_password(client: AsyncClient) -> None:
    await client.post("/api/auth/register", json=ALICE)

    response = await client.post(
        "/api/auth/login", json={"email": ALICE["email"], "password": "wrong-password"}
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


async def test_login_rejects_unknown_email(client: AsyncClient) -> None:
    response = await client.post(
        "/api/auth/login", json={"email": "nobody@example.com", "password": "secret123"}
    )

    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"
