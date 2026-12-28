from flask import Blueprint, current_app, jsonify, request

from services.attendance_service import (
    AttendanceNotFoundError,
    get_student_attendance_history,
)
from services.auth_service import require_auth
from services.student_service import (
    StudentConflictError,
    StudentNotFoundError,
    StudentValidationError,
    create_student,
    delete_student,
    get_student_by_id,
    list_students,
    update_student,
)
from vision import delete_student_faces

students_bp = Blueprint("students", __name__, url_prefix="/api/students")


@students_bp.get("")
@students_bp.get("/")
@require_auth
def get_students():
    """Return all registered students from SQLite with optional search/filter params."""
    search = request.args.get("search", "").strip()
    department = request.args.get("department", "all").strip()
    semester = request.args.get("semester", "all").strip()
    section = request.args.get("section", "all").strip()

    result = list_students(
        db_path=current_app.config["DATABASE_PATH"],
        search=search,
        department=department,
        semester=semester,
        section=section,
    )
    return jsonify(result), 200


@students_bp.get("/<int:student_id>")
@require_auth
def get_student(student_id: int):
    """Fetch a single student record by ID."""
    try:
        student = get_student_by_id(current_app.config["DATABASE_PATH"], student_id)
        return jsonify({"student": student}), 200
    except StudentNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404


@students_bp.get("/<int:student_id>/attendance")
@require_auth
def student_attendance_history(student_id: int):
    """Fetch full attendance history and summary metrics for an individual student."""
    month = request.args.get("month", "").strip()
    try:
        history = get_student_attendance_history(
            current_app.config["DATABASE_PATH"],
            student_id,
            month=month,
        )
        return jsonify(history), 200
    except AttendanceNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404


@students_bp.post("")
@students_bp.post("/")
@require_auth
def add_student():
    """Register a new student in SQLite."""
    payload = request.get_json(silent=True)
    if payload is None:
        return jsonify({"error": "Invalid JSON payload."}), 400

    try:
        student = create_student(current_app.config["DATABASE_PATH"], payload)
        return (
            jsonify(
                {
                    "message": f"Student {student['full_name']} ({student['roll_number']}) registered successfully.",
                    "student": student,
                }
            ),
            201,
        )
    except StudentValidationError as exc:
        return jsonify({"error": exc.message, "field_errors": exc.field_errors}), 400
    except StudentConflictError as exc:
        field_errors = {exc.field: exc.message} if exc.field else {}
        return jsonify({"error": exc.message, "field_errors": field_errors}), 409


@students_bp.put("/<int:student_id>")
@require_auth
def edit_student(student_id: int):
    """Update an existing student record in SQLite."""
    payload = request.get_json(silent=True)
    if payload is None:
        return jsonify({"error": "Invalid JSON payload."}), 400

    try:
        student = update_student(current_app.config["DATABASE_PATH"], student_id, payload)
        return (
            jsonify(
                {
                    "message": f"Student {student['full_name']} ({student['roll_number']}) updated successfully.",
                    "student": student,
                }
            ),
            200,
        )
    except StudentNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404
    except StudentValidationError as exc:
        return jsonify({"error": exc.message, "field_errors": exc.field_errors}), 400
    except StudentConflictError as exc:
        field_errors = {exc.field: exc.message} if exc.field else {}
        return jsonify({"error": exc.message, "field_errors": field_errors}), 409


@students_bp.delete("/<int:student_id>")
@require_auth
def remove_student(student_id: int):
    """Delete a student record and clean up associated face samples."""
    try:
        try:
            delete_student_faces(
                current_app.config["DATABASE_PATH"],
                current_app.config["FACE_DATA_DIR"],
                current_app.config["MODEL_PATH"],
                student_id,
            )
        except Exception:
            pass
        deleted = delete_student(current_app.config["DATABASE_PATH"], student_id)
        return (
            jsonify(
                {
                    "message": f"Student {deleted['full_name']} ({deleted['roll_number']}) deleted successfully.",
                    "deleted": deleted,
                }
            ),
            200,
        )
    except StudentNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404
