from flask import Blueprint, current_app, jsonify, request

from services.attendance_service import (
    AttendanceDuplicateError,
    AttendanceNotFoundError,
    AttendanceValidationError,
    mark_attendance,
)
from services.auth_service import require_auth
from vision import (
    delete_student_faces,
    get_student_face_samples,
    get_vision_status,
    recognize_faces_in_frame,
    register_student_faces,
    train_model_from_db,
)

vision_bp = Blueprint("vision", __name__, url_prefix="/api/vision")


@vision_bp.get("/status")
@require_auth
def vision_status():
    """Return live status of OpenCV Haar + LBPH pipeline."""
    status = get_vision_status(
        current_app.config["DATABASE_PATH"],
        current_app.config["MODEL_PATH"],
    )
    return jsonify(status), 200


@vision_bp.post("/retrain")
@require_auth
def retrain():
    """Force retrain the LBPH face recognizer model from all stored face samples."""
    result = train_model_from_db(
        current_app.config["DATABASE_PATH"],
        current_app.config["MODEL_PATH"],
    )
    return jsonify({"message": "Model retraining completed.", **result}), 200


@vision_bp.get("/faces/<int:student_id>")
@require_auth
def list_faces(student_id: int):
    samples = get_student_face_samples(current_app.config["DATABASE_PATH"], student_id)
    return jsonify({"student_id": student_id, "samples": samples, "count": len(samples)}), 200


@vision_bp.post("/register-face/<int:student_id>")
@require_auth
def register_face(student_id: int):
    """Register one or more webcam/uploaded face images for a student and retrain the LBPH model."""
    payload = request.get_json(silent=True) or {}
    images = payload.get("images")
    if not images and payload.get("image"):
        images = [payload["image"]]
    replace_existing = bool(payload.get("replace_existing", False))

    try:
        result = register_student_faces(
            db_path=current_app.config["DATABASE_PATH"],
            face_data_dir=current_app.config["FACE_DATA_DIR"],
            model_path=current_app.config["MODEL_PATH"],
            student_id=student_id,
            images=images or [],
            replace_existing=replace_existing,
        )
        return (
            jsonify(
                {
                    "message": (
                        f"Registered {result['saved_samples']} face sample(s) "
                        f"(total: {result['total_samples']}). Model retrained successfully."
                    ),
                    **result,
                }
            ),
            201,
        )
    except LookupError as exc:
        return jsonify({"error": str(exc)}), 404
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"Face registration failed: {exc}"}), 500


@vision_bp.delete("/faces/<int:student_id>")
@require_auth
def remove_faces(student_id: int):
    try:
        result = delete_student_faces(
            db_path=current_app.config["DATABASE_PATH"],
            face_data_dir=current_app.config["FACE_DATA_DIR"],
            model_path=current_app.config["MODEL_PATH"],
            student_id=student_id,
        )
        return jsonify({"message": "Student face data removed.", **result}), 200
    except LookupError as exc:
        return jsonify({"error": str(exc)}), 404


@vision_bp.post("/recognize")
@require_auth
def recognize():
    """
    Detect and recognize faces from a webcam frame.
    When auto_mark=True, automatically logs attendance for matched students
    while enforcing duplicate-day prevention.
    """
    payload = request.get_json(silent=True) or {}
    image = payload.get("image", "")
    auto_mark = bool(payload.get("auto_mark", False))
    status = str(payload.get("status", "present")).strip().lower()
    raw_session_id = payload.get("session_id")
    session_id = int(raw_session_id) if raw_session_id not in (None, "") else None
    threshold = float(current_app.config.get("RECOGNITION_THRESHOLD", 85.0))

    if not image:
        return jsonify({"error": "Webcam frame image (base64) is required."}), 400

    try:
        recognition = recognize_faces_in_frame(
            db_path=current_app.config["DATABASE_PATH"],
            model_path=current_app.config["MODEL_PATH"],
            image_data_url=image,
            threshold=threshold,
        )
    except ValueError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"Recognition error: {exc}"}), 500

    if auto_mark:
        for item in recognition["results"]:
            if not item["matched"] or not item["student"]:
                item["attendance"] = None
                continue
            student_id = int(item["student"]["id"])
            try:
                record = mark_attendance(
                    db_path=current_app.config["DATABASE_PATH"],
                    student_id=student_id,
                    session_id=session_id,
                    status=status if status in ("present", "late") else "present",
                    method="Face Recognition",
                    confidence=item["confidence"],
                )
                item["attendance"] = {
                    "marked": True,
                    "duplicate": False,
                    "message": (
                        f"Marked {record['status']} for {record['student_name']} "
                        f"at {record['marked_time']}"
                    ),
                    "record": record,
                }
            except AttendanceDuplicateError as exc:
                item["attendance"] = {
                    "marked": False,
                    "duplicate": True,
                    "message": exc.message,
                    "existing_record": exc.existing_record,
                }
            except (AttendanceValidationError, AttendanceNotFoundError) as exc:
                item["attendance"] = {
                    "marked": False,
                    "duplicate": False,
                    "message": str(exc),
                }

    return jsonify(recognition), 200
