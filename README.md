# FaceAttend — AI-Based College Classroom Attendance Management System

Full-stack **Face Recognition Based Attendance Management System** built with **React 19 + Vite + Tailwind CSS v4** on the frontend, **Python Flask + SQLite** on the backend, and **OpenCV (Haar Cascade + LBPH)** for face detection and recognition.

## Implemented Features

- **User Registration, Login & Logout:** Salted PBKDF2 password hashing (`werkzeug.security`) and SQLite-backed revocable Bearer tokens (`auth_tokens`). Logout immediately invalidates the token server-side.
- **Admin Dashboard:** Live SQLite KPIs (attendance rate, present today, active classes, registered students), dynamic 6-day attendance trend chart, active classroom session card, today's schedule, real-time Flask/SQLite/OpenCV health diagnostics, and filterable recent attendance records.
- **Student Registration & Management:** Full Create, Read, Update, Delete with validation, duplicate roll number/email protection, search, and department/semester/section filters.
- **Student Face Capture & Registration:** Browser webcam capture (`getUserMedia`) + multi-photo upload fallback. OpenCV Haar Cascade detects faces, crops and normalizes them to 200×200 grayscale with histogram equalization, stores samples in `backend/storage/faces/`, and retrains the LBPH model automatically.
- **Live Webcam Face Recognition:** Real-time browser webcam scanning with overlaid bounding boxes, confidence scores, photo upload fallback, and quick manual override marking.
- **Automatic Attendance Marking & Duplicate-Day Prevention:** Automatically records recognized students with exact date and time. Enforces a SQLite `UNIQUE` index on `(student_id, session_id, attendance_date)` so the same student cannot be marked twice in the same session on the same day (`409 Conflict`).
- **Attendance Records, Daily & Monthly Views:** Search/filter by student, roll number, course, status, exact date, or month; dedicated **Daily Roster View**; **Monthly Reports** with daily bar chart and `< 75%` low-attendance alerts; inline status edits; and **CSV Export**.
- **Individual Student Attendance History:** Modal accessible from Students, Attendance Logs, and Reports showing per-student statistics, month filter, and chronological date/time records.
- **Courses & Schedule Management:** View/create courses and update today's session statuses (`scheduled`, `active`, `completed`).

## Demo Credentials

- **Email:** `admin@faceattend.edu`
- **Password:** `Admin@123`

(You can also click **Register** on the login page to create additional faculty or admin accounts.)

## Running Locally

### 1. Start the Flask Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate   # On Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

Backend runs at `http://127.0.0.1:5000` (health check: `GET /api/health`).

### 2. Start the React + Vite Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` and proxies `/api/*` requests to `http://127.0.0.1:5000`.

## Webcam & Hardware Notes

- Browser webcam access (`navigator.mediaDevices.getUserMedia`) requires `http://localhost` (or `https://`) and user camera permission.
- If no webcam is available on a device, both **Face Registration** and **Live Classroom** include an **Upload Photo** fallback so you can demonstrate and test every feature smoothly.
