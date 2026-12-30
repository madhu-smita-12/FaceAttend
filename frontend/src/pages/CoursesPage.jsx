
import { useCallback, useEffect, useState } from 'react'
import {
  BookOpen,
  Clock,
  MapPin,
  Plus,
  Pencil,
  Trash2,
  X,
} from 'lucide-react'
import AlertBanner from '../components/common/AlertBanner'
import StatusBadge from '../components/common/StatusBadge'
import {
  createCourse,
  deleteCourse,
  getCourses,
  updateCourse,
  updateSessionStatus,
} from '../services/api'

const initialForm = {
  course_code: '',
  course_name: '',
  faculty_name: '',
  department: 'Computer Science',
  semester: 5,
  room_number: '',
  schedule_time: '16:30 - 17:30',
}

export default function CoursesPage({ onUpdated }) {
  const [courses, setCourses] = useState([])
  const [sessions, setSessions] = useState([])
  const [todayDate, setTodayDate] = useState('')
  const [feedback, setFeedback] = useState(null)

  const [showForm, setShowForm] = useState(false)
  const [editingCourseId, setEditingCourseId] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [updatingSession, setUpdatingSession] = useState(null)
  const [deletingCourseId, setDeletingCourseId] = useState(null)
  const [form, setForm] = useState(initialForm)

  const loadData = useCallback(async () => {
    try {
      const response = await getCourses()

      setCourses(response.courses || [])
      setSessions(response.today_sessions || [])
      setTodayDate(response.today_date || '')
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error.message || 'Could not load courses.',
      })
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const resetForm = () => {
    setForm(initialForm)
    setEditingCourseId(null)
    setShowForm(false)
  }

  const handleCreate = async (event) => {
    event.preventDefault()

    setSubmitting(true)
    setFeedback(null)

    const courseData = {
      ...form,
      semester: Number(form.semester),
    }

    try {
      const response = editingCourseId
        ? await updateCourse(editingCourseId, courseData)
        : await createCourse(courseData)

      setFeedback({
        type: 'success',
        message:
          response.message ||
          (editingCourseId
            ? 'Course updated successfully.'
            : 'Course created successfully.'),
      })

      resetForm()
      await loadData()
      onUpdated?.()
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error.message || 'Could not save course.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleEdit = (course) => {
    setForm({
      course_code: course.course_code || '',
      course_name: course.course_name || '',
      faculty_name: course.faculty_name || '',
      department: course.department || 'Computer Science',
      semester: Number(course.semester) || 5,
      room_number: course.room_number || '',
      schedule_time: course.schedule_time || '16:30 - 17:30',
    })

    setEditingCourseId(course.id)
    setShowForm(true)
    setFeedback(null)

    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDelete = async (course) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete ${course.course_code} - ${course.course_name}?`
    )

    if (!confirmed) return

    setDeletingCourseId(course.id)
    setFeedback(null)

    try {
      const response = await deleteCourse(course.id)

      setFeedback({
        type: 'success',
        message: response.message || 'Course deleted successfully.',
      })

      if (editingCourseId === course.id) {
        resetForm()
      }

      await loadData()
      onUpdated?.()
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error.message || 'Could not delete course.',
      })
    } finally {
      setDeletingCourseId(null)
    }
  }

  const handleStatusChange = async (sessionId, status) => {
    setUpdatingSession(sessionId)
    setFeedback(null)

    try {
      await updateSessionStatus(sessionId, status)

      setFeedback({
        type: 'success',
        message: `Session marked as ${status}.`,
      })

      await loadData()
      onUpdated?.()
    } catch (error) {
      setFeedback({
        type: 'error',
        message: error.message || 'Could not update session status.',
      })

      await loadData()
    } finally {
      setUpdatingSession(null)
    }
  }

  return (
    <div className="space-y-5">
      {feedback && (
        <AlertBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Courses & Classes
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage courses and today's classroom schedule.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (showForm) {
              resetForm()
            } else {
              setForm(initialForm)
              setEditingCourseId(null)
              setShowForm(true)
            }
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          {showForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showForm ? 'Close Form' : 'Add Course'}
        </button>
      </div>

      {/* Add / Edit course form */}
      {showForm && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-bold text-slate-900">
            {editingCourseId ? 'Edit Course Details' : 'Add New Course'}
          </h2>

          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Course Code
                </label>
                <input
                  required
                  placeholder="Example: CS310"
                  value={form.course_code}
                  onChange={(event) =>
                    setForm({ ...form, course_code: event.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Course Name
                </label>
                <input
                  required
                  placeholder="Enter course name"
                  value={form.course_name}
                  onChange={(event) =>
                    setForm({ ...form, course_name: event.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Faculty Name
                </label>
                <input
                  required
                  placeholder="Enter faculty name"
                  value={form.faculty_name}
                  onChange={(event) =>
                    setForm({ ...form, faculty_name: event.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Room Number
                </label>
                <input
                  required
                  placeholder="Example: LH-205"
                  value={form.room_number}
                  onChange={(event) =>
                    setForm({ ...form, room_number: event.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Schedule Time
                </label>
                <input
                  required
                  placeholder="16:30 - 17:30"
                  value={form.schedule_time}
                  onChange={(event) =>
                    setForm({ ...form, schedule_time: event.target.value })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Semester
                </label>
                <select
                  value={form.semester}
                  onChange={(event) =>
                    setForm({ ...form, semester: Number(event.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((semester) => (
                    <option key={semester} value={semester}>
                      Semester {semester}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-blue-600 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {submitting
                  ? 'Saving...'
                  : editingCourseId
                    ? 'Update Course'
                    : 'Create Course'}
              </button>

              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-slate-200 px-5 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Today's sessions */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-4">
          <h2 className="text-base font-bold text-slate-900">
            Today's Class Schedule
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {todayDate || 'Loading date...'} · {sessions.length} session(s)
          </p>
        </div>

        {sessions.length === 0 ? (
          <div className="p-8 text-center">
            <Clock className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-700">
              No classes scheduled today
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Today's sessions will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {sessions.map((session) => (
              <div
                key={session.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">
                      {session.course_code}
                    </span>

                    <h3 className="text-sm font-semibold text-slate-900">
                      {session.course_name}
                    </h3>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-500">
                    <span>{session.faculty_name}</span>

                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {session.start_time} - {session.end_time}
                    </span>

                    <span className="flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {session.room_number}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <StatusBadge variant={session.status} showDot />

                  <select
                    value={session.status}
                    disabled={updatingSession === session.id}
                    onChange={(event) =>
                      handleStatusChange(session.id, event.target.value)
                    }
                    aria-label={`Change status for ${session.course_name}`}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs disabled:opacity-50"
                  >
                    <option value="scheduled">Scheduled</option>
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* All courses */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              All Courses
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {courses.length} course(s) registered
            </p>
          </div>
        </div>

        {courses.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
            <BookOpen className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-700">
              No courses available
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Click Add Course to create your first course.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {courses.map((course) => (
              <div
                key={course.id}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-md bg-blue-50 px-2 py-1 font-mono text-xs font-semibold text-blue-700">
                    {course.course_code}
                  </span>

                  <BookOpen className="h-5 w-5 text-slate-400" />
                </div>

                <h3 className="mt-3 text-sm font-bold text-slate-900">
                  {course.course_name}
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Faculty: {course.faculty_name}
                </p>

                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <p className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5" />
                    {course.room_number}
                  </p>

                  <p className="flex items-center gap-2">
                    <Clock className="h-3.5 w-3.5" />
                    {course.schedule_time}
                  </p>

                  <p>Semester {course.semester}</p>
                </div>

                {/* Edit and Delete actions */}
                <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => handleEdit(course)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(course)}
                    disabled={deletingCourseId === course.id}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {deletingCourseId === course.id ? 'Deleting...' : 'Delete'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
