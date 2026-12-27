import { Clock, MapPin } from 'lucide-react'
import StatusBadge from '../common/StatusBadge'

export default function TodayScheduleList({ sessions = [] }) {
  return (
    <section
      className="rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      aria-labelledby="today-schedule-heading"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
        <div>
          <h2 id="today-schedule-heading" className="font-display text-base font-bold text-slate-900">
            Today&apos;s Class Schedule
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Loaded from SQLite <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] text-slate-700">class_sessions</code> table
          </p>
        </div>
        <span className="text-xs font-medium text-slate-500 tabular-nums">
          {sessions.length} lectures
        </span>
      </div>

      {sessions.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-slate-500">
          No classes scheduled for today.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {sessions.map((session) => {
            const marked = session.present_count + session.late_count
            const pct =
              session.total_students > 0
                ? Math.round((marked / session.total_students) * 100)
                : 0

            return (
              <li
                key={session.id}
                className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between sm:px-6"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {session.course_code}
                    </span>
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {session.course_name}
                    </p>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>{session.faculty_name}</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      {session.start_time} – {session.end_time}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {session.room_number}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="w-28">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                      <span>{session.status === 'scheduled' ? 'Not started' : `${marked}/${session.total_students}`}</span>
                      {session.status !== 'scheduled' && <span className="font-semibold text-slate-700">{pct}%</span>}
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          session.status === 'active'
                            ? 'bg-blue-600'
                            : session.status === 'completed'
                              ? 'bg-emerald-600'
                              : 'bg-slate-300'
                        }`}
                        style={{ width: `${session.status === 'scheduled' ? 0 : pct}%` }}
                      />
                    </div>
                  </div>
                  <StatusBadge variant={session.status} showDot />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
