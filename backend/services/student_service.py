import re
import sqlite3
from datetime import datetime, timezone

from database import get_db_connection

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
ROLL_NUMBER_REGEX = re.compile(r"^[A-Za-z0-9][A-Za-z0-9/_-]{1,29}$")
SECTION_REGEX = re.compile(r"^[A-Za-z0-9]{1,10}$")


class StudentValidationError(Exception):
    """Raised when incoming student fields fail validation."""

    def __init__(self, message: str, field_errors: dict | None = None):
        super().__init__(message)
        self.message = message
        self.field_errors = field_errors or {}


class StudentConflictError(Exception):
    """Raised when a duplicate roll number or email is submitted."""

    def __init__(self, message: str, field: str | None = None):
        super().__init__(message)
        self.message = message
        self.field = field


class StudentNotFoundError(Exception):
    """Raised when a requested student ID does not exist."""


def _serialize_student(row: sqlite3.Row) -> dict:
    keys = row.keys()
    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "roll_number": row["roll_number"],
        "email": row["email"],
        "department": row["department"],
        "semester": row["semester"],
        "section": row["section"],
        "face_registered": bool(row["face_registered"]),
        "face_sample_count": int(row["face_sample_count"]) if "face_sample_count" in keys else 0,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def validate_student_payload(payload: dict) -> dict:
    """Validate and normalize student registration/update payload."""
    if not isinstance(payload, dict):
        raise StudentValidationError("Invalid request body. JSON object expected.")

    errors = {}

    full_name = str(payload.get("full_name", "")).strip()
    roll_number = str(payload.get("roll_number", "")).strip().upper()
    email = str(payload.get("email", "")).strip().lower()
    department = str(payload.get("department", "")).strip()
    section = str(payload.get("section", "")).strip().upper()
    raw_semester = payload.get("semester", "")

    if not full_name:
        errors["full_name"] = "Student name is required."
    elif len(full_name) < 2:
        errors["full_name"] = "Student name must be at least 2 characters."
    elif len(full_name) > 100:
        errors["full_name"] = "Student name must be 100 characters or fewer."

    if not roll_number:
        errors["roll_number"] = "Roll number is required."
    elif not ROLL_NUMBER_REGEX.match(roll_number):
        errors["roll_number"] = (
            "Roll number must be 2–30 characters (letters, numbers, '-', '_', or '/')."
        )

    if not email:
        errors["email"] = "Email address is required."
    elif not EMAIL_REGEX.match(email):
        errors["email"] = "Enter a valid email address."

    if not department:
        errors["department"] = "Department is required."
    elif len(department) > 80:
        errors["department"] = "Department must be 80 characters or fewer."

    semester = None
    if raw_semester in ("", None):
        errors["semester"] = "Semester is required."
    else:
        try:
            semester = int(raw_semester)
            if semester < 1 or semester > 8:
                errors["semester"] = "Semester must be between 1 and 8."
        except (TypeError, ValueError):
            errors["semester"] = "Semester must be a valid number (1–8)."

    if not section:
        errors["section"] = "Section is required."
    elif not SECTION_REGEX.match(section):
        errors["section"] = "Section must be 1–10 letters or numbers (e.g., A, B, C)."

    if errors:
        first_error = next(iter(errors.values()))
        raise StudentValidationError(first_error, field_errors=errors)

    return {
        "full_name": full_name,
        "roll_number": roll_number,
        "email": email,
        "department": department,
        "semester": semester,
        "section": section,
    }


def list_students(
    db_path: str,
    search: str = "",
    department: str = "all",
    semester: str = "all",
    section: str = "all",
) -> dict:
    """List students from SQLite with optional search and academic filters."""
    conn = get_db_connection(db_path)
    try:
        query = """
            SELECT id, full_name, roll_number, email, department, semester, section,
                   face_registered, created_at, updated_at,
                   (SELECT COUNT(*) FROM student_face_samples WHERE student_id = students.id) AS face_sample_count
            FROM students
            WHERE 1 = 1
        """
        params = []

        if search:
            like = f"%{search}%"
            query += " AND (full_name LIKE ? OR roll_number LIKE ?)"
            params.extend([like, like])

        if department and department.lower() != "all":
            query += " AND LOWER(department) = LOWER(?)"
            params.append(department)

        if semester and str(semester).lower() != "all":
            try:
                query += " AND semester = ?"
                params.append(int(semester))
            except ValueError:
                pass

        if section and section.lower() != "all":
            query += " AND UPPER(section) = UPPER(?)"
            params.append(section)

        query += " ORDER BY id DESC"
        rows = conn.execute(query, params).fetchall()

        departments = [
            row[0]
            for row in conn.execute(
                "SELECT DISTINCT department FROM students ORDER BY department ASC"
            ).fetchall()
        ]
        semesters = [
            row[0]
            for row in conn.execute(
                "SELECT DISTINCT semester FROM students ORDER BY semester ASC"
            ).fetchall()
        ]
        sections = [
            row[0]
            for row in conn.execute(
                "SELECT DISTINCT section FROM students ORDER BY section ASC"
            ).fetchall()
        ]
        total_all = conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]

        return {
            "students": [_serialize_student(row) for row in rows],
            "total": len(rows),
            "total_registered": total_all,
            "filters": {
                "departments": departments,
                "semesters": semesters,
                "sections": sections,
            },
        }
    finally:
        conn.close()


