from datetime import datetime, timezone
from flask import Blueprint, current_app, jsonify
from database import check_db_health

health_bp = Blueprint("health", __name__, url_prefix="/api")


@health_bp.get("/health")
def health_check():
    """Health-check endpoint verifying Flask API availability and SQLite connectivity."""
    try:
        db_status = check_db_health(current_app.config["DATABASE_PATH"])
        return (
            jsonify(
                {
                    "status": "ok",
                    "service": current_app.config["APP_NAME"],
                    "version": current_app.config["APP_VERSION"],
                    "environment": current_app.config["ENV"],
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "database": db_status,
                    "vision_module": {
                        "status": "pending",
                        "engine": "OpenCV + Pretrained Face Recognition",
                        "message": "Not implemented yet — initial project setup phase.",
                    },
                }
            ),
            200,
        )
    except Exception as exc:
        return (
            jsonify(
                {
                    "status": "degraded",
                    "service": current_app.config["APP_NAME"],
                    "version": current_app.config["APP_VERSION"],
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "database": {
                        "connected": False,
                        "engine": "SQLite",
                        "error": str(exc),
                    },
                }
            ),
            500,
        )
