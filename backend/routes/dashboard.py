from flask import Blueprint, current_app, jsonify, request
from services.attendance_service import get_dashboard_summary
from services.auth_service import require_auth

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api/dashboard")


@dashboard_bp.get("/summary")
@require_auth
def dashboard_summary():
    """Return live aggregated dashboard data sourced from SQLite."""
    search = request.args.get("search", "").strip()
    status_filter = request.args.get("status", "all").strip().lower()

    data = get_dashboard_summary(
        db_path=current_app.config["DATABASE_PATH"],
        search=search,
        status_filter=status_filter,
    )
    return jsonify(data), 200
