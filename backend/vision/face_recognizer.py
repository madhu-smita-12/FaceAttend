import shutil
import threading
import time
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np

from database import get_db_connection
from vision.face_detector import FACE_SIZE, decode_base64_image, detect_faces, encode_image_to_data_url

_model_lock = threading.Lock()
_cached_recognizer = None
_cached_model_mtime = 0.0


def _create_lbph():
    if not hasattr(cv2, "face") or not hasattr(cv2.face, "LBPHFaceRecognizer_create"):
        raise RuntimeError(
            "opencv-contrib-python-headless is required for LBPH face recognition."
        )
    return cv2.face.LBPHFaceRecognizer_create(radius=1, neighbors=8, grid_x=8, grid_y=8)


def _distance_to_confidence(distance: float, threshold: float = 85.0) -> float:
    """Convert LBPH distance (0 = exact match) to an intuitive 0-100 confidence score."""
    if distance <= 0:
        return 100.0
    # Linear scale where distance=0 -> 100%, distance=threshold -> 55%, distance>=140 -> 0%
    if distance <= threshold:
        score = 100.0 - (distance / max(threshold, 1.0)) * 45.0
    else:
        score = 55.0 - ((distance - threshold) / 55.0) * 55.0
    return round(max(0.0, min(100.0, score)), 1)


def _load_recognizer(model_path: str):
    """Load the cached LBPH model if it exists and reload automatically when retrained."""
    global _cached_recognizer, _cached_model_mtime
    path = Path(model_path)
    if not path.exists():
        _cached_recognizer = None
        _cached_model_mtime = 0.0
        return None

    mtime = path.stat().st_mtime
    if _cached_recognizer is None or mtime != _cached_model_mtime:
        recognizer = _create_lbph()
        recognizer.read(str(path))
        _cached_recognizer = recognizer
        _cached_model_mtime = mtime
    return _cached_recognizer


def train_model_from_db(db_path: str, model_path: str) -> dict:
    """Train (or clear) the LBPH face recognizer using all stored student face samples."""
    global _cached_recognizer, _cached_model_mtime
    with _model_lock:
        conn = get_db_connection(db_path)
        try:
            rows = conn.execute(
                """
                SELECT sfs.student_id, sfs.image_path
                FROM student_face_samples sfs
                JOIN students s ON s.id = sfs.student_id
                ORDER BY sfs.student_id ASC, sfs.id ASC
                """
            ).fetchall()
        finally:
            conn.close()

        faces = []
        labels = []
        unique_students = set()

        for row in rows:
            img_path = Path(row["image_path"])
            if not img_path.exists():
                continue
            gray = cv2.imread(str(img_path), cv2.IMREAD_GRAYSCALE)
            if gray is None or gray.size == 0:
                continue
            if gray.shape != FACE_SIZE:
                gray = cv2.resize(gray, FACE_SIZE, interpolation=cv2.INTER_AREA)
            faces.append(gray)
            labels.append(int(row["student_id"]))
            unique_students.add(int(row["student_id"]))

        target_path = Path(model_path)
        target_path.parent.mkdir(parents=True, exist_ok=True)

        if not faces:
            if target_path.exists():
                target_path.unlink()
            _cached_recognizer = None
            _cached_model_mtime = 0.0
            return {
                "trained": False,
                "samples_used": 0,
                "students_trained": 0,
                "message": "No face samples available to train.",
            }

        recognizer = _create_lbph()
        recognizer.train(faces, np.array(labels, dtype=np.int32))
        recognizer.save(str(target_path))

        _cached_recognizer = recognizer
        _cached_model_mtime = target_path.stat().st_mtime

        return {
            "trained": True,
            "samples_used": len(faces),
            "students_trained": len(unique_students),
            "model_file": target_path.name,
        }


