import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Download, History, Loader2, RefreshCw } from 'lucide-react'
import StatCard from '../components/common/StatCard'
import StatusBadge from '../components/common/StatusBadge'
import StudentHistoryModal from '../components/students/StudentHistoryModal'
import { getAttendanceExportUrl, getCourses, getMonthlyReport } from '../services/api'

function currentMonthIso() {
  return new Date().toISOString().slice(0, 7)
}

export default function ReportsPage() {
  const [month, setMonth] = useState(currentMonthIso())
  const [courseId, setCourseId] = useState('all')
  const [courses, setCourses] = useState([])
  const [report, setReport] = useState(null)
  const [loading, setLoading] = useState(true)
  const [historyStudent, setHistoryStudent] = useState(null)

  useEffect(() => {
    getCourses()
      .then((res) => setCourses(res.courses || []))
      .catch(() => {})
  }, [])

  const loadReport = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getMonthlyReport({ month, courseId })
      setReport(res)
    } finally {
      setLoading(false)
    }
  }, [month, courseId])

  useEffect(() => {
    loadReport()
  }, [loadReport])

  const summary = report?.summary || {
    total_students: 0,
    active_days: 0,
    average_attendance: 0,
    total_records: 0,
    low_attendance_count: 0,
  }
  const students = report?.students || []
  const daily = report?.daily_breakdown || []
  const maxDailyTotal = Math.max(1, ...daily.map((d) => d.present + d.late + d.absent))

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/85 bg-white px-5 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="monthly-report-month" className="text-xs font-semibold text-slate-600">
            Month:
          </label>
          <input
            id="monthly-report-month"
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800"
          />
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700"
          >
            <option value="all">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.course_code} — {c.course_name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadReport}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <a
            href={getAttendanceExportUrl({ month, courseId })}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export Monthly CSV
          </a>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Average Attendance"
          value={`${summary.average_attendance}%`}
          helper={`Across ${summary.active_days} active day(s)`}
          tone="brand"
        />
        <StatCard
          label="Total Records"
          value={summary.total_records}
          helper={`Logged in ${month}`}
          tone="success"
        />
        <StatCard
          label="Registered Students"
          value={summary.total_students}
          helper="Included in monthly report"
          tone="default"
        />
        <StatCard
          label="Below 75% Alert"
          value={summary.low_attendance_count}
          helper="Students needing follow-up"
          tone="warning"
        />
      </div>

      {/* Daily breakdown chart */}
      <section className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6">
        <h2 className="font-display text-base font-bold text-slate-900">
          Daily Attendance Breakdown ({month})
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Total students marked present or late each day this month
        </p>

        {daily.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            No attendance entries recorded in {month} yet.
          </div>
        ) : (
          <div className="mt-5 flex items-end gap-3 overflow-x-auto pb-2">
            {daily.map((d) => {
              const attended = d.present + d.late
              const pct = Math.max(10, Math.round((attended / maxDailyTotal) * 100))
              return (
                <div key={d.date} className="flex min-w-[56px] flex-1 flex-col items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-700 tabular-nums">
                    {attended}
                  </span>
                  <div className="flex h-36 w-full max-w-[48px] items-end overflow-hidden rounded-t-lg bg-slate-100">
                    <div
                      style={{ height: `${pct}%` }}
                      className="w-full rounded-t-lg bg-blue-600 transition-all"
                      title={`${d.date}: ${d.present} present, ${d.late} late, ${d.absent} absent`}
                    />
                  </div>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {d.date.slice(5)}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Per-student monthly summary table */}
      <section className="overflow-hidden rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            Student Monthly Summary
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Click History on any student row to inspect individual session timestamps
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <th className="px-5 py-3">Student</th>
                <th className="px-3 py-3">Roll No.</th>
                <th className="px-3 py-3 text-center">Present</th>
                <th className="px-3 py-3 text-center">Late</th>
                <th className="px-3 py-3 text-center">Absent</th>
                <th className="px-3 py-3">Percentage</th>
                <th className="px-3 py-3">Standing</th>
                <th className="px-5 py-3 text-right">History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && students.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-slate-400" />
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-xs text-slate-500">
                    No students registered yet.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.student_id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-slate-900">{s.full_name}</td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-600">{s.roll_number}</td>
                    <td className="px-3 py-3 text-center text-xs font-semibold text-emerald-700 tabular-nums">
                      {s.present}
                    </td>
                    <td className="px-3 py-3 text-center text-xs font-semibold text-amber-700 tabular-nums">
                      {s.late}
                    </td>
                    <td className="px-3 py-3 text-center text-xs font-semibold text-rose-700 tabular-nums">
                      {s.absent}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              s.low_attendance ? 'bg-rose-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, s.attendance_percentage)}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-slate-800 tabular-nums">
                          {s.attendance_percentage}%
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {s.low_attendance ? (
                        <StatusBadge
                          variant="absent"
                          label={
                            <span className="inline-flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" /> Low (&lt;75%)
                            </span>
                          }
                        />
                      ) : s.total_sessions === 0 ? (
                        <StatusBadge variant="neutral" label="No Data" />
                      ) : (
                        <StatusBadge variant="present" label="Good" showDot />
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setHistoryStudent({
                            id: s.student_id,
                            full_name: s.full_name,
                            roll_number: s.roll_number,
                            department: s.department,
                            semester: s.semester,
                            section: s.section,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <History className="h-3.5 w-3.5" />
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <StudentHistoryModal student={historyStudent} onClose={() => setHistoryStudent(null)} />
    </div>
  )
}
