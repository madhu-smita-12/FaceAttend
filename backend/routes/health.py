from datetime import datetime, timezone
from flask import Blueprint, current_app, jsonify
from database import check_db_health
from vision import get_vision_status

health_bp = Blueprint("health", __name__, url_prefix="/api")


@health_bp.get("/health")
def health_check():
    """Health-check endpoint verifying Flask API availability, SQLite connectivity, and OpenCV status."""
    try:
        db_status = check_db_health(current_app.config["DATABASE_PATH"])
        try:
            vision_info = get_vision_status(
                current_app.config["DATABASE_PATH"],
                current_app.config["MODEL_PATH"],
            )
        except Exception as exc:
            vision_info = {
                "status": "error",
                "available": False,
                "engine": "OpenCV Haar Cascade + LBPH",
                "message": str(exc),
            }

        return (
            jsonify(
                {
                    "status": "ok",
                    "service": current_app.config["APP_NAME"],
                    "version": "2.0.0",
                    "environment": current_app.config["ENV"],
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "database": db_status,
                    "vision_module": vision_info,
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
                    "version": "2.0.0",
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
