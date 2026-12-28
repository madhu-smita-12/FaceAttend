import { useCallback, useEffect, useState } from 'react'
import { Calendar, CheckCircle2, Clock, Loader2, X } from 'lucide-react'
import StatusBadge from '../common/StatusBadge'
import { getStudentAttendanceHistory } from '../../services/api'

export default function StudentHistoryModal({ student, onClose }) {
  const [month, setMonth] = useState('')
  const [loading, setLoading] = useState(true)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  const loadHistory = useCallback(async () => {
    if (!student) return
    setLoading(true)
    setError('')
    try {
      const res = await getStudentAttendanceHistory(student.id, month)
      setData(res)
    } catch (err) {
      setError(err.message || 'Could not load student attendance history.')
    } finally {
      setLoading(false)
    }
  }, [student, month])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  useEffect(() => {
    if (!student) return
    const handleEsc = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [student, onClose])

  if (!student) return null

  const summary = data?.summary || { total: 0, present: 0, late: 0, absent: 0, attendance_percentage: 0 }
  const history = data?.history || []

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-history-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 id="student-history-title" className="font-display text-lg font-bold text-slate-900">
              Attendance History — {student.full_name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              <span className="font-mono font-semibold">{student.roll_number}</span> ·{' '}
              {student.department} · Sem {student.semester} Sec {student.section}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close history modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Summary cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: 'Total', value: summary.total, tone: 'text-slate-900 bg-slate-50 border-slate-200' },
              { label: 'Present', value: summary.present, tone: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
              { label: 'Late', value: summary.late, tone: 'text-amber-700 bg-amber-50 border-amber-200' },
              { label: 'Absent', value: summary.absent, tone: 'text-rose-700 bg-rose-50 border-rose-200' },
              {
                label: 'Rate',
                value: `${summary.attendance_percentage}%`,
                tone:
                  summary.total > 0 && summary.attendance_percentage < 75
                    ? 'text-rose-700 bg-rose-50 border-rose-200'
                    : 'text-blue-700 bg-blue-50 border-blue-200',
              },
            ].map((item) => (
              <div key={item.label} className={`rounded-xl border px-3 py-2.5 ${item.tone}`}>
                <p className="text-[11px] font-semibold uppercase opacity-80">{item.label}</p>
                <p className="mt-1 font-display text-lg font-bold tabular-nums">{item.value}</p>
              </div>
            ))}
          </div>

          {/* Month filter */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-slate-700">Recorded Sessions</p>
            <div className="flex items-center gap-2">
              <label htmlFor="history-month-filter" className="text-xs text-slate-500">
                Month:
              </label>
              <input
                id="history-month-filter"
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
              />
              {month && (
                <button
                  type="button"
                  onClick={() => setMonth('')}
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  All
                </button>
              )}
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Time</th>
                  <th className="px-4 py-2.5">Course</th>
                  <th className="px-4 py-2.5">Method</th>
                  <th className="px-4 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                      <Loader2 className="mx-auto h-4 w-4 animate-spin" />
                    </td>
                  </tr>
                ) : history.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                      <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                      No attendance records found for this student{month ? ` in ${month}` : ''}.
                    </td>
                  </tr>
                ) : (
                  history.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-medium text-slate-800 whitespace-nowrap tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {rec.attendance_date}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {rec.marked_time}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="font-semibold text-slate-800">{rec.course_code}</span>{' '}
                        <span className="text-slate-500">({rec.room_number})</span>
                      </td>
                      <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                        {rec.method}
                        {rec.confidence ? ` · ${rec.confidence}%` : ''}
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <StatusBadge variant={rec.status} showDot />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 bg-slate-50/70 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
