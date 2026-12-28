import { useCallback, useEffect, useState } from 'react'
import {
  Calendar,
  Clock,
  Download,
  History,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react'
import AlertBanner from '../components/common/AlertBanner'
import StatCard from '../components/common/StatCard'
import StatusBadge from '../components/common/StatusBadge'
import StudentHistoryModal from '../components/students/StudentHistoryModal'
import {
  deleteAttendanceRecord,
  getAttendanceExportUrl,
  getAttendanceRecords,
  getCourses,
  getDailyReport,
  markAttendance,
  updateAttendanceRecord,
} from '../services/api'

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

export default function AttendancePage({ onAttendanceChanged }) {
  const [tab, setTab] = useState('logs') // 'logs' | 'daily'
  const [courses, setCourses] = useState([])
  const [sessions, setSessions] = useState([])

  // Logs tab filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('')
  const [monthFilter, setMonthFilter] = useState('')
  const [courseFilter, setCourseFilter] = useState('all')
  const [records, setRecords] = useState([])
  const [summary, setSummary] = useState({ total: 0, present: 0, late: 0, absent: 0, attendance_rate: 0 })

  // Daily roster tab
  const [dailyDate, setDailyDate] = useState(todayIso())
  const [dailySessionId, setDailySessionId] = useState('all')
  const [dailyData, setDailyData] = useState(null)

  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState(null)
  const [historyStudent, setHistoryStudent] = useState(null)

  useEffect(() => {
    getCourses()
      .then((res) => {
        setCourses(res.courses || [])
        setSessions(res.today_sessions || [])
      })
      .catch(() => {})
  }, [])

  const loadLogs = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getAttendanceRecords({
        search,
        status: statusFilter,
        date: dateFilter,
        month: monthFilter,
        courseId: courseFilter,
      })
      setRecords(res.records || [])
      setSummary(res.summary || { total: 0, present: 0, late: 0, absent: 0, attendance_rate: 0 })
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load attendance logs.' })
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, dateFilter, monthFilter, courseFilter])

  const loadDaily = useCallback(async () => {
    setLoading(true)
    try {
      const res = await getDailyReport({ date: dailyDate, sessionId: dailySessionId })
      setDailyData(res)
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Failed to load daily roster.' })
    } finally {
      setLoading(false)
    }
  }, [dailyDate, dailySessionId])

  useEffect(() => {
    const t = setTimeout(() => {
      if (tab === 'logs') loadLogs()
      else loadDaily()
    }, 150)
    return () => clearTimeout(t)
  }, [tab, loadLogs, loadDaily])

  const handleStatusChange = async (recordId, nextStatus) => {
    try {
      await updateAttendanceRecord(recordId, nextStatus)
      setFeedback({ type: 'success', message: `Updated record status to ${nextStatus}.` })
      if (tab === 'logs') loadLogs()
      else loadDaily()
      onAttendanceChanged?.()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not update status.' })
    }
  }

  const handleDelete = async (recordId) => {
    try {
      await deleteAttendanceRecord(recordId)
      setFeedback({ type: 'success', message: 'Attendance record deleted.' })
      loadLogs()
      onAttendanceChanged?.()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not delete record.' })
    }
  }

  const handleQuickMark = async (student, status) => {
    try {
      const sessionId = dailySessionId !== 'all' ? Number(dailySessionId) : sessions[0]?.id || null
      const res = await markAttendance({
        student_id: student.student_id,
        session_id: sessionId,
        status,
        method: 'Manual Roster',
        date: dailyDate,
      })
      setFeedback({ type: 'success', message: res.message })
      loadDaily()
      onAttendanceChanged?.()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not mark student attendance.' })
    }
  }

  const exportUrl = getAttendanceExportUrl({
    search,
    status: statusFilter,
    date: dateFilter,
    month: monthFilter,
    courseId: courseFilter,
  })

  const clearLogFilters = () => {
    setSearch('')
    setStatusFilter('all')
    setDateFilter('')
    setMonthFilter('')
    setCourseFilter('all')
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <AlertBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Mode Switch + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-white p-1 shadow-xs ring-1 ring-slate-200/80">
          <button
            id="tab-attendance-logs"
            type="button"
            onClick={() => setTab('logs')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
              tab === 'logs' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Attendance Logs
          </button>
          <button
            id="tab-attendance-daily"
            type="button"
            onClick={() => setTab('daily')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-all ${
              tab === 'daily' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daily Roster View
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => (tab === 'logs' ? loadLogs() : loadDaily())}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <a
            href={exportUrl}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label={tab === 'logs' ? 'Total Records' : 'Total Students'}
          value={tab === 'logs' ? summary.total : dailyData?.summary?.total_students ?? 0}
          helper={tab === 'logs' ? 'Matching current filters' : `Roster for ${dailyDate}`}
          tone="default"
        />
        <StatCard
          label="Present"
          value={tab === 'logs' ? summary.present : dailyData?.summary?.present ?? 0}
          helper="On-time check-ins"
          tone="success"
        />
        <StatCard
          label="Late"
          value={tab === 'logs' ? summary.late : dailyData?.summary?.late ?? 0}
          helper="Marked late"
          tone="warning"
        />
        <StatCard
          label="Attendance Rate"
          value={`${tab === 'logs' ? summary.attendance_rate : dailyData?.summary?.attendance_rate ?? 0}%`}
          helper="Present + Late ratio"
          tone="brand"
        />
      </div>

      {tab === 'logs' ? (
        <section className="overflow-hidden rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {/* Search & filters */}
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/60 px-5 py-3.5 xl:flex-row xl:items-center xl:justify-between">
            <div className="relative w-full xl:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="attendance-search-input"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search student, roll no., course…"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
              >
                <option value="all">All Status</option>
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="absent">Absent</option>
              </select>

              <select
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700"
              >
                <option value="all">All Courses</option>
                {courses.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.course_code}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value)
                  if (e.target.value) setMonthFilter('')
                }}
                aria-label="Filter by date"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
              />

              <input
                type="month"
                value={monthFilter}
                onChange={(e) => {
                  setMonthFilter(e.target.value)
                  if (e.target.value) setDateFilter('')
                }}
                aria-label="Filter by month"
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
              />

              {(search || statusFilter !== 'all' || dateFilter || monthFilter || courseFilter !== 'all') && (
                <button
                  type="button"
                  onClick={clearLogFilters}
                  className="px-2 text-xs font-semibold text-blue-600 hover:underline"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="px-5 py-3">Student</th>
                  <th className="px-3 py-3">Roll No.</th>
                  <th className="px-3 py-3">Course</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Time</th>
                  <th className="px-3 py-3">Method</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading && records.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin text-slate-400" />
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-12 text-center text-xs text-slate-500">
                      No attendance records match the selected filters.
                    </td>
                  </tr>
                ) : (
                  records.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {rec.student_name}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {rec.roll_number}
                      </td>
                      <td className="px-3 py-3 text-xs whitespace-nowrap">
                        <span className="font-semibold text-slate-800">{rec.course_code}</span>{' '}
                        <span className="text-slate-500">{rec.room_number}</span>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {rec.attendance_date}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {rec.marked_time}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {rec.method}
                        {rec.confidence != null ? ` (${rec.confidence}%)` : ''}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <select
                          value={rec.status}
                          onChange={(e) => handleStatusChange(rec.id, e.target.value)}
                          className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-xs font-medium capitalize text-slate-700"
                        >
                          <option value="present">present</option>
                          <option value="late">late</option>
                          <option value="absent">absent</option>
                        </select>
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setHistoryStudent({
                                id: rec.student_id,
                                full_name: rec.student_name,
                                roll_number: rec.roll_number,
                                department: rec.department,
                                semester: rec.semester,
                                section: rec.section,
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                            title="View student history"
                          >
                            <History className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(rec.id)}
                            className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                            title="Delete record"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="text-xs font-semibold text-slate-600">Date:</label>
              <input
                id="daily-roster-date-input"
                type="date"
                value={dailyDate}
                onChange={(e) => setDailyDate(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800"
              />
              <select
                value={dailySessionId}
                onChange={(e) => setDailySessionId(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700"
              >
                <option value="all">All Sessions</option>
                {sessions.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.course_code} ({s.start_time})
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-slate-500">
              Showing daily status for all registered students
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="px-5 py-3">Student</th>
                  <th className="px-3 py-3">Roll No.</th>
                  <th className="px-3 py-3">Dept / Sem</th>
                  <th className="px-3 py-3">Check-in Time</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(dailyData?.roster || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-xs text-slate-500">
                      No students registered yet. Add students first to view the daily roster.
                    </td>
                  </tr>
                ) : (
                  (dailyData?.roster || []).map((row) => (
                    <tr key={row.student_id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-medium text-slate-900">{row.full_name}</td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-600">{row.roll_number}</td>
                      <td className="px-3 py-3 text-xs text-slate-600">
                        {row.department} · Sem {row.semester} ({row.section})
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-600 tabular-nums">
                        {row.marked_time || '—'}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge variant={row.status} showDot />
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        {row.marked ? (
                          <span className="text-xs font-medium text-slate-400">
                            Marked ({row.method})
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleQuickMark(row, 'present')}
                              className="rounded-md bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
                            >
                              Mark Present
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickMark(row, 'late')}
                              className="rounded-md bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200 hover:bg-amber-100"
                            >
                              Late
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <StudentHistoryModal student={historyStudent} onClose={() => setHistoryStudent(null)} />
    </div>
  )
}
