from flask import Flask, jsonify
from flask_cors import CORS

from config import Config
from database import init_db
from routes import dashboard_bp, health_bp, students_bp


def create_app() -> Flask:
    """Flask application factory for FaceAttend backend."""
    app = Flask(__name__)
    app.config.from_object(Config)

    # Enable CORS for React + Vite development server
    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": app.config["CORS_ORIGINS"],
                "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
            }
        },
    )

    # Initialize SQLite schema and run safe migrations
    init_db(app.config["DATABASE_PATH"])

    # Register API blueprints
    app.register_blueprint(health_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(students_bp)

    @app.get("/")
    def root():
        return jsonify(
            {
                "service": app.config["APP_NAME"],
                "version": app.config["APP_VERSION"],
                "health_endpoint": "/api/health",
                "dashboard_endpoint": "/api/dashboard/summary",
            }
        )

    return app


app = create_app()

if __name__ == "__main__":
    app.run(
        host=app.config["HOST"],
        port=app.config["PORT"],
        debug=app.config["DEBUG"],
    )