def register_student_faces(
    db_path: str,
    face_data_dir: str,
    model_path: str,
    student_id: int,
    images: list[str],
    replace_existing: bool = False,
) -> dict:
    """Detect faces from base64 images, store normalized samples, and retrain the LBPH model."""
    if not images or not isinstance(images, list):
        raise ValueError("Provide at least one image to register student face data.")

    conn = get_db_connection(db_path)
    try:
        student = conn.execute(
            "SELECT id, full_name, roll_number FROM students WHERE id = ?",
            (student_id,),
        ).fetchone()
        if not student:
            raise LookupError(f"Student with ID {student_id} not found.")

        student_dir = Path(face_data_dir) / str(student_id)
        if replace_existing and student_dir.exists():
            shutil.rmtree(student_dir)
            conn.execute("DELETE FROM student_face_samples WHERE student_id = ?", (student_id,))
        student_dir.mkdir(parents=True, exist_ok=True)

        saved_count = 0
        rejected = []
        now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")

        for idx, data_url in enumerate(images, start=1):
            try:
                frame = decode_base64_image(data_url)
            except ValueError as exc:
                rejected.append({"index": idx, "reason": str(exc)})
                continue

            detected = detect_faces(frame, min_size=(50, 50))
            if not detected:
                rejected.append(
                    {"index": idx, "reason": "No clear face detected in this image."}
                )
                continue

            # Save the largest detected face crop
            face_roi = detected[0]["roi"]
            filename = f"sample_{int(time.time() * 1000)}_{idx}.jpg"
            save_path = student_dir / filename
            cv2.imwrite(str(save_path), face_roi, [int(cv2.IMWRITE_JPEG_QUALITY), 92])

            conn.execute(
                """
                INSERT INTO student_face_samples (student_id, image_path, created_at)
                VALUES (?, ?, ?)
                """,
                (student_id, str(save_path), now_iso),
            )
            saved_count += 1

        total_samples = conn.execute(
            "SELECT COUNT(*) FROM student_face_samples WHERE student_id = ?",
            (student_id,),
        ).fetchone()[0]

        conn.execute(
            "UPDATE students SET face_registered = ?, updated_at = ? WHERE id = ?",
            (1 if total_samples > 0 else 0, now_iso, student_id),
        )
        conn.commit()
    finally:
        conn.close()

    if saved_count == 0:
        first_reason = rejected[0]["reason"] if rejected else "No valid face images provided."
        raise ValueError(f"No face could be registered. {first_reason}")

    training = train_model_from_db(db_path, model_path)
    return {
        "student_id": student_id,
        "saved_samples": saved_count,
        "total_samples": total_samples,
        "rejected": rejected,
        "face_registered": total_samples > 0,
        "training": training,
    }


def get_student_face_samples(db_path: str, student_id: int) -> list[dict]:
    """Return metadata and base64 thumbnails for a student's registered face samples."""
    conn = get_db_connection(db_path)
    try:
        rows = conn.execute(
            """
            SELECT id, image_path, created_at
            FROM student_face_samples
            WHERE student_id = ?
            ORDER BY id DESC
            """,
            (student_id,),
        ).fetchall()
    finally:
        conn.close()

    samples = []
    for row in rows:
        path = Path(row["image_path"])
        thumbnail = None
        if path.exists():
            img = cv2.imread(str(path), cv2.IMREAD_GRAYSCALE)
            if img is not None:
                thumbnail = encode_image_to_data_url(img, quality=80)
        samples.append(
            {
                "id": row["id"],
                "created_at": row["created_at"],
                "thumbnail": thumbnail,
            }
        )
    return samples


