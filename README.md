# FaceAttend — AI-Based College Classroom Attendance Management System

Initial full-stack project setup for **FaceAttend**, built with **React + Vite + Tailwind CSS v4** on the frontend and **Python Flask + SQLite** on the backend.

> **Current Phase:** Initial project setup only. Computer vision (OpenCV) and pretrained face recognition are scaffolded as future modules and **not implemented yet**.

## Folder Structure

```text
faceattend/
├── backend/
│   ├── app.py                     # Flask app factory & server entry point
│   ├── config.py                  # Environment & database configuration
│   ├── requirements.txt           # Backend Python packages (+ commented CV deps)
│   ├── .env.example
│   ├── database/
│   │   ├── __init__.py
│   │   └── db.py                  # SQLite connection, schema creation & sample seed
│   ├── routes/
│   │   ├── __init__.py
│   │   ├── health.py              # GET /api/health
│   │   ├── dashboard.py           # GET /api/dashboard/summary
│   │   └── students.py            # GET/POST/PUT/DELETE /api/students
│   ├── services/
│   │   ├── __init__.py
│   │   ├── attendance_service.py  # SQLite dashboard aggregation queries
│   │   └── student_service.py     # Student CRUD, validation & duplicate checks
│   └── vision/
│       └── __init__.py            # Placeholder for future OpenCV + face recognition
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js             # Vite + @tailwindcss/vite + /api proxy
    ├── .env.example
    └── src/
        ├── main.jsx
        ├── index.css              # Tailwind CSS v4 @theme design tokens
        ├── App.jsx                # Root app shell & live API wiring
        ├── services/api.js        # Fetch client for Flask endpoints
        ├── components/
        │   ├── common/            # StatCard, StatusBadge
        │   ├── layout/            # Sidebar, TopHeader
        │   └── dashboard/         # TrendChart, LiveSessionPanel, Schedule, Table, HealthCard
        └── pages/
            ├── DashboardPage.jsx
            └── PlaceholderPage.jsx
```

## Running Locally

### 1. Start the Flask Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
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
