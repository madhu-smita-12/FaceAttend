from flask import Flask, jsonify
from flask_cors import CORS

from config import Config
from database import init_db
from routes import (
    attendance_bp,
    auth_bp,
    dashboard_bp,
    health_bp,
    students_bp,
    vision_bp,
)


def create_app() -> Flask:
    """Flask application factory for FaceAttend backend."""
    app = Flask(__name__)
    app.config.from_object(Config)
    # Allow up to 16 MB JSON payloads for multi-image face registration
    app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024

    # Enable CORS for React + Vite development server with Authorization header support
    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": app.config["CORS_ORIGINS"],
                "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
                "allow_headers": ["Content-Type", "Authorization"],
            }
        },
    )

    # Initialize SQLite schema and run safe migrations
    init_db(app.config["DATABASE_PATH"])

    # Register API blueprints
    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(students_bp)
    app.register_blueprint(attendance_bp)
    app.register_blueprint(vision_bp)

    @app.get("/")
    def root():
        return jsonify(
            {
                "service": app.config["APP_NAME"],
                "version": "2.0.0",
                "health_endpoint": "/api/health",
                "auth_endpoints": ["/api/auth/register", "/api/auth/login", "/api/auth/logout"],
                "dashboard_endpoint": "/api/dashboard/summary",
                "students_endpoint": "/api/students",
                "attendance_endpoint": "/api/attendance",
                "vision_endpoint": "/api/vision/status",
            }
        )

    @app.errorhandler(404)
    def handle_not_found(_err):
        return jsonify({"error": "Requested endpoint not found."}), 404

    @app.errorhandler(413)
    def handle_payload_too_large(_err):
        return jsonify({"error": "Uploaded image payload is too large (max 16 MB)."}), 413

    @app.errorhandler(500)
    def handle_server_error(_err):
        return jsonify({"error": "Internal server error occurred."}), 500

    return app


app = create_app()

if __name__ == "__main__":
    app.run(
        host=app.config["HOST"],
        port=app.config["PORT"],
        debug=app.config["DEBUG"],
    )
