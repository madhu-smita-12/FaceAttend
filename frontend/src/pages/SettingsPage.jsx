import { useState } from 'react'
import { CheckCircle2, Database, Loader2, RefreshCw, ScanFace, Server, ShieldCheck } from 'lucide-react'
import AlertBanner from '../components/common/AlertBanner'
import StatusBadge from '../components/common/StatusBadge'
import { retrainVisionModel } from '../services/api'

export default function SettingsPage({ health, onRefresh }) {
  const [retraining, setRetraining] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const handleRetrain = async () => {
    setRetraining(true)
    setFeedback(null)
    try {
      const res = await retrainVisionModel()
      setFeedback({
        type: 'success',
        message: res.trained
          ? `Model retrained with ${res.samples_used} sample(s) across ${res.students_trained} student(s).`
          : res.message || 'No face samples found yet.',
      })
      onRefresh?.()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Model retraining failed.' })
    } finally {
      setRetraining(false)
    }
  }

  const vision = health?.vision_module
  const db = health?.database

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {feedback && (
        <AlertBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* System Diagnostics */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              System Architecture &amp; Diagnostics
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Live status of Flask API, SQLite database, and OpenCV face recognition model
            </p>
          </div>
          <button
            type="button"
            onClick={handleRetrain}
            disabled={retraining}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {retraining ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Retrain Face Model
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between">
              <Server className="h-4 w-4 text-slate-600" />
              <StatusBadge variant={health?.status === 'ok' ? 'online' : 'offline'} label={health?.status || 'offline'} showDot />
            </div>
            <p className="mt-3 text-xs font-semibold text-slate-800">Backend API</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Flask {health ? `v${health.version}` : '—'} · 31 REST routes
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between">
              <Database className="h-4 w-4 text-slate-600" />
              <StatusBadge variant={db?.connected ? 'online' : 'offline'} label={db?.connected ? 'Connected' : 'Error'} showDot />
            </div>
            <p className="mt-3 text-xs font-semibold text-slate-800">SQLite Database</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {db?.connected
                ? `${db.counts?.students ?? 0} students · ${db.counts?.attendance_records ?? 0} records`
                : 'Not connected'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between">
              <ScanFace className="h-4 w-4 text-slate-600" />
              <StatusBadge
                variant={vision?.model_trained ? 'online' : 'pending'}
                label={vision?.model_trained ? 'Model Trained' : 'Awaiting Samples'}
                showDot
              />
            </div>
            <p className="mt-3 text-xs font-semibold text-slate-800">OpenCV Vision Engine</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {vision?.opencv_version ? `OpenCV ${vision.opencv_version} · ` : ''}
              {vision?.total_samples ?? 0} sample(s) enrolled
            </p>
          </div>
        </div>
      </section>

      {/* Viva / Demo Explanation Guide */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-blue-600" />
          <h2 className="font-display text-base font-bold text-slate-900">
            How FaceAttend Works (Quick Viva Summary)
          </h2>
        </div>

        <ul className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600">
          {[
            'Authentication: Passwords are salted and hashed with Werkzeug (PBKDF2). Sessions use random 256-bit Bearer tokens stored as SHA-256 hashes in SQLite auth_tokens so logout revokes the token server-side.',
            'Face Detection: Browser webcam frames (or uploaded photos) are decoded in Flask and processed with OpenCV Haar Cascade (haarcascade_frontalface_default.xml) to locate faces.',
            'Face Recognition: Detected face regions are resized to 200x200 grayscale, histogram-equalized for lighting stability, and trained/matched using OpenCV LBPH (Local Binary Patterns Histograms).',
            'Duplicate-Day Protection: A SQLite UNIQUE index on (student_id, session_id, attendance_date) guarantees a student cannot be marked twice in the same session on the same day, even under concurrent scans.',
            'Reporting: Daily rosters, monthly percentages, low-attendance (<75%) alerts, individual student histories, and CSV exports are all queried dynamically from SQLite.',
          ].map((point) => (
            <li key={point} className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
