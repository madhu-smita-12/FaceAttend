from .attendance import attendance_bp
from .auth import auth_bp
from .dashboard import dashboard_bp
from .health import health_bp
from .students import students_bp
from .vision import vision_bp

__all__ = [
    "health_bp",
    "auth_bp",
    "dashboard_bp",
    "students_bp",
    "attendance_bp",
    "vision_bp",
]
