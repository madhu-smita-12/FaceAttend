import { ArrowLeft, CheckCircle2, Layers } from 'lucide-react'
import StatusBadge from '../components/common/StatusBadge'

const PAGE_DETAILS = {
  'live-session': {
    title: 'Live Classroom Attendance',
    badge: 'Phase 2 · Pending CV Setup',
    description:
      'Real-time camera capture using OpenCV and a pretrained face recognition model will live here.',
    items: [
      'OpenCV webcam / RTSP lecture-hall stream ingestion',
      'Face detection and alignment on live classroom frames',
      'Pretrained embedding matching against enrolled student profiles',
      'Automatic attendance logging into SQLite class_sessions',
    ],
  },
  students: {
    title: 'Student Directory',
    badge: 'Initial Schema Ready',
    description:
      'Manage enrolled students, department details, and future face-embedding registration.',
    items: [
      'SQLite students table already created with roll_number and face_registered flags',
      'Full CRUD API endpoints ready to be added in backend/routes/',
      'Multi-angle face capture wizard planned for Phase 2',
    ],
  },
  courses: {
    title: 'Courses & Schedule',
    badge: 'Initial Schema Ready',
    description:
      'Configure semester courses, assigned faculty, lecture halls, and recurring class timetables.',
    items: [
      'SQLite courses and class_sessions tables seeded with 5 CS Semester 5 courses',
      'Room-to-camera mapping support planned alongside OpenCV integration',
      'Attendance threshold rules per course',
    ],
  },
  attendance: {
    title: 'Attendance Logs',
    badge: 'API Connected',
    description:
      'Browse historical classroom attendance records, apply manual overrides, and verify timestamps.',
    items: [
      'Preview sample records right now from the Dashboard table',
      'CSV and Excel export endpoints planned for the reporting module',
      'Audit trail distinguishing automated AI matches from manual edits',
    ],
  },
  reports: {
    title: 'Reports & Analytics',
    badge: 'Planned',
    description:
      'Department-wide attendance summaries, defaulters lists, and semester compliance exports.',
    items: [
      'Low-attendance (< 75%) alert filters per semester and subject',
      'Monthly trends exported as PDF/CSV for faculty review',
      'Per-student attendance percentage breakdown',
    ],
  },
  settings: {
    title: 'System Architecture & Settings',
    badge: 'Initial Setup',
    description:
      'Overview of the FaceAttend project stack configured in this initial setup.',
    items: [
      'Frontend: React 19 + Vite + Tailwind CSS v4 (CSS-first @theme config)',
      'Backend: Python Flask 3.1 application factory with Blueprints & CORS',
      'Database: SQLite with foreign key constraints and automatic schema initialization',
      'Future AI Layer: backend/vision/ package scaffolded for OpenCV + face recognition',
    ],
  },
}

export default function PlaceholderPage({ pageId, onBackToDashboard }) {
  const details = PAGE_DETAILS[pageId] || PAGE_DETAILS.settings

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <button
        id="back-to-dashboard-btn"
        type="button"
        onClick={onBackToDashboard}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-slate-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Dashboard
      </button>

      <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <Layers className="h-5 w-5" />
          </div>
          <StatusBadge variant="pending" label={details.badge} />
        </div>

        <h2 className="mt-5 font-display text-xl font-bold text-slate-900">
          {details.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {details.description}
        </p>

        <div className="mt-6 rounded-xl bg-slate-50 p-5">
          <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Planned Capabilities
          </p>
          <ul className="mt-3 space-y-2.5">
            {details.items.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  )
}
