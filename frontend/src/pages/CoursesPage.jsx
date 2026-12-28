import { useCallback, useEffect, useState } from 'react'
import { BookOpen, Clock, MapPin, Plus } from 'lucide-react'
import AlertBanner from '../components/common/AlertBanner'
import StatusBadge from '../components/common/StatusBadge'
import { createCourse, getCourses, updateSessionStatus } from '../services/api'

export default function CoursesPage({ onUpdated }) {
  const [courses, setCourses] = useState([])
  const [sessions, setSessions] = useState([])
  const [todayDate, setTodayDate] = useState('')
  const [feedback, setFeedback] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    course_code: '',
    course_name: '',
    faculty_name: '',
    department: 'Computer Science',
    semester: 5,
    room_number: '',
    schedule_time: '16:30 - 17:30',
  })

  const loadData = useCallback(async () => {
    try {
      const res = await getCourses()
      setCourses(res.courses || [])
      setSessions(res.today_sessions || [])
      setTodayDate(res.today_date || '')
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not load courses.' })
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleCreate = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setFeedback(null)
    try {
      const res = await createCourse({ ...form, semester: Number(form.semester) })
      setFeedback({ type: 'success', message: res.message })
      setShowForm(false)
      setForm({
        course_code: '',
        course_name: '',
        faculty_name: '',
        department: 'Computer Science',
        semester: 5,
        room_number: '',
        schedule_time: '16:30 - 17:30',
      })
      await loadData()
      onUpdated?.()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not create course.' })
    } finally {
      setSubmitting(false)
    }
  }

  const handleStatusChange = async (sessionId, status) => {
    try {
      await updateSessionStatus(sessionId, status)
      setFeedback({ type: 'success', message: `Session marked as ${status}.` })
      await loadData()
      onUpdated?.()
    } catch (err) {
      setFeedback({ type: 'error', message: err.message || 'Could not update session status.' })
    }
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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Today&apos;s lecture schedule ({todayDate || 'Loading…'}) and department course catalog
        </p>
        <button
          type="button"
          onClick={() => setShowForm((prev) => !prev)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          {showForm ? 'Close Form' : 'Add Course'}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-2 lg:grid-cols-3"
        >
          <input
            required
            placeholder="Course Code (e.g. CS310)"
            value={form.course_code}
            onChange={(e) => setForm((f) => ({ ...f, course_code: e.target.value }))}
            className="h-9 rounded-lg border border-slate-200 px-3 text-sm"
          />
          <input
            required
            placeholder="Course Name"
            value={form.course_name}
            onChange={(e) => setForm((f) => ({ ...f, course_name: e.target.value }))}
            className="h-9 rounded-lg border border-slate-200 px-3 text-sm"
          />
          <input
            required
            placeholder="Faculty Name"
            value={form.faculty_name}
            onChange={(e) => setForm((f) => ({ ...f, faculty_name: e.target.value }))}
            className="h-9 rounded-lg border border-slate-200 px-3 text-sm"
          />
          <input
            required
            placeholder="Room (e.g. LH-205)"
            value={form.room_number}
            onChange={(e) => setForm((f) => ({ ...f, room_number: e.target.value }))}
            className="h-9 rounded-lg border border-slate-200 px-3 text-sm"
          />
          <input
            required
            placeholder="Time (e.g. 16:30 - 17:30)"
            value={form.schedule_time}
            onChange={(e) => setForm((f) => ({ ...f, schedule_time: e.target.value }))}
            className="h-9 rounded-lg border border-slate-200 px-3 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'Saving…' : 'Create Course & Session'}
          </button>
        </form>
      )}

      {/* Today's sessions */}
      <section className="overflow-hidden rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-display text-base font-bold text-slate-900">
            Today&apos;s Class Sessions ({sessions.length})
          </h2>
        </div>
        <div className="divide-y divide-slate-100">
          {sessions.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {s.course_code}
                  </span>
                  <p className="text-sm font-semibold text-slate-900">{s.course_name}</p>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                  <span>{s.faculty_name}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {s.start_time} – {s.end_time}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {s.room_number}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge variant={s.status} showDot />
                <select
                  value={s.status}
                  onChange={(e) => handleStatusChange(s.id, e.target.value)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700"
                >
                  <option value="scheduled">Scheduled</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Course cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {courses.map((c) => (
          <div
            key={c.id}
            className="rounded-xl border border-slate-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <div className="flex items-center justify-between">
              <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-700">
                {c.course_code}
              </span>
              <BookOpen className="h-4 w-4 text-slate-400" />
            </div>
            <h3 className="mt-3 font-display text-sm font-bold text-slate-900">{c.course_name}</h3>
            <p className="mt-1 text-xs text-slate-500">{c.faculty_name}</p>
            <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-500">
              <span>{c.room_number}</span>
              <span>·</span>
              <span>{c.schedule_time}</span>
              <span>·</span>
              <span>Sem {c.semester}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
