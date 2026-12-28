from flask import Blueprint, current_app, g, jsonify, request

from services.auth_service import (
    AuthConflictError,
    AuthCredentialsError,
    AuthValidationError,
    login_user,
    logout_user,
    register_user,
    require_auth,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/register")
def register():
    payload = request.get_json(silent=True)
    if payload is None:
        return jsonify({"error": "Invalid JSON payload."}), 400
    try:
        result = register_user(
            current_app.config["DATABASE_PATH"],
            payload,
            ttl_hours=current_app.config["TOKEN_TTL_HOURS"],
        )
        return (
            jsonify(
                {
                    "message": f"Account created for {result['user']['full_name']}.",
                    **result,
                }
            ),
            201,
        )
    except AuthValidationError as exc:
        return jsonify({"error": exc.message, "field_errors": exc.field_errors}), 400
    except AuthConflictError as exc:
        field_errors = {exc.field: exc.message} if exc.field else {}
        return jsonify({"error": exc.message, "field_errors": field_errors}), 409


@auth_bp.post("/login")
def login():
    payload = request.get_json(silent=True)
    if payload is None:
        return jsonify({"error": "Invalid JSON payload."}), 400
    try:
        result = login_user(
            current_app.config["DATABASE_PATH"],
            payload,
            ttl_hours=current_app.config["TOKEN_TTL_HOURS"],
        )
        return (
            jsonify(
                {
                    "message": f"Welcome back, {result['user']['full_name']}!",
                    **result,
                }
            ),
            200,
        )
    except AuthValidationError as exc:
        return jsonify({"error": exc.message, "field_errors": exc.field_errors}), 400
    except AuthCredentialsError as exc:
        return jsonify({"error": str(exc)}), 401


@auth_bp.get("/me")
@require_auth
def me():
    return jsonify({"user": g.current_user}), 200


@auth_bp.post("/logout")
@require_auth
def logout():
    logout_user(current_app.config["DATABASE_PATH"], g.auth_token)
    return jsonify({"message": "Logged out successfully."}), 200
