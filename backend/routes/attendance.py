
from flask import Blueprint, Response, current_app, jsonify, request

from services.attendance_service import (
    AttendanceDuplicateError,
    AttendanceNotFoundError,
    AttendanceValidationError,
    create_course,
    delete_attendance_record,
    delete_course,
    export_attendance_csv,
    get_daily_attendance_report,
    get_monthly_attendance_report,
    list_attendance_records,
    list_courses_and_sessions,
    mark_attendance,
    update_attendance_record,
    update_course,
    update_session_status,
)
from services.auth_service import require_auth

attendance_bp = Blueprint("attendance", __name__, url_prefix="/api")


@attendance_bp.get("/attendance")
@attendance_bp.get("/attendance/")
@require_auth
def get_attendance():
    search = request.args.get("search", "").strip()
    status = request.args.get("status", "all").strip().lower()
    date = request.args.get("date", "").strip()
    month = request.args.get("month", "").strip()
    course_id = request.args.get("course_id", "all").strip()
    session_id = request.args.get("session_id", "all").strip()
    student_id_raw = request.args.get("student_id", "").strip()
    student_id = int(student_id_raw) if student_id_raw.isdigit() else None

    result = list_attendance_records(
        db_path=current_app.config["DATABASE_PATH"],
        search=search,
        status=status,
        date=date,
        month=month,
        course_id=course_id,
        session_id=session_id,
        student_id=student_id,
    )
    return jsonify(result), 200


@attendance_bp.post("/attendance/mark")
@require_auth
def mark():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify({"error": "Invalid JSON payload."}), 400

    raw_student_id = payload.get("student_id")
    if raw_student_id is None:
        return jsonify({"error": "student_id is required."}), 400

    try:
        student_id = int(raw_student_id)
    except (TypeError, ValueError):
        return jsonify({"error": "student_id must be a valid integer."}), 400

    session_id = None
    if payload.get("session_id") not in (None, ""):
        try:
            session_id = int(payload["session_id"])
        except (TypeError, ValueError):
            return jsonify({"error": "session_id must be a valid integer."}), 400

    try:
        record = mark_attendance(
            db_path=current_app.config["DATABASE_PATH"],
            student_id=student_id,
            session_id=session_id,
            status=payload.get("status", "present"),
            method=payload.get("method", "Manual"),
            confidence=payload.get("confidence"),
            attendance_date=payload.get("date"),
        )
        return jsonify({
            "message": (
                f"Attendance marked as {record['status']} for "
                f"{record['student_name']} ({record['roll_number']}) "
                f"at {record['marked_time']}."
            ),
            "record": record,
        }), 201

    except AttendanceValidationError as exc:
        return jsonify({"error": str(exc)}), 400
    except AttendanceNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404
    except AttendanceDuplicateError as exc:
        return jsonify({
            "error": exc.message,
            "duplicate": True,
            "existing_record": exc.existing_record,
        }), 409


@attendance_bp.put("/attendance/<int:record_id>")
@require_auth
def edit_attendance(record_id: int):
    payload = request.get_json(silent=True) or {}
    try:
        record = update_attendance_record(
            current_app.config["DATABASE_PATH"],
            record_id,
            payload.get("status", ""),
        )
        return jsonify({
            "message": "Attendance status updated.",
            "record": record,
        }), 200
    except AttendanceValidationError as exc:
        return jsonify({"error": str(exc)}), 400
    except AttendanceNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404


@attendance_bp.delete("/attendance/<int:record_id>")
@require_auth
def remove_attendance(record_id: int):
    try:
        result = delete_attendance_record(
            current_app.config["DATABASE_PATH"], record_id
        )
        return jsonify({
            "message": "Attendance record deleted.",
            **result,
        }), 200
    except AttendanceNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404


@attendance_bp.get("/attendance/daily")
@require_auth
def daily_report():
    target_date = request.args.get("date", "").strip()
    session_id = request.args.get("session_id", "all").strip()

    data = get_daily_attendance_report(
        current_app.config["DATABASE_PATH"],
        target_date=target_date,
        session_id=session_id,
    )
    return jsonify(data), 200


@attendance_bp.get("/attendance/monthly")
@require_auth
def monthly_report():
    month = request.args.get("month", "").strip()
    course_id = request.args.get("course_id", "all").strip()

    data = get_monthly_attendance_report(
        current_app.config["DATABASE_PATH"],
        month=month,
        course_id=course_id,
    )
    return jsonify(data), 200


@attendance_bp.get("/attendance/export")
@require_auth
def export_csv():
    result = list_attendance_records(
        db_path=current_app.config["DATABASE_PATH"],
        search=request.args.get("search", "").strip(),
        status=request.args.get("status", "all").strip().lower(),
        date=request.args.get("date", "").strip(),
        month=request.args.get("month", "").strip(),
        course_id=request.args.get("course_id", "all").strip(),
    )

    csv_text = export_attendance_csv(result["records"])
    filename = (
        f"faceattend_attendance_"
        f"{request.args.get('date') or request.args.get('month') or 'all'}.csv"
    )

    return Response(
        csv_text,
        mimetype="text/csv",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"'
        },
    )


@attendance_bp.get("/courses")
@require_auth
def get_courses():
    data = list_courses_and_sessions(current_app.config["DATABASE_PATH"])
    return jsonify(data), 200


@attendance_bp.post("/courses")
@require_auth
def add_course():
    payload = request.get_json(silent=True) or {}

    try:
        course = create_course(
            current_app.config["DATABASE_PATH"], payload
        )
        return jsonify({
            "message": f"Course {course['course_code']} created.",
            "course": course,
        }), 201
    except AttendanceValidationError as exc:
        return jsonify({"error": str(exc)}), 400
    except AttendanceDuplicateError as exc:
        return jsonify({"error": exc.message}), 409


@attendance_bp.put("/courses/<int:course_id>")
@require_auth
def edit_course(course_id: int):
    payload = request.get_json(silent=True) or {}

    try:
        course = update_course(
            current_app.config["DATABASE_PATH"],
            course_id,
            payload,
        )
        return jsonify({
            "message": "Course updated successfully.",
            "course": course,
        }), 200
    except AttendanceValidationError as exc:
        return jsonify({"error": str(exc)}), 400
    except AttendanceNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404
    except AttendanceDuplicateError as exc:
        return jsonify({"error": exc.message}), 409


@attendance_bp.delete("/courses/<int:course_id>")
@require_auth
def remove_course(course_id: int):
    try:
        result = delete_course(
            current_app.config["DATABASE_PATH"],
            course_id,
        )
        return jsonify({
            "message": "Course deleted successfully.",
            **result,
        }), 200
    except AttendanceValidationError as exc:
        return jsonify({"error": str(exc)}), 400
    except AttendanceNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404


@attendance_bp.put("/sessions/<int:session_id>/status")
@require_auth
def change_session_status(session_id: int):
    payload = request.get_json(silent=True) or {}

    try:
        session = update_session_status(
            current_app.config["DATABASE_PATH"],
            session_id,
            str(payload.get("status", "")).strip().lower(),
        )
        return jsonify({
            "message": "Session status updated.",
            "session": session,
        }), 200
    except AttendanceValidationError as exc:
        return jsonify({"error": str(exc)}), 400
    except AttendanceNotFoundError as exc:
        return jsonify({"error": str(exc)}), 404
