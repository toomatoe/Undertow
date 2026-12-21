from urllib.parse import urlsplit
import math
import threading

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field, SecretStr

from app.accounts.service import AccountError, AccountStore, SESSION_SECONDS
from app.config import get_settings
from app.security import LOCAL_HOSTS, RateLimiter, client_key

router = APIRouter(prefix="/api/account", tags=["local accounts"])
_auth_limit = RateLimiter(10, 10)
_auth_lock = threading.Lock()


class Credentials(BaseModel):
    username: str = Field(min_length=3, max_length=32, pattern=r"^[a-zA-Z0-9_-]+$")
    password: SecretStr = Field(min_length=12, max_length=128)


def local_context(request: Request, *, write: bool = False):
    cfg = get_settings()
    origin = urlsplit(cfg.public_base_url)
    if (cfg.local_accounts_mode == "off" or origin.hostname not in LOCAL_HOSTS
            or request.url.hostname not in LOCAL_HOSTS or origin.scheme not in {"http", "https"}):
        raise HTTPException(404, "Local accounts are unavailable.")
    supplied_origin = request.headers.get("origin")
    if (write or supplied_origin) and supplied_origin != cfg.public_base_url.rstrip("/"):
        raise HTTPException(403, "Account requests must originate from Undertow.")
    return AccountStore(cfg.data_dir, cfg.local_accounts_mode), cfg


def limit_auth(request: Request):
    key = client_key(request.scope, False)
    if key is None:
        return
    with _auth_lock:
        wait = _auth_limit.check(key, True)
    if wait:
        raise HTTPException(429, "Too many account attempts.", headers={"Retry-After": str(math.ceil(wait))})


def cookie_name(mode: str):
    return f"undertow_{mode}_session"


def session_token(request: Request, mode: str):
    return request.cookies.get(cookie_name(mode), "")


def set_session(response: Response, mode: str, token: str, https: bool):
    response.set_cookie(cookie_name(mode), token, max_age=SESSION_SECONDS, httponly=True,
                        secure=https, samesite="strict", path="/api/account")


@router.get("/session")
def session(request: Request, response: Response):
    store, cfg = local_context(request)
    response.headers["Cache-Control"] = "no-store"
    return {"mode": cfg.local_accounts_mode, "account": store.profile(session_token(request, store.mode))}


@router.post("/register", status_code=201)
def register(credentials: Credentials, request: Request, response: Response):
    store, cfg = local_context(request, write=True)
    limit_auth(request)
    username = credentials.username.lower()
    try:
        store.register(username, credentials.password.get_secret_value())
    except AccountError as exc:
        raise HTTPException(409, str(exc)) from exc
    result = store.authenticate(username, credentials.password.get_secret_value())
    if not result:
        raise HTTPException(500, "Could not start local account session.")
    token, account = result
    store.revoke(session_token(request, store.mode))
    set_session(response, store.mode, token, cfg.public_base_url.startswith("https://"))
    response.headers["Cache-Control"] = "no-store"
    return {"mode": store.mode, "account": account}


@router.post("/login")
def login(credentials: Credentials, request: Request, response: Response):
    store, cfg = local_context(request, write=True)
    limit_auth(request)
    result = store.authenticate(credentials.username.lower(), credentials.password.get_secret_value())
    if not result:
        raise HTTPException(401, "Incorrect username or password.")
    token, account = result
    store.revoke(session_token(request, store.mode))
    set_session(response, store.mode, token, cfg.public_base_url.startswith("https://"))
    response.headers["Cache-Control"] = "no-store"
    return {"mode": store.mode, "account": account}


@router.post("/logout")
def logout(request: Request, response: Response):
    store, cfg = local_context(request, write=True)
    store.revoke(session_token(request, store.mode))
    response.delete_cookie(cookie_name(store.mode), path="/api/account", httponly=True,
                           secure=cfg.public_base_url.startswith("https://"), samesite="strict")
    response.headers["Cache-Control"] = "no-store"
    return {"mode": store.mode, "account": None}


@router.post("/onboarding")
def onboarding(request: Request, response: Response):
    store, _ = local_context(request, write=True)
    token = session_token(request, store.mode)
    if not token or len(token) > 128:
        raise HTTPException(401, "Sign in to save account progress.")
    account = store.complete_onboarding(token)
    if not account:
        raise HTTPException(401, "Sign in to save account progress.")
    response.headers["Cache-Control"] = "no-store"
    return {"mode": store.mode, "account": account}
