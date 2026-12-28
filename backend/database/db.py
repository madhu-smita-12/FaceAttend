import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from werkzeug.security import generate_password_hash


def get_db_connection(db_path: str) -> sqlite3.Connection:
    """Open a SQLite connection with dictionary-like Row access and FK enforcement."""
    Path(db_path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path, timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db(db_path: str) -> None:
    """Create initial database schema, run safe column migrations, and seed once."""
    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()

        cursor.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'faculty' CHECK(role IN ('admin', 'faculty')),
                department TEXT NOT NULL DEFAULT 'Computer Science',
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS auth_tokens (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                token_hash TEXT NOT NULL UNIQUE,
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS students (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                roll_number TEXT NOT NULL UNIQUE COLLATE NOCASE,
                full_name TEXT NOT NULL,
                department TEXT NOT NULL,
                semester INTEGER NOT NULL,
                section TEXT NOT NULL DEFAULT 'A',
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                face_registered INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT
            );

            CREATE TABLE IF NOT EXISTS student_face_samples (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id INTEGER NOT NULL,
                image_path TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS courses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                course_code TEXT NOT NULL UNIQUE,
                course_name TEXT NOT NULL,
                faculty_name TEXT NOT NULL,
                department TEXT NOT NULL,
                semester INTEGER NOT NULL,
                room_number TEXT NOT NULL,
                schedule_time TEXT NOT NULL,
                enrolled_count INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS class_sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                course_id INTEGER NOT NULL,
                session_date TEXT NOT NULL,
                start_time TEXT NOT NULL,
                end_time TEXT NOT NULL,
                status TEXT NOT NULL CHECK(status IN ('scheduled', 'active', 'completed')),
                capture_mode TEXT NOT NULL DEFAULT 'Webcam AI Ready',
                present_count INTEGER NOT NULL DEFAULT 0,
                late_count INTEGER NOT NULL DEFAULT 0,
                total_students INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS attendance_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id INTEGER NOT NULL,
                student_id INTEGER NOT NULL,
                attendance_date TEXT,
                marked_time TEXT,
                status TEXT NOT NULL CHECK(status IN ('present', 'late', 'absent')),
                marked_at TEXT NOT NULL,
                method TEXT NOT NULL DEFAULT 'Face Recognition',
                confidence REAL,
                FOREIGN KEY (session_id) REFERENCES class_sessions (id) ON DELETE CASCADE,
                FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS system_meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )

        # Ensure existing databases gain any new columns safely
        _migrate_students_table(cursor)
        _migrate_attendance_table(cursor)

        # Prevent duplicate attendance for the same student in the same session on the same day
        cursor.execute(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_attendance_per_day
            ON attendance_records (student_id, session_id, attendance_date)
            """
        )

        # Seed default demo admin account if no users exist yet
        existing_users = cursor.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        if existing_users == 0:
            cursor.execute(
                """
                INSERT INTO users (full_name, email, password_hash, role, department, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    "Faculty Administrator",
                    "admin@faceattend.edu",
                    generate_password_hash("Admin@123"),
                    "admin",
                    "Computer Science",
                    datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S"),
                ),
            )

        # Mark existing seeded DBs so deleted records are never automatically re-inserted
        already_seeded = cursor.execute(
            "SELECT value FROM system_meta WHERE key = 'initial_seed_applied'"
        ).fetchone()
        existing_courses = cursor.execute("SELECT COUNT(*) FROM courses").fetchone()[0]

        if not already_seeded:
            if existing_courses == 0:
                _seed_initial_courses(cursor)
            cursor.execute(
                "INSERT OR REPLACE INTO system_meta (key, value, updated_at) VALUES (?, ?, ?)",
                ("initial_seed_applied", "1", datetime.now(timezone.utc).isoformat()),
            )
        else:
            # Ensure today always has class sessions for live attendance demos
            ensure_today_sessions(cursor)

        cursor.execute(
            "INSERT OR REPLACE INTO system_meta (key, value, updated_at) VALUES (?, ?, ?)",
            ("schema_version", "2.0.0", datetime.now(timezone.utc).isoformat()),
        )

        conn.commit()
    finally:
        conn.close()


def _migrate_students_table(cursor: sqlite3.Cursor) -> None:
    """Add section and updated_at columns to legacy students tables if missing."""
    columns = {
        row[1] for row in cursor.execute("PRAGMA table_info(students)").fetchall()
    }
    if "section" not in columns:
        cursor.execute(
            "ALTER TABLE students ADD COLUMN section TEXT NOT NULL DEFAULT 'A'"
        )
    if "updated_at" not in columns:
        cursor.execute("ALTER TABLE students ADD COLUMN updated_at TEXT")


def _migrate_attendance_table(cursor: sqlite3.Cursor) -> None:
    """Add attendance_date and marked_time columns and backfill legacy rows."""
    columns = {
        row[1] for row in cursor.execute("PRAGMA table_info(attendance_records)").fetchall()
    }
    if "attendance_date" not in columns:
        cursor.execute("ALTER TABLE attendance_records ADD COLUMN attendance_date TEXT")
    if "marked_time" not in columns:
        cursor.execute("ALTER TABLE attendance_records ADD COLUMN marked_time TEXT")

    rows = cursor.execute(
        """
        SELECT ar.id, ar.marked_at, cs.session_date
        FROM attendance_records ar
        LEFT JOIN class_sessions cs ON ar.session_id = cs.id
        WHERE ar.attendance_date IS NULL OR ar.marked_time IS NULL
        """
    ).fetchall()
    for row in rows:
        marked_at = str(row["marked_at"] or "")
        date_part = row["session_date"] or datetime.now().strftime("%Y-%m-%d")
        time_part = "00:00:00"
        if " " in marked_at:
            parts = marked_at.split(" ", 1)
            if len(parts[0]) == 10 and parts[0][4] == "-":
                date_part = parts[0]
            time_part = parts[1][:8]
        elif "T" in marked_at:
            parts = marked_at.split("T", 1)
            if len(parts[0]) == 10 and parts[0][4] == "-":
                date_part = parts[0]
            time_part = parts[1][:8]
        elif len(marked_at) >= 5:
            time_part = marked_at[:8]

        cursor.execute(
            "UPDATE attendance_records SET attendance_date = ?, marked_time = ? WHERE id = ?",
            (date_part, time_part, row["id"]),
        )


def ensure_today_sessions(cursor: sqlite3.Cursor) -> None:
    """Create today's scheduled class sessions from existing courses if none exist for today."""
    today = datetime.now().strftime("%Y-%m-%d")
    count_today = cursor.execute(
        "SELECT COUNT(*) FROM class_sessions WHERE session_date = ?", (today,)
    ).fetchone()[0]
    if count_today > 0:
        return

    courses = cursor.execute(
        "SELECT id, schedule_time, enrolled_count FROM courses ORDER BY id"
    ).fetchall()
    if not courses:
        return

    for idx, course in enumerate(courses):
        raw_time = str(course["schedule_time"] or "09:00 - 10:00")
        parts = [p.strip() for p in raw_time.split("-")]
        start_time = parts[0] if len(parts) >= 1 and parts[0] else "09:00"
        end_time = parts[1] if len(parts) >= 2 and parts[1] else "10:00"
        status = "active" if idx == 0 else "scheduled"
        mode = "Webcam AI Ready" if idx == 0 else "Scheduled"
        cursor.execute(
            """
            INSERT INTO class_sessions (
                course_id, session_date, start_time, end_time, status,
                capture_mode, present_count, late_count, total_students
            )
            VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?)
            """,
            (course["id"], today, start_time, end_time, status, mode, course["enrolled_count"]),
        )


def _seed_initial_courses(cursor: sqlite3.Cursor) -> None:
    """Seed initial courses and class schedule only on a brand-new database."""
    today = datetime.now().strftime("%Y-%m-%d")

    courses = [
        ("CS301", "Data Structures & Algorithms", "Dr. Rajesh Menon", "Computer Science", 5, "LH-204", "09:00 - 10:00", 62),
        ("AI302", "Machine Learning Foundations", "Prof. Kavita Rao", "Computer Science", 5, "Lab-3B", "10:15 - 11:15", 58),
        ("CS304", "Operating Systems", "Dr. Sanjay Gupta", "Computer Science", 5, "LH-108", "11:30 - 12:30", 60),
        ("CS307", "Database Management Systems", "Prof. Neha Joshi", "Computer Science", 5, "LH-202", "14:00 - 15:00", 56),
        ("SE305", "Software Engineering", "Dr. Arvind Kumar", "Computer Science", 5, "LH-301", "15:15 - 16:15", 54),
    ]
    cursor.executemany(
        """
        INSERT INTO courses (course_code, course_name, faculty_name, department, semester, room_number, schedule_time, enrolled_count)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        courses,
    )

    course_ids = [row[0] for row in cursor.execute("SELECT id FROM courses ORDER BY id").fetchall()]

    sessions = [
        (course_ids[0], today, "09:00", "10:00", "completed", "Webcam AI Ready", 0, 0, 62),
        (course_ids[1], today, "10:15", "11:15", "active", "Webcam AI Ready", 0, 0, 58),
        (course_ids[2], today, "11:30", "12:30", "scheduled", "Not Started", 0, 0, 60),
        (course_ids[3], today, "14:00", "15:00", "scheduled", "Not Started", 0, 0, 56),
        (course_ids[4], today, "15:15", "16:15", "scheduled", "Not Started", 0, 0, 54),
    ]
    cursor.executemany(
        """
        INSERT INTO class_sessions (
            course_id, session_date, start_time, end_time, status,
            capture_mode, present_count, late_count, total_students
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        sessions,
    )


def check_db_health(db_path: str) -> dict:
    """Verify SQLite connectivity and return basic table/row diagnostics."""
    conn = get_db_connection(db_path)
    try:
        sqlite_version = conn.execute("SELECT sqlite_version()").fetchone()[0]
        tables = [
            row[0]
            for row in conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
            ).fetchall()
        ]
        student_count = conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]
        course_count = conn.execute("SELECT COUNT(*) FROM courses").fetchone()[0]
        session_count = conn.execute("SELECT COUNT(*) FROM class_sessions").fetchone()[0]
        attendance_count = conn.execute("SELECT COUNT(*) FROM attendance_records").fetchone()[0]
        face_samples_count = conn.execute("SELECT COUNT(*) FROM student_face_samples").fetchone()[0]
        user_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
        return {
            "connected": True,
            "engine": "SQLite",
            "version": sqlite_version,
            "file": Path(db_path).name,
            "tables": tables,
            "counts": {
                "students": student_count,
                "courses": course_count,
                "sessions": session_count,
                "attendance_records": attendance_count,
                "face_samples": face_samples_count,
                "users": user_count,
            },
        }
    finally:
        conn.close()