def get_student_by_id(db_path: str, student_id: int) -> dict:
    """Fetch a single student record by primary key."""
    conn = get_db_connection(db_path)
    try:
        row = conn.execute(
            """
            SELECT id, full_name, roll_number, email, department, semester, section,
                   face_registered, created_at, updated_at
            FROM students
            WHERE id = ?
            """,
            (student_id,),
        ).fetchone()
        if not row:
            raise StudentNotFoundError(f"Student with ID {student_id} not found.")
        return _serialize_student(row)
    finally:
        conn.close()


def _check_duplicates(
    cursor: sqlite3.Cursor, roll_number: str, email: str, exclude_id: int | None = None
) -> None:
    if exclude_id is None:
        dup_roll = cursor.execute(
            "SELECT id FROM students WHERE LOWER(roll_number) = LOWER(?)",
            (roll_number,),
        ).fetchone()
        dup_email = cursor.execute(
            "SELECT id FROM students WHERE LOWER(email) = LOWER(?)",
            (email,),
        ).fetchone()
    else:
        dup_roll = cursor.execute(
            "SELECT id FROM students WHERE LOWER(roll_number) = LOWER(?) AND id != ?",
            (roll_number, exclude_id),
        ).fetchone()
        dup_email = cursor.execute(
            "SELECT id FROM students WHERE LOWER(email) = LOWER(?) AND id != ?",
            (email, exclude_id),
        ).fetchone()

    if dup_roll:
        raise StudentConflictError(
            f"A student with roll number '{roll_number}' is already registered.",
            field="roll_number",
        )
    if dup_email:
        raise StudentConflictError(
            f"A student with email '{email}' is already registered.",
            field="email",
        )


def create_student(db_path: str, payload: dict) -> dict:
    """Validate and insert a new student record into SQLite."""
    data = validate_student_payload(payload)
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")

    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()
        _check_duplicates(cursor, data["roll_number"], data["email"])

        cursor.execute(
            """
            INSERT INTO students (
                full_name, roll_number, email, department, semester, section,
                face_registered, created_at, updated_at
            )
            VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
            """,
            (
                data["full_name"],
                data["roll_number"],
                data["email"],
                data["department"],
                data["semester"],
                data["section"],
                now_iso,
                now_iso,
            ),
        )
        new_id = cursor.lastrowid
        conn.commit()

        row = cursor.execute(
            """
            SELECT id, full_name, roll_number, email, department, semester, section,
                   face_registered, created_at, updated_at
            FROM students
            WHERE id = ?
            """,
            (new_id,),
        ).fetchone()
        return _serialize_student(row)
    except sqlite3.IntegrityError as exc:
        msg = str(exc).lower()
        if "roll_number" in msg:
            raise StudentConflictError(
                f"A student with roll number '{data['roll_number']}' is already registered.",
                field="roll_number",
            ) from exc
        if "email" in msg:
            raise StudentConflictError(
                f"A student with email '{data['email']}' is already registered.",
                field="email",
            ) from exc
        raise StudentConflictError("Student record conflicts with an existing entry.") from exc
    finally:
        conn.close()


def update_student(db_path: str, student_id: int, payload: dict) -> dict:
    """Validate and update an existing student record in SQLite."""
    data = validate_student_payload(payload)
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")

    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()
        existing = cursor.execute(
            "SELECT id FROM students WHERE id = ?", (student_id,)
        ).fetchone()
        if not existing:
            raise StudentNotFoundError(f"Student with ID {student_id} not found.")

        _check_duplicates(cursor, data["roll_number"], data["email"], exclude_id=student_id)

        cursor.execute(
            """
            UPDATE students
            SET full_name = ?,
                roll_number = ?,
                email = ?,
                department = ?,
                semester = ?,
                section = ?,
                updated_at = ?
            WHERE id = ?
            """,
            (
                data["full_name"],
                data["roll_number"],
                data["email"],
                data["department"],
                data["semester"],
                data["section"],
                now_iso,
                student_id,
            ),
        )
        conn.commit()

        row = cursor.execute(
            """
            SELECT id, full_name, roll_number, email, department, semester, section,
                   face_registered, created_at, updated_at
            FROM students
            WHERE id = ?
            """,
            (student_id,),
        ).fetchone()
        return _serialize_student(row)
    except sqlite3.IntegrityError as exc:
        msg = str(exc).lower()
        if "roll_number" in msg:
            raise StudentConflictError(
                f"A student with roll number '{data['roll_number']}' is already registered.",
                field="roll_number",
            ) from exc
        if "email" in msg:
            raise StudentConflictError(
                f"A student with email '{data['email']}' is already registered.",
                field="email",
            ) from exc
        raise StudentConflictError("Student record conflicts with an existing entry.") from exc
    finally:
        conn.close()


def delete_student(db_path: str, student_id: int) -> dict:
    """Delete a student record by ID from SQLite."""
    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()
        existing = cursor.execute(
            "SELECT id, full_name, roll_number FROM students WHERE id = ?",
            (student_id,),
        ).fetchone()
        if not existing:
            raise StudentNotFoundError(f"Student with ID {student_id} not found.")

        cursor.execute("DELETE FROM students WHERE id = ?", (student_id,))
        conn.commit()
        return {
            "id": existing["id"],
            "full_name": existing["full_name"],
            "roll_number": existing["roll_number"],
        }
    finally:
        conn.close()
