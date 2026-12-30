import csv
import io
import sqlite3
from datetime import datetime, timedelta

from database import ensure_today_sessions, get_db_connection


class AttendanceValidationError(Exception):
    pass


class AttendanceNotFoundError(Exception):
    pass


class AttendanceDuplicateError(Exception):
    def __init__(self, message: str, existing_record: dict | None = None):
        super().__init__(message)
        self.message = message
        self.existing_record = existing_record or {}


def _recalculate_session_counts(cursor: sqlite3.Cursor, session_id: int) -> None:
    """Keep class_sessions.present_count and late_count strictly synced with attendance_records."""
    counts = cursor.execute(
        """
        SELECT
            SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) AS present_cnt,
            SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) AS late_cnt
        FROM attendance_records
        WHERE session_id = ?
        """,
        (session_id,),
    ).fetchone()
    present_cnt = int(counts["present_cnt"] or 0)
    late_cnt = int(counts["late_cnt"] or 0)
    cursor.execute(
        """
        UPDATE class_sessions
        SET present_count = ?, late_count = ?
        WHERE id = ?
        """,
        (present_cnt, late_cnt, session_id),
    )


def get_default_session_id(cursor: sqlite3.Cursor) -> int | None:
    """Return today's active session ID, or create/pick the first available session."""
    ensure_today_sessions(cursor)
    today = datetime.now().strftime("%Y-%m-%d")
    row = cursor.execute(
        """
        SELECT id FROM class_sessions
        WHERE session_date = ? AND status = 'active'
        ORDER BY id ASC LIMIT 1
        """,
        (today,),
    ).fetchone()
    if row:
        return int(row["id"])
    row = cursor.execute(
        "SELECT id FROM class_sessions WHERE session_date = ? ORDER BY start_time ASC LIMIT 1",
        (today,),
    ).fetchone()
    return int(row["id"]) if row else None


