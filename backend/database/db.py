import sqlite3
from datetime import datetime, timezone
from pathlib import Path


def get_db_connection(db_path: str) -> sqlite3.Connection:
    """Open a SQLite connection with dictionary-like Row access and FK enforcement."""
    Path(db_path).parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(db_path)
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
                capture_mode TEXT NOT NULL DEFAULT 'Manual (AI Pending)',
                present_count INTEGER NOT NULL DEFAULT 0,
                late_count INTEGER NOT NULL DEFAULT 0,
                total_students INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (course_id) REFERENCES courses (id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS attendance_records (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id INTEGER NOT NULL,
                student_id INTEGER NOT NULL,
                status TEXT NOT NULL CHECK(status IN ('present', 'late', 'absent')),
                marked_at TEXT NOT NULL,
                method TEXT NOT NULL DEFAULT 'Setup Seed',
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

        # Ensure existing databases gain the new Student Management columns safely
        _migrate_students_table(cursor)

        # Mark existing seeded DBs so deleted students are never automatically re-inserted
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

        cursor.execute(
            "INSERT OR REPLACE INTO system_meta (key, value, updated_at) VALUES (?, ?, ?)",
            ("schema_version", "1.1.0", datetime.now(timezone.utc).isoformat()),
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
        (course_ids[0], today, "09:00", "10:00", "completed", "Manual Setup", 56, 3, 62),
        (course_ids[1], today, "10:15", "11:15", "active", "Awaiting Camera Setup", 51, 2, 58),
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
            },
        }
    finally:
        conn.close()
