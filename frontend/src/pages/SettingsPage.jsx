
import { useState } from 'react'
import {
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  ScanFace,
  Server,
  ShieldCheck,
  Cpu,
  LockKeyhole,
  FileBarChart,
} from 'lucide-react'
import AlertBanner from '../components/common/AlertBanner'
import StatusBadge from '../components/common/StatusBadge'
import { retrainVisionModel } from '../services/api'

export default function SettingsPage({ health, onRefresh }) {
  const [retraining, setRetraining] = useState(false)
  const [feedback, setFeedback] = useState(null)

  const vision = health?.vision_module
  const db = health?.database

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
      setFeedback({
        type: 'error',
        message: err.message || 'Model retraining failed.',
      })
    } finally {
      setRetraining(false)
    }
  }

  const diagnostics = [
    {
      title: 'Backend API',
      description: 'Flask application server',
      detail: health ? `Version ${health.version}` : 'Waiting for connection',
      icon: Server,
      online: health?.status === 'ok',
      status: health?.status === 'ok' ? 'Online' : 'Offline',
    },
    {
      title: 'SQLite Database',
      description: 'Student and attendance storage',
      detail: db?.connected
        ? `${db.counts?.students ?? 0} students · ${db.counts?.attendance_records ?? 0} records`
        : 'Database unavailable',
      icon: Database,
      online: !!db?.connected,
      status: db?.connected ? 'Connected' : 'Error',
    },
    {
      title: 'Vision Engine',
      description: 'OpenCV face recognition',
      detail: `${vision?.total_samples ?? 0} enrolled face samples`,
      icon: ScanFace,
      online: !!vision?.model_trained,
      status: vision?.model_trained ? 'Trained' : 'Pending',
    },
  ]

  const explanations = [
    {
      title: 'Authentication & Security',
      icon: LockKeyhole,
      description:
        'Passwords are salted and hashed using Werkzeug PBKDF2. Random 256-bit Bearer tokens are stored as SHA-256 hashes in SQLite.',
    },
    {
      title: 'Face Detection',
      icon: ScanFace,
      description:
        'Webcam frames and uploaded photos are processed using OpenCV Haar Cascade to locate human faces.',
    },
    {
      title: 'Face Recognition',
      icon: Cpu,
      description:
        'Face images are resized to 200×200 grayscale, histogram-equalized and trained using the LBPH recognition algorithm.',
    },
    {
      title: 'Attendance Protection',
      icon: ShieldCheck,
      description:
        'A SQLite UNIQUE index on student, session and attendance date prevents duplicate attendance entries.',
    },
    {
      title: 'Reports & Analytics',
      icon: FileBarChart,
      description:
        'Attendance history, monthly percentages, low-attendance alerts and CSV exports are generated from SQLite.',
    },
  ]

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
              System Diagnostics
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Monitor the health of FaceAttend components.
            </p>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Status
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {diagnostics.map((item) => {
            const Icon = item.icon

            return (
              <div
                key={item.title}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-slate-600" />

                  <StatusBadge
                    variant={
                      item.online
                        ? 'online'
                        : item.status === 'Pending'
                          ? 'pending'
                          : 'offline'
                    }
                    label={item.status}
                    showDot
                  />
                </div>

                <p className="mt-4 text-xs font-semibold text-slate-800">
                  {item.title}
                </p>

                <p className="mt-1 text-[11px] text-slate-500">
                  {item.description}
                </p>

                <p className="mt-2 text-[11px] font-medium text-slate-600">
                  {item.detail}
                </p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Model Management */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">

        <div className="flex items-center gap-2">
          <ScanFace className="h-5 w-5 text-blue-600" />

          <h2 className="font-display text-base font-bold text-slate-900">
            Face Model Management
          </h2>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-slate-500">
          Retrain the face recognition model using the enrolled student face samples.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">

          <div>
            <p className="text-xs font-semibold text-slate-800">
              Recognition Model
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {vision?.model_trained
                ? 'The recognition model is trained.'
                : 'The model is waiting for training samples.'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleRetrain}
            disabled={retraining}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {retraining ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}

            {retraining ? 'Retraining...' : 'Retrain Face Model'}
          </button>
        </div>
      </section>

      {/* Viva Summary */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">

        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-blue-600" />

          <h2 className="font-display text-base font-bold text-slate-900">
            How FaceAttend Works
          </h2>
        </div>

        <p className="mt-1 text-xs text-slate-500">
          Technical overview of the project's working process.
        </p>

        <div className="mt-5 space-y-4">
          {explanations.map((item, index) => {
            const Icon = item.icon

            return (
              <div
                key={item.title}
                className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white">
                  <Icon className="h-4 w-4 text-slate-600" />
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-800">
                    {index + 1}. {item.title}
                  </p>

                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {item.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

    </div>
  )
}