def get_dashboard_summary(db_path: str, search: str = "", status_filter: str = "all") -> dict:
    """Query SQLite and assemble live dashboard metrics, schedule, weekly trend, and logs."""
    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()
        ensure_today_sessions(cursor)
        conn.commit()

        today = datetime.now().strftime("%Y-%m-%d")
        total_students_registered = cursor.execute("SELECT COUNT(*) FROM students").fetchone()[0]
        total_courses = cursor.execute("SELECT COUNT(*) FROM courses").fetchone()[0]
        face_profiles_ready = cursor.execute(
            "SELECT COUNT(*) FROM students WHERE face_registered = 1"
        ).fetchone()[0]
        total_attendance_records = cursor.execute(
            "SELECT COUNT(*) FROM attendance_records"
        ).fetchone()[0]

        sessions_rows = cursor.execute(
            """
            SELECT
                cs.id,
                cs.course_id,
                c.course_code,
                c.course_name,
                c.faculty_name,
                c.room_number,
                cs.session_date,
                cs.start_time,
                cs.end_time,
                cs.status,
                cs.capture_mode,
                cs.present_count,
                cs.late_count,
                cs.total_students
            FROM class_sessions cs
            JOIN courses c ON cs.course_id = c.id
            WHERE cs.session_date = ?
            ORDER BY cs.start_time ASC
            """,
            (today,),
        ).fetchall()

        today_sessions = [dict(row) for row in sessions_rows]
        active_sessions = [s for s in today_sessions if s["status"] == "active"]

        # Real today counts from attendance_records
        today_counts = cursor.execute(
            """
            SELECT
                SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) AS present_cnt,
                SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) AS late_cnt,
                SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) AS absent_cnt,
                COUNT(DISTINCT student_id) AS unique_students
            FROM attendance_records
            WHERE attendance_date = ?
            """,
            (today,),
        ).fetchone()

        present_today = int(today_counts["present_cnt"] or 0)
        late_today = int(today_counts["late_cnt"] or 0)
        absent_today = int(today_counts["absent_cnt"] or 0)
        unique_present_today = int(today_counts["unique_students"] or 0)

        total_marked_today = present_today + late_today + absent_today
        if total_students_registered > 0:
            # Distinct students marked present/late today divided by registered students
            unique_ok_today = cursor.execute(
                """
                SELECT COUNT(DISTINCT student_id)
                FROM attendance_records
                WHERE attendance_date = ? AND status IN ('present', 'late')
                """,
                (today,),
            ).fetchone()[0]
            attendance_rate = round((unique_ok_today / total_students_registered) * 100, 1)
            expected_today = total_students_registered
        else:
            attendance_rate = 0.0
            expected_today = 0

        # Filterable recent attendance logs query
        query = """
            SELECT
                ar.id,
                ar.student_id,
                ar.session_id,
                s.roll_number,
                s.full_name AS student_name,
                c.course_code,
                c.course_name,
                c.room_number,
                ar.attendance_date,
                ar.marked_time,
                ar.status,
                ar.marked_at,
                ar.method,
                ar.confidence
            FROM attendance_records ar
            JOIN students s ON ar.student_id = s.id
            JOIN class_sessions cs ON ar.session_id = cs.id
            JOIN courses c ON cs.course_id = c.id
            WHERE 1 = 1
        """
        params = []

        if status_filter in ("present", "late", "absent"):
            query += " AND ar.status = ?"
            params.append(status_filter)

        if search:
            like = f"%{search}%"
            query += " AND (s.full_name LIKE ? OR s.roll_number LIKE ? OR c.course_code LIKE ? OR c.course_name LIKE ?)"
            params.extend([like, like, like, like])

        query += " ORDER BY ar.id DESC LIMIT 20"
        activity_rows = cursor.execute(query, params).fetchall()

        # Real 6-day attendance trend from SQLite
        weekly_trend = []
        base_date = datetime.now().date()
        for offset in range(5, -1, -1):
            d = base_date - timedelta(days=offset)
            d_str = d.strftime("%Y-%m-%d")
            day_label = d.strftime("%a")
            row = cursor.execute(
                """
                SELECT
                    COUNT(DISTINCT CASE WHEN status IN ('present', 'late') THEN student_id END) AS present_cnt,
                    COUNT(DISTINCT student_id) AS total_marked
                FROM attendance_records
                WHERE attendance_date = ?
                """,
                (d_str,),
            ).fetchone()
            p_cnt = int(row["present_cnt"] or 0)
            denom = total_students_registered if total_students_registered > 0 else int(row["total_marked"] or 0)
            rate = round((p_cnt / denom) * 100, 1) if denom > 0 and int(row["total_marked"] or 0) > 0 else 0.0
            weekly_trend.append(
                {
                    "day": day_label,
                    "date": d_str,
                    "is_today": offset == 0,
                    "rate": rate,
                    "present": p_cnt,
                    "total": denom,
                    "marked": int(row["total_marked"] or 0),
                }
            )

        return {
            "is_sample_data": total_attendance_records == 0,
            "today_date": today,
            "kpis": {
                "attendance_rate": attendance_rate,
                "present_today": present_today,
                "late_today": late_today,
                "absent_today": absent_today,
                "marked_today": total_marked_today,
                "unique_students_today": unique_present_today,
                "expected_today": expected_today,
                "active_classes": len(active_sessions),
                "total_courses": total_courses,
                "total_students": total_students_registered,
                "sample_students_in_db": total_students_registered,
                "total_enrolled_seats": total_students_registered,
                "face_profiles_ready": face_profiles_ready,
                "total_records": total_attendance_records,
            },
            "today_sessions": today_sessions,
            "weekly_trend": weekly_trend,
            "recent_activity": [dict(row) for row in activity_rows],
            "active_session": active_sessions[0] if active_sessions else (today_sessions[0] if today_sessions else None),
        }
    finally:
        conn.close()