def delete_student_faces(
    db_path: str, face_data_dir: str, model_path: str, student_id: int
) -> dict:
    """Delete all stored face samples for a student and retrain the model."""
    conn = get_db_connection(db_path)
    try:
        student = conn.execute(
            "SELECT id, full_name FROM students WHERE id = ?", (student_id,)
        ).fetchone()
        if not student:
            raise LookupError(f"Student with ID {student_id} not found.")

        conn.execute("DELETE FROM student_face_samples WHERE student_id = ?", (student_id,))
        conn.execute(
            "UPDATE students SET face_registered = 0, updated_at = ? WHERE id = ?",
            (datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"), student_id),
        )
        conn.commit()
    finally:
        conn.close()

    student_dir = Path(face_data_dir) / str(student_id)
    if student_dir.exists():
        shutil.rmtree(student_dir)

    training = train_model_from_db(db_path, model_path)
    return {"student_id": student_id, "face_registered": False, "training": training}


def recognize_faces_in_frame(
    db_path: str,
    model_path: str,
    image_data_url: str,
    threshold: float = 85.0,
) -> dict:
    """Detect all faces in a frame and attempt LBPH recognition against registered students."""
    frame = decode_base64_image(image_data_url)
    img_height, img_width = frame.shape[:2]
    detected = detect_faces(frame, min_size=(50, 50))

    if not detected:
        return {
            "frame_size": {"width": img_width, "height": img_height},
            "faces_detected": 0,
            "model_ready": Path(model_path).exists(),
            "results": [],
        }

    with _model_lock:
        recognizer = _load_recognizer(model_path)
        predictions = []
        for item in detected:
            if recognizer is None:
                predictions.append((None, None))
            else:
                try:
                    label, distance = recognizer.predict(item["roi"])
                    predictions.append((int(label), float(distance)))
                except cv2.error:
                    predictions.append((None, None))

    # Fetch student details for all predicted IDs in a single query
    candidate_ids = list({label for label, _ in predictions if label is not None})
    student_map = {}
    if candidate_ids:
        conn = get_db_connection(db_path)
        try:
            placeholders = ",".join("?" for _ in candidate_ids)
            rows = conn.execute(
                f"""
                SELECT id, full_name, roll_number, department, semester, section
                FROM students
                WHERE id IN ({placeholders})
                """,
                candidate_ids,
            ).fetchall()
            student_map = {int(row["id"]): dict(row) for row in rows}
        finally:
            conn.close()

    results = []
    for item, (label, distance) in zip(detected, predictions):
        matched = False
        student = None
        confidence = 0.0
        if label is not None and distance is not None:
            confidence = _distance_to_confidence(distance, threshold=threshold)
            if distance <= threshold and label in student_map:
                matched = True
                student = student_map[label]

        results.append(
            {
                "bbox": item["bbox"],
                "matched": matched,
                "student": student,
                "distance": round(distance, 2) if distance is not None else None,
                "confidence": confidence,
            }
        )

    return {
        "frame_size": {"width": img_width, "height": img_height},
        "faces_detected": len(results),
        "model_ready": recognizer is not None,
        "threshold": threshold,
        "results": results,
    }


def get_vision_status(db_path: str, model_path: str) -> dict:
    """Return live diagnostics for the OpenCV Haar + LBPH face recognition pipeline."""
    conn = get_db_connection(db_path)
    try:
        enrolled_students = conn.execute(
            "SELECT COUNT(*) FROM students WHERE face_registered = 1"
        ).fetchone()[0]
        total_samples = conn.execute(
            "SELECT COUNT(*) FROM student_face_samples"
        ).fetchone()[0]
    finally:
        conn.close()

    model_exists = Path(model_path).exists()
    return {
        "status": "ready" if model_exists else "awaiting_samples",
        "available": True,
        "opencv_version": cv2.__version__,
        "engine": "OpenCV Haar Cascade + LBPH Recognizer",
        "model_trained": model_exists,
        "enrolled_students": enrolled_students,
        "total_samples": total_samples,
        "message": (
            f"Model ready with {enrolled_students} enrolled student(s) ({total_samples} samples)."
            if model_exists
            else "OpenCV active. Register student face samples to train the recognition model."
        ),
    }
