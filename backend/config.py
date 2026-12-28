import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


class Config:
    """Application configuration loaded from environment variables."""

    APP_NAME = "FaceAttend API"
    APP_VERSION = "0.1.0"
    ENV = os.getenv("FLASK_ENV", "development")
    DEBUG = os.getenv("FLASK_DEBUG", "true").lower() == "true"
    HOST = os.getenv("FLASK_HOST", "127.0.0.1")
    PORT = int(os.getenv("FLASK_PORT", "5000"))

    raw_db_path = os.getenv("DATABASE_PATH", "database/faceattend.db")
    DATABASE_PATH = str(
        Path(raw_db_path) if Path(raw_db_path).is_absolute() else BASE_DIR / raw_db_path
    )

    FACE_DATA_DIR = str(BASE_DIR / "storage" / "faces")
    MODEL_PATH = str(BASE_DIR / "storage" / "models" / "lbph_model.yml")
    TOKEN_TTL_HOURS = int(os.getenv("TOKEN_TTL_HOURS", "24"))
    RECOGNITION_THRESHOLD = float(os.getenv("RECOGNITION_THRESHOLD", "85.0"))

    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]
