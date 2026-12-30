
def update_course(db_path: str, course_id: int, payload: dict) -> dict:
    """Update an existing course."""
    if not isinstance(payload, dict):
        raise AttendanceValidationError("Invalid JSON payload.")

    course_code = str(payload.get("course_code", "")).strip().upper()
    course_name = str(payload.get("course_name", "")).strip()
    faculty_name = str(payload.get("faculty_name", "")).strip()
    department = str(payload.get("department", "Computer Science")).strip()
    room_number = str(payload.get("room_number", "")).strip()
    schedule_time = str(payload.get("schedule_time", "09:00 - 10:00")).strip()

    try:
        semester = int(payload.get("semester", 5))
    except (TypeError, ValueError) as exc:
        raise AttendanceValidationError("Semester must be a number.") from exc

    if not course_code or not course_name or not faculty_name or not room_number:
        raise AttendanceValidationError(
            "Course code, name, faculty, and room number are required."
        )

    if semester < 1:
        raise AttendanceValidationError("Semester must be greater than zero.")

    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()

        existing = cursor.execute(
            "SELECT id FROM courses WHERE id = ?", (course_id,)
        ).fetchone()

        if not existing:
            raise AttendanceNotFoundError(f"Course {course_id} not found.")

        duplicate = cursor.execute(
            """
            SELECT id FROM courses
            WHERE UPPER(course_code) = UPPER(?) AND id != ?
            """,
            (course_code, course_id),
        ).fetchone()

        if duplicate:
            raise AttendanceDuplicateError(
                f"Course code '{course_code}' already exists."
            )

        cursor.execute(
            """
            UPDATE courses
            SET course_code = ?,
                course_name = ?,
                faculty_name = ?,
                department = ?,
                semester = ?,
                room_number = ?,
                schedule_time = ?
            WHERE id = ?
            """,
            (
                course_code,
                course_name,
                faculty_name,
                department,
                semester,
                room_number,
                schedule_time,
                course_id,
            ),
        )

        parts = [part.strip() for part in schedule_time.split("-")]
        if len(parts) == 2 and parts[0] and parts[1]:
            today = datetime.now().strftime("%Y-%m-%d")
            cursor.execute(
                """
                UPDATE class_sessions
                SET start_time = ?, end_time = ?
                WHERE course_id = ?
                  AND session_date = ?
                  AND status = 'scheduled'
                """,
                (parts[0], parts[1], course_id, today),
            )

        conn.commit()

        row = cursor.execute(
            "SELECT * FROM courses WHERE id = ?", (course_id,)
        ).fetchone()

        return dict(row)
    finally:
        conn.close()


def delete_course(db_path: str, course_id: int) -> dict:
    """Delete a course only if it has no attendance history."""
    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()

        course = cursor.execute(
            "SELECT id, course_code FROM courses WHERE id = ?",
            (course_id,),
        ).fetchone()

        if not course:
            raise AttendanceNotFoundError(f"Course {course_id} not found.")

        attendance_count = cursor.execute(
            """
            SELECT COUNT(*)
            FROM attendance_records ar
            JOIN class_sessions cs ON ar.session_id = cs.id
            WHERE cs.course_id = ?
            """,
            (course_id,),
        ).fetchone()[0]

        if attendance_count > 0:
            raise AttendanceValidationError(
                "This course cannot be deleted because it has attendance records."
            )

        cursor.execute(
            "DELETE FROM courses WHERE id = ?", (course_id,)
        )
        conn.commit()

        return {
            "course_id": course_id,
            "course_code": course["course_code"],
        }
    finally:
        conn.close()
