import sqlite3

import pytest
from fastapi.testclient import TestClient

from app.accounts import routes
from app.config import Settings
from app.main import app

PASSWORD = "a-long-fake-password"


@pytest.fixture
def client(tmp_path, monkeypatch):
    cfg = Settings(data_dir=str(tmp_path), local_accounts_mode="local")
    monkeypatch.setattr(routes, "get_settings", lambda: cfg)
    c = TestClient(app, base_url="http://localhost:8000", headers={"Origin": "http://localhost:3000"})
    return c, cfg


def register(c, name="alice"):
    return c.post("/api/account/register", json={"username": name, "password": PASSWORD})


def test_registration_session_onboarding_and_logout(client):
    c, cfg = client
    result = register(c)
    assert result.status_code == 201, result.text
    assert result.json()["account"] == {"username": "alice", "role": "user", "onboarding_complete": False}
    # A persistent password hash and session hash, never raw credentials.
    with sqlite3.connect(cfg.data_dir + "/accounts-local.sqlite3") as db:
        salt, digest = db.execute("SELECT salt, password_hash FROM accounts").fetchone()
        stored_token = db.execute("SELECT token_hash FROM sessions").fetchone()[0]
    assert len(salt) == 16 and len(digest) == 32 and digest != PASSWORD.encode()
    cookie = result.cookies.get("undertow_local_session")
    assert cookie != stored_token and len(stored_token) == 64
    assert "HttpOnly" in result.headers["set-cookie"] and "SameSite=strict" in result.headers["set-cookie"]
    assert c.get("/api/account/session").json()["account"]["username"] == "alice"
    assert c.post("/api/account/onboarding").json()["account"]["onboarding_complete"]
    assert c.post("/api/account/logout").status_code == 200
    assert c.get("/api/account/session").json()["account"] is None
    c.cookies.set("undertow_local_session", cookie)
    assert c.get("/api/account/session").json()["account"] is None
    assert c.post("/api/account/login", json={"username": "alice", "password": PASSWORD}).json()["account"]["onboarding_complete"]


def test_isolated_profiles_and_invalid_login(client):
    c, _ = client
    register(c)
    c.post("/api/account/onboarding")
    c.post("/api/account/logout")
    register(c, "bob")
    assert not c.get("/api/account/session").json()["account"]["onboarding_complete"]
    assert c.post("/api/account/login", json={"username": "alice", "password": "incorrect-password"}).status_code == 401
    assert register(c, "alice").status_code == 409


def test_write_origin_and_nonlocal_disabled(client):
    c, cfg = client
    assert c.post("/api/account/register", headers={"Origin": "https://evil.example"}, json={"username": "alice", "password": PASSWORD}).status_code == 403
    other_host = TestClient(app, base_url="http://example.test")
    assert other_host.get("/api/account/session").status_code == 404
    cfg.local_accounts_mode = "off"
    assert c.get("/api/account/session").status_code == 404
    cfg.local_accounts_mode = "local"
    cfg.public_base_url = "https://example.test"
    assert c.get("/api/account/session").status_code == 404


def test_developer_identity_and_cookie_isolation(client):
    c, cfg = client
    regular_result = register(c)
    regular_cookie = regular_result.cookies.get("undertow_local_session")
    cfg.local_accounts_mode = "sandbox"
    assert c.get("/api/account/session").json()["account"] is None
    assert c.post("/api/account/login", json={"username": "alice", "password": PASSWORD}).status_code == 401
    sandbox_result = register(c)
    assert sandbox_result.json()["account"]["role"] == "developer"
    sandbox_cookie = sandbox_result.cookies.get("undertow_sandbox_session")
    assert sandbox_cookie != regular_cookie
    c.post("/api/account/onboarding")
    cfg.local_accounts_mode = "local"
    assert c.get("/api/account/session").json()["account"]["role"] == "user"
    assert not c.get("/api/account/session").json()["account"]["onboarding_complete"]


def test_unauthenticated_and_expired_session(client):
    c, cfg = client
    assert c.post("/api/account/onboarding").status_code == 401
    register(c)
    with sqlite3.connect(cfg.data_dir + "/accounts-local.sqlite3") as db:
        db.execute("UPDATE sessions SET expires_at=0")
    assert c.get("/api/account/session").json()["account"] is None
    assert c.post("/api/account/onboarding").status_code == 401