def mark_attendance(
    db_path: str,
    student_id: int,
    session_id: int | None = None,
    status: str = "present",
    method: str = "Face Recognition",
    confidence: float | None = None,
    attendance_date: str | None = None,
) -> dict:
    """
    Record attendance for a student in a class session.
    Strictly prevents duplicate entries for the same (student, session, date).
    """
    normalized_status = str(status or "present").strip().lower()
    if normalized_status not in ("present", "late", "absent"):
        raise AttendanceValidationError("Status must be 'present', 'late', or 'absent'.")

    now = datetime.now()
    date_str = str(attendance_date or now.strftime("%Y-%m-%d")).strip()
    try:
        datetime.strptime(date_str, "%Y-%m-%d")
    except ValueError as exc:
        raise AttendanceValidationError("Date must be in YYYY-MM-DD format.") from exc

    time_str = now.strftime("%H:%M:%S")
    marked_at = f"{date_str} {time_str}"

    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()
        student = cursor.execute(
            "SELECT id, full_name, roll_number, department, semester, section FROM students WHERE id = ?",
            (student_id,),
        ).fetchone()
        if not student:
            raise AttendanceNotFoundError(f"Student with ID {student_id} not found.")

        resolved_session_id = session_id if session_id else get_default_session_id(cursor)
        if not resolved_session_id:
            raise AttendanceValidationError("No class session available. Create a course first.")

        session = cursor.execute(
            """
            SELECT cs.id, c.course_code, c.course_name, c.room_number
            FROM class_sessions cs
            JOIN courses c ON cs.course_id = c.id
            WHERE cs.id = ?
            """,
            (resolved_session_id,),
        ).fetchone()
        if not session:
            raise AttendanceNotFoundError(f"Class session {resolved_session_id} not found.")

        existing = cursor.execute(
            """
            SELECT id, status, attendance_date, marked_time, marked_at, method, confidence
            FROM attendance_records
            WHERE student_id = ? AND session_id = ? AND attendance_date = ?
            """,
            (student_id, resolved_session_id, date_str),
        ).fetchone()
        if existing:
            raise AttendanceDuplicateError(
                f"Attendance already marked for {student['full_name']} ({student['roll_number']}) "
                f"in {session['course_code']} on {date_str} at {existing['marked_time']}.",
                existing_record=dict(existing),
            )

        cursor.execute(
            """
            INSERT INTO attendance_records (
                session_id, student_id, attendance_date, marked_time,
                status, marked_at, method, confidence
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                resolved_session_id,
                student_id,
                date_str,
                time_str,
                normalized_status,
                marked_at,
                method,
                round(float(confidence), 1) if confidence is not None else None,
            ),
        )
        new_id = cursor.lastrowid
        _recalculate_session_counts(cursor, resolved_session_id)
        conn.commit()

        row = cursor.execute(
            """
            SELECT
                ar.id, ar.session_id, ar.student_id,
                s.roll_number, s.full_name AS student_name, s.department,
                c.course_code, c.course_name, c.room_number,
                ar.attendance_date, ar.marked_time, ar.marked_at,
                ar.status, ar.method, ar.confidence
            FROM attendance_records ar
            JOIN students s ON ar.student_id = s.id
            JOIN class_sessions cs ON ar.session_id = cs.id
            JOIN courses c ON cs.course_id = c.id
            WHERE ar.id = ?
            """,
            (new_id,),
        ).fetchone()
        return dict(row)
    except sqlite3.IntegrityError as exc:
        raise AttendanceDuplicateError(
            f"Attendance already marked for student {student['full_name']} on {date_str}."
        ) from exc
    finally:
        conn.close()


def list_attendance_records(
    db_path: str,
    search: str = "",
    status: str = "all",
    date: str = "",
    month: str = "",
    course_id: str = "",
    session_id: str = "",
    student_id: int | None = None,
) -> dict:
    """List filterable attendance records with separate date and time columns and summary counts."""
    conn = get_db_connection(db_path)
    try:
        query = """
            SELECT
                ar.id,
                ar.session_id,
                ar.student_id,
                s.full_name AS student_name,
                s.roll_number,
                s.department,
                s.semester,
                s.section,
                c.id AS course_id,
                c.course_code,
                c.course_name,
                c.room_number,
                ar.attendance_date,
                ar.marked_time,
                ar.marked_at,
                ar.status,
                ar.method,
                ar.confidence
            FROM attendance_records ar
            JOIN students s ON ar.student_id = s.id
            JOIN class_sessions cs ON ar.session_id = cs.id
            JOIN courses c ON cs.course_id = c.id
            WHERE 1 = 1
        """
        params = []

        if status and status.lower() in ("present", "late", "absent"):
            query += " AND ar.status = ?"
            params.append(status.lower())

        if date:
            query += " AND ar.attendance_date = ?"
            params.append(date.strip())

        if month:
            query += " AND ar.attendance_date LIKE ?"
            params.append(f"{month.strip()}%")

        if course_id and str(course_id).lower() != "all":
            try:
                query += " AND c.id = ?"
                params.append(int(course_id))
            except ValueError:
                pass

        if session_id and str(session_id).lower() != "all":
            try:
                query += " AND ar.session_id = ?"
                params.append(int(session_id))
            except ValueError:
                pass

        if student_id is not None:
            query += " AND ar.student_id = ?"
            params.append(int(student_id))

        if search:
            like = f"%{search.strip()}%"
            query += (
                " AND (s.full_name LIKE ? OR s.roll_number LIKE ? OR "
                "c.course_code LIKE ? OR c.course_name LIKE ? OR s.department LIKE ?)"
            )
            params.extend([like, like, like, like, like])

        query += " ORDER BY ar.attendance_date DESC, ar.marked_time DESC, ar.id DESC"
        rows = [dict(row) for row in conn.execute(query, params).fetchall()]

        present = sum(1 for r in rows if r["status"] == "present")
        late = sum(1 for r in rows if r["status"] == "late")
        absent = sum(1 for r in rows if r["status"] == "absent")
        total = len(rows)
        rate = round(((present + late) / total) * 100, 1) if total > 0 else 0.0

        return {
            "records": rows,
            "summary": {
                "total": total,
                "present": present,
                "late": late,
                "absent": absent,
                "attendance_rate": rate,
            },
        }
    finally:
        conn.close()


def update_attendance_record(db_path: str, record_id: int, status: str) -> dict:
    normalized_status = str(status or "").strip().lower()
    if normalized_status not in ("present", "late", "absent"):
        raise AttendanceValidationError("Status must be 'present', 'late', or 'absent'.")

    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()
        existing = cursor.execute(
            "SELECT id, session_id FROM attendance_records WHERE id = ?", (record_id,)
        ).fetchone()
        if not existing:
            raise AttendanceNotFoundError(f"Attendance record {record_id} not found.")

        cursor.execute(
            "UPDATE attendance_records SET status = ? WHERE id = ?",
            (normalized_status, record_id),
        )
        _recalculate_session_counts(cursor, int(existing["session_id"]))
        conn.commit()

        row = cursor.execute(
            """
            SELECT
                ar.id, ar.session_id, ar.student_id,
                s.roll_number, s.full_name AS student_name,
                c.course_code, c.course_name, c.room_number,
                ar.attendance_date, ar.marked_time, ar.marked_at,
                ar.status, ar.method, ar.confidence
            FROM attendance_records ar
            JOIN students s ON ar.student_id = s.id
            JOIN class_sessions cs ON ar.session_id = cs.id
            JOIN courses c ON cs.course_id = c.id
            WHERE ar.id = ?
            """,
            (record_id,),
        ).fetchone()
        return dict(row)
    finally:
        conn.close()


def delete_attendance_record(db_path: str, record_id: int) -> dict:
    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()
        existing = cursor.execute(
            "SELECT id, session_id FROM attendance_records WHERE id = ?", (record_id,)
        ).fetchone()
        if not existing:
            raise AttendanceNotFoundError(f"Attendance record {record_id} not found.")

        cursor.execute("DELETE FROM attendance_records WHERE id = ?", (record_id,))
        _recalculate_session_counts(cursor, int(existing["session_id"]))
        conn.commit()
        return {"id": record_id, "deleted": True}
    finally:
        conn.close()


def get_daily_attendance_report(db_path: str, target_date: str = "", session_id: str = "") -> dict:
    """Return every student's attendance status for a given date (and optional session)."""
    date_str = target_date.strip() if target_date else datetime.now().strftime("%Y-%m-%d")
    conn = get_db_connection(db_path)
    try:
        students = conn.execute(
            "SELECT id, full_name, roll_number, department, semester, section, face_registered FROM students ORDER BY roll_number ASC"
        ).fetchall()

        params = [date_str]
        rec_sql = """
            SELECT
                ar.id, ar.student_id, ar.session_id, ar.status,
                ar.attendance_date, ar.marked_time, ar.method, ar.confidence,
                c.course_code, c.course_name, c.room_number
            FROM attendance_records ar
            JOIN class_sessions cs ON ar.session_id = cs.id
            JOIN courses c ON cs.course_id = c.id
            WHERE ar.attendance_date = ?
        """
        if session_id and str(session_id).lower() != "all":
            try:
                rec_sql += " AND ar.session_id = ?"
                params.append(int(session_id))
            except ValueError:
                pass
        rec_sql += " ORDER BY ar.id DESC"
        records = conn.execute(rec_sql, params).fetchall()

        by_student = {}
        for rec in records:
            sid = int(rec["student_id"])
            if sid not in by_student:
                by_student[sid] = dict(rec)

        roster = []
        present_cnt = 0
        late_cnt = 0
        absent_cnt = 0

        for s in students:
            sid = int(s["id"])
            rec = by_student.get(sid)
            status = rec["status"] if rec else "absent"
            if status == "present":
                present_cnt += 1
            elif status == "late":
                late_cnt += 1
            else:
                absent_cnt += 1

            roster.append(
                {
                    "student_id": sid,
                    "full_name": s["full_name"],
                    "roll_number": s["roll_number"],
                    "department": s["department"],
                    "semester": s["semester"],
                    "section": s["section"],
                    "face_registered": bool(s["face_registered"]),
                    "status": status,
                    "marked": rec is not None,
                    "record_id": rec["id"] if rec else None,
                    "marked_time": rec["marked_time"] if rec else None,
                    "course_code": rec["course_code"] if rec else None,
                    "method": rec["method"] if rec else None,
                    "confidence": rec["confidence"] if rec else None,
                }
            )

        total = len(roster)
        rate = round(((present_cnt + late_cnt) / total) * 100, 1) if total > 0 else 0.0
        return {
            "date": date_str,
            "summary": {
                "total_students": total,
                "present": present_cnt,
                "late": late_cnt,
                "absent": absent_cnt,
                "attendance_rate": rate,
            },
            "roster": roster,
        }
    finally:
        conn.close()


def get_monthly_attendance_report(db_path: str, month: str = "", course_id: str = "") -> dict:
    """Return monthly per-student attendance breakdown and daily attendance totals."""
    month_str = month.strip() if month else datetime.now().strftime("%Y-%m")
    conn = get_db_connection(db_path)
    try:
        students = conn.execute(
            "SELECT id, full_name, roll_number, department, semester, section FROM students ORDER BY roll_number ASC"
        ).fetchall()

        params = [f"{month_str}%"]
        rec_sql = """
            SELECT
                ar.student_id, ar.attendance_date, ar.status, c.id AS course_id
            FROM attendance_records ar
            JOIN class_sessions cs ON ar.session_id = cs.id
            JOIN courses c ON cs.course_id = c.id
            WHERE ar.attendance_date LIKE ?
        """
        if course_id and str(course_id).lower() != "all":
            try:
                rec_sql += " AND c.id = ?"
                params.append(int(course_id))
            except ValueError:
                pass

        rows = conn.execute(rec_sql, params).fetchall()

        active_dates = sorted({row["attendance_date"] for row in rows if row["attendance_date"]})
        student_stats = {}
        daily_map = {}

        for row in rows:
            sid = int(row["student_id"])
            st = row["status"]
            d = row["attendance_date"]
            if sid not in student_stats:
                student_stats[sid] = {"present": 0, "late": 0, "absent": 0, "total": 0}
            student_stats[sid][st] += 1
            student_stats[sid]["total"] += 1

            if d not in daily_map:
                daily_map[d] = {"date": d, "present": 0, "late": 0, "absent": 0, "total": 0}
            daily_map[d][st] += 1
            daily_map[d]["total"] += 1

        report_rows = []
        total_students = len(students)
        for s in students:
            sid = int(s["id"])
            stats = student_stats.get(sid, {"present": 0, "late": 0, "absent": 0, "total": 0})
            attended = stats["present"] + stats["late"]
            denom = max(stats["total"], len(active_dates)) if active_dates else 0
            pct = round((attended / denom) * 100, 1) if denom > 0 else 0.0
            report_rows.append(
                {
                    "student_id": sid,
                    "full_name": s["full_name"],
                    "roll_number": s["roll_number"],
                    "department": s["department"],
                    "semester": s["semester"],
                    "section": s["section"],
                    "present": stats["present"],
                    "late": stats["late"],
                    "absent": max(0, denom - attended) if stats["absent"] == 0 else stats["absent"],
                    "total_sessions": denom,
                    "attendance_percentage": pct,
                    "low_attendance": denom > 0 and pct < 75.0,
                }
            )

        daily_breakdown = [daily_map[d] for d in active_dates]
        avg_pct = (
            round(sum(r["attendance_percentage"] for r in report_rows) / total_students, 1)
            if total_students > 0 and active_dates
            else 0.0
        )
        low_count = sum(1 for r in report_rows if r["low_attendance"])

        return {
            "month": month_str,
            "summary": {
                "total_students": total_students,
                "active_days": len(active_dates),
                "average_attendance": avg_pct,
                "total_records": len(rows),
                "low_attendance_count": low_count,
            },
            "students": report_rows,
            "daily_breakdown": daily_breakdown,
        }
    finally:
        conn.close()


def get_student_attendance_history(db_path: str, student_id: int, month: str = "") -> dict:
    """Return full attendance history and summary statistics for one student."""
    conn = get_db_connection(db_path)
    try:
        student = conn.execute(
            """
            SELECT id, full_name, roll_number, email, department, semester, section, face_registered, created_at
            FROM students WHERE id = ?
            """,
            (student_id,),
        ).fetchone()
        if not student:
            raise AttendanceNotFoundError(f"Student with ID {student_id} not found.")

        params = [student_id]
        sql = """
            SELECT
                ar.id, ar.session_id, c.course_code, c.course_name, c.room_number,
                ar.attendance_date, ar.marked_time, ar.marked_at,
                ar.status, ar.method, ar.confidence
            FROM attendance_records ar
            JOIN class_sessions cs ON ar.session_id = cs.id
            JOIN courses c ON cs.course_id = c.id
            WHERE ar.student_id = ?
        """
        if month:
            sql += " AND ar.attendance_date LIKE ?"
            params.append(f"{month.strip()}%")
        sql += " ORDER BY ar.attendance_date DESC, ar.marked_time DESC, ar.id DESC"

        rows = [dict(r) for r in conn.execute(sql, params).fetchall()]
        present = sum(1 for r in rows if r["status"] == "present")
        late = sum(1 for r in rows if r["status"] == "late")
        absent = sum(1 for r in rows if r["status"] == "absent")
        total = len(rows)
        pct = round(((present + late) / total) * 100, 1) if total > 0 else 0.0

        return {
            "student": dict(student),
            "summary": {
                "total": total,
                "present": present,
                "late": late,
                "absent": absent,
                "attendance_percentage": pct,
            },
            "history": rows,
        }
    finally:
        conn.close()


def list_courses_and_sessions(db_path: str) -> dict:
    """List all courses and today's class sessions."""
    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()
        ensure_today_sessions(cursor)
        conn.commit()
        today = datetime.now().strftime("%Y-%m-%d")

        courses = [
            dict(r)
            for r in cursor.execute(
                "SELECT * FROM courses ORDER BY course_code ASC"
            ).fetchall()
        ]
        sessions = [
            dict(r)
            for r in cursor.execute(
                """
                SELECT
                    cs.id, cs.course_id, c.course_code, c.course_name,
                    c.faculty_name, c.room_number, c.department, c.semester,
                    cs.session_date, cs.start_time, cs.end_time,
                    cs.status, cs.capture_mode, cs.present_count, cs.late_count, cs.total_students
                FROM class_sessions cs
                JOIN courses c ON cs.course_id = c.id
                WHERE cs.session_date = ?
                ORDER BY cs.start_time ASC
                """,
                (today,),
            ).fetchall()
        ]
        return {"courses": courses, "today_sessions": sessions, "today_date": today}
    finally:
        conn.close()


def create_course(db_path: str, payload: dict) -> dict:
    """Add a new course and create a matching session for today."""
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
        raise AttendanceValidationError("Course code, name, faculty, and room number are required.")

    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()
        exists = cursor.execute(
            "SELECT id FROM courses WHERE UPPER(course_code) = UPPER(?)", (course_code,)
        ).fetchone()
        if exists:
            raise AttendanceDuplicateError(f"Course code '{course_code}' already exists.")

        student_cnt = cursor.execute("SELECT COUNT(*) FROM students").fetchone()[0]
        cursor.execute(
            """
            INSERT INTO courses (course_code, course_name, faculty_name, department, semester, room_number, schedule_time, enrolled_count)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (course_code, course_name, faculty_name, department, semester, room_number, schedule_time, student_cnt),
        )
        course_id = cursor.lastrowid
        today = datetime.now().strftime("%Y-%m-%d")
        parts = [p.strip() for p in schedule_time.split("-")]
        start_time = parts[0] if parts and parts[0] else "09:00"
        end_time = parts[1] if len(parts) > 1 and parts[1] else "10:00"
        cursor.execute(
            """
            INSERT INTO class_sessions (
                course_id, session_date, start_time, end_time, status,
                capture_mode, present_count, late_count, total_students
            )
            VALUES (?, ?, ?, ?, 'scheduled', 'Webcam AI Ready', 0, 0, ?)
            """,
            (course_id, today, start_time, end_time, student_cnt),
        )
        conn.commit()
        row = cursor.execute("SELECT * FROM courses WHERE id = ?", (course_id,)).fetchone()
        return dict(row)
    finally:
        conn.close()


def update_session_status(db_path: str, session_id: int, status: str) -> dict:
    if status not in ("scheduled", "active", "completed"):
        raise AttendanceValidationError("Status must be 'scheduled', 'active', or 'completed'.")
    conn = get_db_connection(db_path)
    try:
        cursor = conn.cursor()
        row = cursor.execute("SELECT id FROM class_sessions WHERE id = ?", (session_id,)).fetchone()
        if not row:
            raise AttendanceNotFoundError(f"Session {session_id} not found.")
        cursor.execute("UPDATE class_sessions SET status = ? WHERE id = ?", (status, session_id))
        conn.commit()
        updated = cursor.execute(
            """
            SELECT cs.*, c.course_code, c.course_name, c.faculty_name, c.room_number
            FROM class_sessions cs
            JOIN courses c ON cs.course_id = c.id
            WHERE cs.id = ?
            """,
            (session_id,),
        ).fetchone()
        return dict(updated)
    finally:
        conn.close()


def export_attendance_csv(records: list[dict]) -> str:
    """Serialize attendance records into CSV format."""
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(
        [
            "ID",
            "Date",
            "Time",
            "Roll Number",
            "Student Name",
            "Department",
            "Semester",
            "Section",
            "Course Code",
            "Course Name",
            "Room",
            "Status",
            "Method",
            "Confidence (%)",
        ]
    )
    for r in records:
        writer.writerow(
            [
                r.get("id", ""),
                r.get("attendance_date", ""),
                r.get("marked_time", ""),
                r.get("roll_number", ""),
                r.get("student_name", ""),
                r.get("department", ""),
                r.get("semester", ""),
                r.get("section", ""),
                r.get("course_code", ""),
                r.get("course_name", ""),
                r.get("room_number", ""),
                r.get("status", ""),
                r.get("method", ""),
                r.get("confidence", ""),
            ]
        )
    return output.getvalue()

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
