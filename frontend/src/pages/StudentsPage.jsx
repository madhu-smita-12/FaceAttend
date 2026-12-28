import { useCallback, useEffect, useState } from 'react'
import {
  Camera,
  GraduationCap,
  History,
  Pencil,
  Plus,
  RefreshCw,
  ScanFace,
  Search,
  Trash2,
  Users,
} from 'lucide-react'
import AlertBanner from '../components/common/AlertBanner'
import StatCard from '../components/common/StatCard'
import StatusBadge from '../components/common/StatusBadge'
import DeleteConfirmModal from '../components/students/DeleteConfirmModal'
import FaceCaptureModal from '../components/students/FaceCaptureModal'
import StudentFormModal from '../components/students/StudentFormModal'
import StudentHistoryModal from '../components/students/StudentHistoryModal'
import {
  createStudent,
  deleteStudent,
  getStudents,
  updateStudent,
} from '../services/api'

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')
}

export default function StudentsPage({ onStudentsChanged }) {
  const [students, setStudents] = useState([])
  const [totalRegistered, setTotalRegistered] = useState(0)
  const [filterMeta, setFilterMeta] = useState({
    departments: [],
    semesters: [],
    sections: [],
  })

  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [semesterFilter, setSemesterFilter] = useState('all')
  const [sectionFilter, setSectionFilter] = useState('all')

  const [loading, setLoading] = useState(true)
  const [feedback, setFeedback] = useState(null)

  const [modalState, setModalState] = useState({
    open: false,
    mode: 'create',
    student: null,
    key: 0,
  })
  const [studentToDelete, setStudentToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [faceStudent, setFaceStudent] = useState(null)
  const [historyStudent, setHistoryStudent] = useState(null)

  const loadStudents = useCallback(async (queryParams) => {
    setLoading(true)
    try {
      const data = await getStudents(queryParams)
      setStudents(data.students || [])
      setTotalRegistered(data.total_registered ?? data.total ?? 0)
      setFilterMeta(
        data.filters || { departments: [], semesters: [], sections: [] }
      )
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to load students from SQLite database.',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      loadStudents({
        search,
        department: departmentFilter,
        semester: semesterFilter,
        section: sectionFilter,
      })
    }, 150)
    return () => clearTimeout(timer)
  }, [search, departmentFilter, semesterFilter, sectionFilter, loadStudents])

  const refreshCurrent = useCallback(() => {
    loadStudents({
      search,
      department: departmentFilter,
      semester: semesterFilter,
      section: sectionFilter,
    })
  }, [search, departmentFilter, semesterFilter, sectionFilter, loadStudents])

  const openCreateModal = () => {
    setModalState((prev) => ({
      open: true,
      mode: 'create',
      student: null,
      key: prev.key + 1,
    }))
  }

  const openEditModal = (student) => {
    setModalState((prev) => ({
      open: true,
      mode: 'edit',
      student,
      key: prev.key + 1,
    }))
  }

  const closeFormModal = () => {
    setModalState((prev) => ({ ...prev, open: false }))
  }

  const handleFormSubmit = async (payload) => {
    if (modalState.mode === 'edit' && modalState.student) {
      const res = await updateStudent(modalState.student.id, payload)
      setFeedback({ type: 'success', message: res.message })
    } else {
      const res = await createStudent(payload)
      setFeedback({ type: 'success', message: res.message })
    }

    closeFormModal()
    refreshCurrent()
    onStudentsChanged?.()
  }

  const handleConfirmDelete = async () => {
    if (!studentToDelete) return
    setDeleting(true)
    try {
      const res = await deleteStudent(studentToDelete.id)
      setFeedback({ type: 'success', message: res.message })
      setStudentToDelete(null)
      refreshCurrent()
      onStudentsChanged?.()
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to delete student record.',
      })
      setStudentToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  const hasActiveFilters =
    Boolean(search.trim()) ||
    departmentFilter !== 'all' ||
    semesterFilter !== 'all' ||
    sectionFilter !== 'all'

  const clearFilters = () => {
    setSearch('')
    setDepartmentFilter('all')
    setSemesterFilter('all')
    setSectionFilter('all')
  }

  const faceReadyCount = students.filter((s) => s.face_registered).length

  return (
    <div className="space-y-6">
      {feedback && (
        <AlertBanner
          type={feedback.type}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
        />
      )}

      {/* Live SQLite summary cards */}
      <section aria-label="Student directory metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Registered Students"
          value={totalRegistered}
          helper={
            hasActiveFilters
              ? `${students.length} matching current filters`
              : 'Persisted in SQLite database'
          }
          icon={Users}
          tone="brand"
        />
        <StatCard
          label="Departments"
          value={filterMeta.departments.length}
          helper={
            filterMeta.semesters.length > 0
              ? `Across semesters ${filterMeta.semesters.join(', ')}`
              : 'No departments registered yet'
          }
          icon={GraduationCap}
          tone="default"
        />
        <StatCard
          label="Face Profiles Ready"
          value={`${faceReadyCount} / ${students.length}`}
          helper="OpenCV LBPH face samples enrolled"
          icon={ScanFace}
          tone={faceReadyCount > 0 ? 'success' : 'warning'}
        />
      </section>

      {/* Main directory panel */}
      <section
        className="overflow-hidden rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        aria-labelledby="students-directory-heading"
      >
        <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2
              id="students-directory-heading"
              className="font-display text-base font-bold text-slate-900"
            >
              Registered Students
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Manage records, enroll webcam face samples, and view individual attendance histories
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              id="refresh-students-btn"
              type="button"
              onClick={refreshCurrent}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              id="add-student-btn"
              type="button"
              onClick={openCreateModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              Register Student
            </button>
          </div>
        </div>

        {/* Search & filter controls */}
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/60 px-5 py-3.5 sm:px-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative w-full xl:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="student-search-input"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or roll number…"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              id="filter-department-select"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter by department"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">All Departments</option>
              {filterMeta.departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            <select
              id="filter-semester-select"
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              aria-label="Filter by semester"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">All Semesters</option>
              {filterMeta.semesters.map((sem) => (
                <option key={sem} value={String(sem)}>
                  Sem {sem}
                </option>
              ))}
            </select>

            <select
              id="filter-section-select"
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              aria-label="Filter by section"
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="all">All Sections</option>
              {filterMeta.sections.map((sec) => (
                <option key={sec} value={sec}>
                  Sec {sec}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                id="clear-student-filters-btn"
                type="button"
                onClick={clearFilters}
                className="h-9 px-2 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <th className="px-5 py-3 sm:px-6">Student &amp; Email</th>
                <th className="px-3 py-3">Roll No.</th>
                <th className="px-3 py-3">Department</th>
                <th className="px-3 py-3">Sem / Sec</th>
                <th className="px-3 py-3">Face Profile</th>
                <th className="px-5 py-3 text-right sm:px-6">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && students.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-xs text-slate-500">
                    Loading registered students from SQLite…
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-14 text-center">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
                      <Users className="h-5 w-5" />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-slate-900">
                      {hasActiveFilters
                        ? 'No matching students found'
                        : 'No students registered yet'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {hasActiveFilters
                        ? 'Try a different name, roll number, or filter.'
                        : 'Click "Register Student" to add your first student to SQLite.'}
                    </p>
                    <div className="mt-4">
                      {hasActiveFilters ? (
                        <button
                          type="button"
                          onClick={clearFilters}
                          className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Reset Filters
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={openCreateModal}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Register Student
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr
                    key={student.id}
                    className="transition-colors hover:bg-slate-50/75"
                  >
                    <td className="px-5 py-3.5 sm:px-6">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                          {getInitials(student.full_name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">
                            {student.full_name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {student.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                        {student.roll_number}
                      </span>
                    </td>
                    <td className="px-3 py-3.5 text-xs font-medium text-slate-700">
                      {student.department}
                    </td>
                    <td className="px-3 py-3.5 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      Sem {student.semester} · <span className="font-semibold">{student.section}</span>
                    </td>
                    <td className="px-3 py-3.5 whitespace-nowrap">
                      <StatusBadge
                        variant={student.face_registered ? 'online' : 'pending'}
                        label={
                          student.face_registered
                            ? `Enrolled (${student.face_sample_count || 1})`
                            : 'Pending'
                        }
                        showDot
                      />
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap sm:px-6">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          id={`face-student-${student.id}`}
                          type="button"
                          onClick={() => setFaceStudent(student)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-100"
                          title={`Register face for ${student.full_name}`}
                        >
                          <Camera className="h-3.5 w-3.5" />
                          <span>Face</span>
                        </button>
                        <button
                          id={`history-student-${student.id}`}
                          type="button"
                          onClick={() => setHistoryStudent(student)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                          title={`Attendance history for ${student.full_name}`}
                        >
                          <History className="h-3.5 w-3.5" />
                          <span className="hidden xl:inline">History</span>
                        </button>
                        <button
                          id={`edit-student-${student.id}`}
                          type="button"
                          onClick={() => openEditModal(student)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                          aria-label={`Edit ${student.full_name}`}
                          title={`Edit ${student.full_name}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          id={`delete-student-${student.id}`}
                          type="button"
                          onClick={() => setStudentToDelete(student)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
                          aria-label={`Delete ${student.full_name}`}
                          title={`Delete ${student.full_name}`}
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

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-xs text-slate-500 sm:px-6">
          <span className="tabular-nums">
            Showing <strong className="font-semibold text-slate-700">{students.length}</strong> of{' '}
            <strong className="font-semibold text-slate-700">{totalRegistered}</strong> registered
            students
          </span>
          <span>Live SQLite persistence + OpenCV face profiles</span>
        </div>
      </section>

      <StudentFormModal
        key={modalState.key}
        isOpen={modalState.open}
        mode={modalState.mode}
        initialStudent={modalState.student}
        onClose={closeFormModal}
        onSubmit={handleFormSubmit}
      />

      <DeleteConfirmModal
        student={studentToDelete}
        deleting={deleting}
        onCancel={() => !deleting && setStudentToDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      <FaceCaptureModal
        student={faceStudent}
        onClose={() => setFaceStudent(null)}
        onUpdated={() => {
          refreshCurrent()
          onStudentsChanged?.()
        }}
      />

      <StudentHistoryModal
        student={historyStudent}
        onClose={() => setHistoryStudent(null)}
      />
    </div>
  )
}
