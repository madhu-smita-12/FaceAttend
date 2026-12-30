# FaceAttend — Face Recognition Based Attendance Management System


FaceAttend is a full-stack college classroom attendance management system built with **React + Vite + Tailwind CSS v4** on the frontend, **Python Flask + SQLite** on the backend, and **OpenCV (Haar Cascade + LBPH)** for real-time face detection and recognition.

The system automates classroom attendance by detecting and recognizing registered students through a webcam, reducing manual attendance work and maintaining organized attendance records.

---

## Features

- **User Registration, Login & Logout** — Secure password hashing using Werkzeug and SQLite-backed revocable Bearer tokens (`auth_tokens`). Logging out immediately invalidates the token on the server.
- **Admin Dashboard** — Live SQLite KPIs (attendance rate, present today, active classes, registered students), dynamic 6-day attendance trend chart, active session card, today's schedule, real-time Flask/SQLite/OpenCV health status, and filterable recent attendance records.
- **Student Registration & Management** — Full CRUD (Create, Read, Update, Delete) with validation, duplicate roll number/email checks, search, and department/semester/section filters.
- **Student Face Capture & Registration** — Capture multiple face samples directly from the browser webcam (`getUserMedia`) or upload photos as a fallback. OpenCV detects faces, crops and normalizes them to `200×200` grayscale with histogram equalization, stores them under `backend/storage/faces/`, and retrains the LBPH model automatically.
- **Live Webcam Face Recognition** — Real-time webcam scanning with overlaid bounding boxes and confidence scores, photo-upload scan fallback, Auto-mark toggle, and a quick manual marking panel.
- **Automatic Attendance Marking & Duplicate-Day Prevention** — Logs recognized students automatically with separate date and time values. A SQLite `UNIQUE` index on `(student_id, session_id, attendance_date)` prevents duplicate attendance for the same student in the same session on the same day (`409 Conflict`).
- **Attendance Records, Daily & Monthly Views** — Search and filter records by name, roll number, course, status, exact date, or month; browse the Daily Roster View with one-click marking; view Monthly Reports with a daily bar chart and below-75% low-attendance alerts; edit statuses inline; and export CSV reports.
- **Individual Student Attendance History** — View per-student totals, attendance percentage, month filter, and chronological date/time records from Students, Attendance Logs, or Reports.
- **Courses & Schedule Management** — View and create courses and update session statuses (`scheduled`, `active`, `completed`).

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, Lucide Icons |
| **Backend** | Python 3.12, Flask 3.1, Flask-CORS, python-dotenv |
| **Computer Vision** | OpenCV (`opencv-contrib-python-headless`), Haar Cascade, LBPH Face Recognizer, NumPy, Pillow |
| **Database** | SQLite3 (foreign keys enabled, automatic schema initialization and safe migrations) |

---

## Project Structure

```text
FaceAttend/
├── backend/
│   ├── app.py                        # Flask app factory, CORS, blueprints & error handlers
│   ├── config.py                     # Environment, DB, storage & recognition settings
│   ├── requirements.txt              # Python dependencies
│   ├── .env.example
│   ├── database/
│   │   ├── __init__.py
│   │   └── db.py                     # SQLite schema, migrations, initial seed & health check
│   ├── routes/
│   │   ├── health.py                 # GET /api/health
│   │   ├── auth.py                   # /api/auth/register, login, me, logout
│   │   ├── dashboard.py              # GET /api/dashboard/summary
│   │   ├── students.py               # CRUD + student attendance history
│   │   ├── attendance.py             # Attendance logs, mark, daily, monthly, CSV, courses
│   │   └── vision.py                 # Face registration, samples, retrain, recognize
│   ├── services/
│   │   ├── auth_service.py           # Password hashing & revocable Bearer token auth
│   │   ├── student_service.py        # Student validation, CRUD & duplicate checks
│   │   └── attendance_service.py     # Dashboard metrics, duplicate guard, reports & CSV
│   └── vision/
│       ├── face_detector.py          # OpenCV Haar Cascade detection & ROI preprocessing
│       └── face_recognizer.py        # Thread-safe LBPH training, prediction & status
└── frontend/
    ├── package.json
    ├── vite.config.js                # Vite + Tailwind v4 + /api proxy to port 5000
    └── src/
        ├── App.jsx                   # Auth gate, navigation & layout shell
        ├── services/api.js           # Fetch client with Bearer token handling
        ├── pages/
        │   ├── AuthPage.jsx          # Login & Register UI
        │   ├── DashboardPage.jsx     # Admin dashboard
        │   ├── LiveSessionPage.jsx   # Webcam recognition & auto-marking
        │   ├── StudentsPage.jsx      # Student management
        │   ├── CoursesPage.jsx       # Courses & today's sessions
        │   ├── AttendancePage.jsx    # Attendance logs & daily roster
        │   ├── ReportsPage.jsx       # Monthly analytics & CSV export
        │   └── SettingsPage.jsx      # Diagnostics, model retrain & viva guide
        └── components/
            ├── common/               # AlertBanner, StatCard, StatusBadge
            ├── dashboard/            # TrendChart, LiveSessionPanel, Schedule, Table, Health
            ├── layout/               # Sidebar, TopHeader
            └── students/             # StudentFormModal, DeleteConfirmModal, FaceCaptureModal, StudentHistoryModal
```

