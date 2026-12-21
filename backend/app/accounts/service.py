"""Local-only account preferences and sessions, not hosted tenant authentication."""
import hashlib
import hmac
import secrets
import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path

SESSION_SECONDS = 7 * 24 * 60 * 60
MAX_ACCOUNTS = 100


class AccountError(ValueError):
    pass


def password_hash(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=2**15, r=8, p=1, dklen=32, maxmem=64 * 1024 * 1024)


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class AccountStore:
    def __init__(self, data_dir: str, mode: str):
        if mode not in {"local", "sandbox"}:
            raise ValueError("Unknown account mode")
        self.mode = mode
        self.path = Path(data_dir) / f"accounts-{mode}.sqlite3"

    @contextmanager
    def connection(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        db = sqlite3.connect(self.path, timeout=10)
        db.row_factory = sqlite3.Row
        try:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS accounts (
                    username TEXT PRIMARY KEY, salt BLOB NOT NULL,
                    password_hash BLOB NOT NULL, onboarding_complete INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS sessions (
                    token_hash TEXT PRIMARY KEY, username TEXT NOT NULL, expires_at INTEGER NOT NULL,
                    FOREIGN KEY(username) REFERENCES accounts(username)
                );
            """)
            with db:
                yield db
        finally:
            db.close()

    def _profile(self, row):
        return {"username": row["username"], "role": "developer" if self.mode == "sandbox" else "user",
                "onboarding_complete": bool(row["onboarding_complete"])}

    def register(self, username: str, password: str):
        salt = secrets.token_bytes(16)
        digest = password_hash(password, salt)
        with self.connection() as db:
            db.execute("BEGIN IMMEDIATE")
            if db.execute("SELECT COUNT(*) FROM accounts").fetchone()[0] >= MAX_ACCOUNTS:
                raise AccountError("Local account limit reached.")
            try:
                db.execute("INSERT INTO accounts(username, salt, password_hash) VALUES (?, ?, ?)",
                           (username, salt, digest))
            except sqlite3.IntegrityError as exc:
                raise AccountError("Account name already exists.") from exc

    def authenticate(self, username: str, password: str):
        with self.connection() as db:
            row = db.execute("SELECT * FROM accounts WHERE username=?", (username,)).fetchone()
            salt = row["salt"] if row else bytes(16)
            actual = password_hash(password, salt)
            if not row or not hmac.compare_digest(actual, row["password_hash"]):
                return None
            token = secrets.token_urlsafe(32)
            now = int(time.time())
            db.execute("DELETE FROM sessions WHERE expires_at <= ?", (now,))
            db.execute("INSERT INTO sessions VALUES (?, ?, ?)", (token_hash(token), username, now + SESSION_SECONDS))
            return token, self._profile(row)

    def profile(self, token: str):
        if not token or len(token) > 128:
            return None
        with self.connection() as db:
            row = db.execute("""SELECT accounts.* FROM sessions JOIN accounts USING(username)
                              WHERE token_hash=? AND expires_at>?""", (token_hash(token), int(time.time()))).fetchone()
            return self._profile(row) if row else None

    def revoke(self, token: str):
        if token and len(token) <= 128:
            with self.connection() as db:
                db.execute("DELETE FROM sessions WHERE token_hash=?", (token_hash(token),))

    def complete_onboarding(self, token: str):
        with self.connection() as db:
            row = db.execute("""SELECT accounts.* FROM sessions JOIN accounts USING(username)
                              WHERE token_hash=? AND expires_at>?""", (token_hash(token), int(time.time()))).fetchone()
            if not row:
                return None
            db.execute("UPDATE accounts SET onboarding_complete=1 WHERE username=?", (row["username"],))
            return {"username": row["username"], "role": "developer" if self.mode == "sandbox" else "user",
                    "onboarding_complete": True}
