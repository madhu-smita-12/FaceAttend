import hashlib
import re
import secrets
import sqlite3
from datetime import datetime, timedelta, timezone
from functools import wraps

from flask import current_app, g, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from database import get_db_connection

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


class AuthValidationError(Exception):
    def __init__(self, message: str, field_errors: dict | None = None):
        super().__init__(message)
        self.message = message
        self.field_errors = field_errors or {}


class AuthConflictError(Exception):
    def __init__(self, message: str, field: str | None = None):
        super().__init__(message)
        self.message = message
        self.field = field


class AuthCredentialsError(Exception):
    pass


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _serialize_user(row: sqlite3.Row) -> dict:
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "role": row["role"],
        "department": row["department"],
        "created_at": row["created_at"],
    }


def _issue_token(cursor: sqlite3.Cursor, user_id: int, ttl_hours: int = 24) -> str:
    raw_token = secrets.token_urlsafe(32)
    token_hash = _hash_token(raw_token)
    now = datetime.now(timezone.utc)
    expires = now + timedelta(hours=ttl_hours)
    cursor.execute(
        """
        INSERT INTO auth_tokens (user_id, token_hash, created_at, expires_at)
        VALUES (?, ?, ?, ?)
        """,
        (user_id, token_hash, now.isoformat(), expires.isoformat()),
    )
    return raw_token


def register_user(db_path: str, payload: dict, ttl_hours: int = 24) -> dict:
    """Register a new faculty/admin user and issue an active auth token."""
    if not isinstance(payload, dict):
        raise AuthValidationError("Invalid request body. JSON object expected.")

    errors = {}
    full_name = str(payload.get("full_name", "")).strip()
    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", ""))
    department = str(payload.get("department", "Computer Science")).strip() or "Computer Science"
    role = str(payload.get("role", "faculty")).strip().lower() or "faculty"

    if not full_name or len(full_name) < 2:
        errors["full_name"] = "Full name must be at least 2 characters."
    if not email or not EMAIL_REGEX.match(email):
        errors["email"] = "Enter a valid email address."
    if len(password) < 6:
        errors["password"] = "Password must be at least 6 characters long."
    if role not in ("admin", "faculty"):
        role = "faculty"

    if errors:
        raise AuthValidationError(next(iter(errors.values())), field_errors=errors)

    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")
    password_hash = generate_password_hash(password)

    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()
        existing = cursor.execute(
            "SELECT id FROM users WHERE LOWER(email) = LOWER(?)", (email,)
        ).fetchone()
        if existing:
            raise AuthConflictError(
                f"An account with email '{email}' already exists.", field="email"
            )

        cursor.execute(
            """
            INSERT INTO users (full_name, email, password_hash, role, department, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (full_name, email, password_hash, role, department, now_iso),
        )
        user_id = cursor.lastrowid
        token = _issue_token(cursor, user_id, ttl_hours=ttl_hours)
        conn.commit()

        row = cursor.execute(
            "SELECT id, full_name, email, role, department, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
        return {"token": token, "user": _serialize_user(row)}
    finally:
        conn.close()


def login_user(db_path: str, payload: dict, ttl_hours: int = 24) -> dict:
    """Authenticate an existing user and issue a new session token."""
    if not isinstance(payload, dict):
        raise AuthValidationError("Invalid request body. JSON object expected.")

    email = str(payload.get("email", "")).strip().lower()
    password = str(payload.get("password", ""))
    if not email or not password:
        raise AuthValidationError("Email and password are required.")

    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()
        row = cursor.execute(
            """
            SELECT id, full_name, email, password_hash, role, department, created_at
            FROM users
            WHERE LOWER(email) = LOWER(?)
            """,
            (email,),
        ).fetchone()
        if not row or not check_password_hash(row["password_hash"], password):
            raise AuthCredentialsError("Invalid email or password.")

        # Clean up expired tokens lazily
        now_iso = datetime.now(timezone.utc).isoformat()
        cursor.execute("DELETE FROM auth_tokens WHERE expires_at < ?", (now_iso,))

        token = _issue_token(cursor, row["id"], ttl_hours=ttl_hours)
        conn.commit()
        return {"token": token, "user": _serialize_user(row)}
    finally:
        conn.close()


def get_user_by_token(db_path: str, token: str) -> dict | None:
    """Validate an auth token and return the associated user or None."""
    if not token:
        return None
    token_hash = _hash_token(token)
    conn = get_db_connection(db_path)
    try:
        row = conn.execute(
            """
            SELECT u.id, u.full_name, u.email, u.role, u.department, u.created_at, t.expires_at
            FROM auth_tokens t
            JOIN users u ON t.user_id = u.id
            WHERE t.token_hash = ?
            """,
            (token_hash,),
        ).fetchone()
        if not row:
            return None
        expires_at = datetime.fromisoformat(row["expires_at"])
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            conn.execute("DELETE FROM auth_tokens WHERE token_hash = ?", (token_hash,))
            conn.commit()
            return None
        return _serialize_user(row)
    finally:
        conn.close()


def logout_user(db_path: str, token: str) -> bool:
    """Revoke an auth token in SQLite."""
    if not token:
        return False
    token_hash = _hash_token(token)
    conn = get_db_connection(db_path)
    try:
        cursor = conn.execute("DELETE FROM auth_tokens WHERE token_hash = ?", (token_hash,))
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


def extract_bearer_token() -> str:
    auth_header = request.headers.get("Authorization", "").strip()
    if auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip()
    # Allow query token only for direct CSV download links
    return request.args.get("token", "").strip()


def require_auth(fn):
    """Decorator enforcing valid Bearer token authentication on API endpoints."""

    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = extract_bearer_token()
        if not token:
            return jsonify({"error": "Authentication required. Please sign in."}), 401
        user = get_user_by_token(current_app.config["DATABASE_PATH"], token)
        if not user:
            return jsonify({"error": "Session expired or invalid. Please sign in again."}), 401
        g.current_user = user
        g.auth_token = token
        return fn(*args, **kwargs)

    return wrapper
