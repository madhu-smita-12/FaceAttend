from database import get_db_connection


def get_dashboard_summary(db_path: str, search: str = "", status_filter: str = "all") -> dict:
    """Query SQLite and assemble overview metrics, schedule, and recent attendance logs."""
    conn = get_db_connection(db_path)
    try:
        total_students_enrolled = conn.execute(
            "SELECT COALESCE(SUM(enrolled_count), 0) FROM courses"
        ).fetchone()[0]
        registered_students_sample = conn.execute(
            "SELECT COUNT(*) FROM students"
        ).fetchone()[0]
        total_courses = conn.execute("SELECT COUNT(*) FROM courses").fetchone()[0]
        face_profiles_ready = conn.execute(
            "SELECT COUNT(*) FROM students WHERE face_registered = 1"
        ).fetchone()[0]

        sessions_rows = conn.execute(
            """
            SELECT
                cs.id,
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
            ORDER BY cs.start_time ASC
            """
        ).fetchall()

        today_sessions = [dict(row) for row in sessions_rows]
        active_sessions = [s for s in today_sessions if s["status"] == "active"]
        completed_or_active = [s for s in today_sessions if s["status"] in ("completed", "active")]

        total_present = sum(s["present_count"] for s in completed_or_active)
        total_late = sum(s["late_count"] for s in completed_or_active)
        total_expected = sum(s["total_students"] for s in completed_or_active)
        attendance_rate = (
            round(((total_present + total_late) / total_expected) * 100, 1)
            if total_expected > 0
            else 0.0
        )

        # Build filterable recent attendance logs query
        query = """
            SELECT
                ar.id,
                s.roll_number,
                s.full_name AS student_name,
                c.course_code,
                c.course_name,
                c.room_number,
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

        query += " ORDER BY ar.id DESC"
        activity_rows = conn.execute(query, params).fetchall()

        # Weekly trend preview series (sample baseline for initial setup dashboard)
        weekly_trend = [
            {"day": "Mon", "rate": 89.4, "present": 258, "total": 290},
            {"day": "Tue", "rate": 92.1, "present": 267, "total": 290},
            {"day": "Wed", "rate": 87.6, "present": 254, "total": 290},
            {"day": "Thu", "rate": 94.0, "present": 272, "total": 290},
            {"day": "Fri", "rate": 90.8, "present": 263, "total": 290},
            {"day": "Sat", "rate": attendance_rate, "present": total_present + total_late, "total": total_expected},
        ]

        return {
            "is_sample_data": True,
            "kpis": {
                "attendance_rate": attendance_rate,
                "present_today": total_present,
                "late_today": total_late,
                "expected_today": total_expected,
                "active_classes": len(active_sessions),
                "total_courses": total_courses,
                "total_enrolled_seats": total_students_enrolled,
                "sample_students_in_db": registered_students_sample,
                "face_profiles_ready": face_profiles_ready,
            },
            "today_sessions": today_sessions,
            "weekly_trend": weekly_trend,
            "recent_activity": [dict(row) for row in activity_rows],
            "active_session": active_sessions[0] if active_sessions else None,
        }
    finally:
        conn.close()
