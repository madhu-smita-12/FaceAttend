import { Database, Server, ScanFace, CheckCircle2, AlertCircle } from 'lucide-react'
import StatusBadge from '../common/StatusBadge'

export default function SystemHealthCard({ health, loading, error }) {
  const dbConnected = Boolean(health?.database?.connected)
  const apiOk = health?.status === 'ok'

  return (
    <section
      className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6"
      aria-labelledby="system-health-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="system-health-heading" className="font-display text-base font-bold text-slate-900">
            System Connectivity
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Live diagnostics from <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] text-slate-700">GET /api/health</code>
          </p>
        </div>
        <StatusBadge
          variant={loading ? 'pending' : apiOk && dbConnected ? 'online' : 'offline'}
          label={loading ? 'Checking…' : apiOk && dbConnected ? 'Healthy' : 'Disconnected'}
          showDot
        />
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Unable to reach Flask API: {error}</span>
        </div>
      )}

      <div className="mt-4 divide-y divide-slate-100 text-xs">
        <div className="flex items-center justify-between py-2.5">
          <span className="flex items-center gap-2 font-medium text-slate-600">
            <Server className="h-4 w-4 text-slate-400" />
            Flask Backend
          </span>
          <span className="font-medium text-slate-900">
            {health ? `${health.service} v${health.version}` : 'Waiting for response…'}
          </span>
        </div>

        <div className="flex items-center justify-between py-2.5">
          <span className="flex items-center gap-2 font-medium text-slate-600">
            <Database className="h-4 w-4 text-slate-400" />
            SQLite Database
          </span>
          <span className="flex items-center gap-1.5 font-medium text-slate-900">
            {dbConnected && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
            {dbConnected
              ? `SQLite ${health.database.version} (${health.database.file})`
              : 'Not connected'}
          </span>
        </div>

        <div className="flex items-center justify-between py-2.5">
          <span className="flex items-center gap-2 font-medium text-slate-600">
            <ScanFace className="h-4 w-4 text-slate-400" />
            Face Recognition
          </span>
          <StatusBadge
            variant={
              health?.vision_module?.model_trained
                ? 'online'
                : health?.vision_module?.available
                  ? 'active'
                  : 'pending'
            }
            label={
              health?.vision_module?.model_trained
                ? `LBPH Ready (${health.vision_module.total_samples})`
                : health?.vision_module?.available
                  ? `OpenCV ${health.vision_module.opencv_version}`
                  : 'Pending'
            }
            showDot
          />
        </div>
      </div>

      {health?.database?.tables?.length > 0 && (
        <div className="mt-4 rounded-lg bg-slate-50 p-3">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
            Initialized Tables ({health.database.tables.length})
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {health.database.tables.map((table) => (
              <span
                key={table}
                className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700"
              >
                {table}
              </span>
            ))}
          </div>
          <p className="mt-2.5 text-[11px] text-slate-500 tabular-nums">
            Sample records: {health.database.counts.students} students · {health.database.counts.courses} courses · {health.database.counts.sessions} sessions
          </p>
        </div>
      )}
    </section>
  )
}