---

## Setup & Running Locally

### Prerequisites

Make sure the following are installed:

- Python 3.12 or compatible version
- Node.js and npm
- Git
- A webcam (optional, because photo upload is also supported)

### 1. Clone the Repository

```bash
git clone https://github.com/madhu-smita-12/FaceAttend.git
cd FaceAttend
```

### 2. Start the Flask Backend

Open a terminal and navigate to the backend folder:

```bash
cd backend
```

**Create a virtual environment:**

```bash
python -m venv venv
```

**Activate the virtual environment:**

Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

Linux / macOS:

```bash
source venv/bin/activate
```

**Install dependencies:**

```bash
pip install -r requirements.txt
```

**Run the Flask server:**

```bash
python app.py
```

The backend runs at:

`http://127.0.0.1:5000`

Health check:

`GET /api/health`

The SQLite database, default admin account, and initial sample courses are initialized automatically when the application starts for the first time.

### 3. Start the React + Vite Frontend

Open a second terminal and navigate to the frontend folder:

```bash
cd frontend
```

**Install dependencies:**

```bash
npm install
```

**Start the development server:**

```bash
npm run dev
```

The frontend runs at:

`http://localhost:5173`

The frontend automatically proxies `/api/*` requests to the Flask backend at `http://127.0.0.1:5000`.

---

## Demo Login Credentials

Use the following credentials to access the application locally:

- **Email:** `admin@faceattend.edu`
- **Password:** `Admin@123`

You can also create new Faculty or Administrator accounts from the Register tab on the login page.

**Security Note:** These credentials are provided for local demonstration purposes only. Change the default password before using the application in any production environment.

---

## Key API Endpoints

| Group | Endpoints |
|---|---|
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` |
| **Dashboard** | `GET /api/dashboard/summary` |
| **Students** | `GET/POST /api/students`, `GET/PUT/DELETE /api/students/<id>`, `GET /api/students/<id>/attendance` |
| **Vision** | `GET /api/vision/status`, `POST /api/vision/register-face/<id>`, `GET/DELETE /api/vision/faces/<id>`, `POST /api/vision/recognize`, `POST /api/vision/retrain` |
| **Attendance** | `GET /api/attendance`, `POST /api/attendance/mark`, `PUT/DELETE /api/attendance/<id>`, `GET /api/attendance/daily`, `GET /api/attendance/monthly`, `GET /api/attendance/export` |
| **Courses** | `GET/POST /api/courses`, `PUT /api/sessions/<id>/status` |

**Authentication:** All endpoints except `/api/health`, `/api/auth/register`, and `/api/auth/login` require an authorization header:

```http
Authorization: Bearer <token>
```

---

## Webcam & Privacy Notes

- Browser webcam access (`navigator.mediaDevices.getUserMedia`) works on `http://localhost:5173` or `https://` after granting camera permission.
- If no webcam is available, both Face Registration and Live Classroom include an Upload Photo fallback.
- Face samples and trained recognition models are stored locally.
- Runtime files containing databases and biometric face samples are excluded through `.gitignore`:
  - `backend/database/*.db`
  - `backend/storage/` (saved face crops and trained `lbph_model.yml`)
- Biometric face data should not be uploaded to public repositories.
- Access to face registration and recognition should be restricted to authorized users.

**Note:** This project is developed for academic demonstration and is not intended to serve as a production-grade biometric security system.

---

## How Face Recognition Works

The system uses OpenCV Haar Cascade for face detection and LBPH for face recognition.

1. **Detection** — Webcam frames or uploaded photos are decoded in Flask and scanned with OpenCV's Haar Cascade (`haarcascade_frontalface_default.xml`).
2. **Preprocessing** — Each detected face is cropped, resized to `200×200` grayscale, and histogram-equalized to reduce lighting sensitivity.
3. **Training & Matching** — OpenCV's LBPH (Local Binary Patterns Histograms) recognizer trains on enrolled face samples and matches live frames against the saved model (`lbph_model.yml`).
4. **Attendance Marking** — Recognized students can be automatically marked present during an active session.
5. **Duplicate Prevention** — SQLite's `UNIQUE` index on `(student_id, session_id, attendance_date)` blocks duplicate entries for the same student in the same session on the same day.

### Limitations

- Haar Cascade detection can be affected by face angles, lighting conditions, and image quality.
- LBPH recognition performance depends on the quality and number of registered face samples.
- The system is designed for academic demonstration and does not provide advanced liveness detection or production-grade biometric security.

---

## Future Improvements

- Integration of more advanced deep-learning-based face recognition.
- Improved recognition under different lighting and facial angles.
- Enhanced role-based access control.
- Additional attendance analytics and reporting features.
- Improved biometric privacy and security mechanisms.

---

## License

No open-source license has been specified for this project. It is developed for academic and educational demonstration purposes.

---
