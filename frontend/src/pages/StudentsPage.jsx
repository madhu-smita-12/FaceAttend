
import { useCallback, useEffect, useState } from 'react'
import {
  Camera,
  History,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from 'lucide-react'

import AlertBanner from '../components/common/AlertBanner'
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
        data.filters || {
          departments: [],
          semesters: [],
          sections: [],
        }
      )
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Unable to load student records.',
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
  }, [
    search,
    departmentFilter,
    semesterFilter,
    sectionFilter,
    loadStudents,
  ])

  const refreshCurrent = useCallback(() => {
    loadStudents({
      search,
      department: departmentFilter,
      semester: semesterFilter,
      section: sectionFilter,
    })
  }, [
    search,
    departmentFilter,
    semesterFilter,
    sectionFilter,
    loadStudents,
  ])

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
    setModalState((prev) => ({
      ...prev,
      open: false,
    }))
  }

  const handleFormSubmit = async (payload) => {
    try {
      let res

      if (modalState.mode === 'edit' && modalState.student) {
        res = await updateStudent(modalState.student.id, payload)
      } else {
        res = await createStudent(payload)
      }

      setFeedback({
        type: 'success',
        message: res.message || 'Student details saved successfully.',
      })

      closeFormModal()
      refreshCurrent()
      onStudentsChanged?.()
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Unable to save student details.',
      })
    }
  }

  const handleConfirmDelete = async () => {
    if (!studentToDelete) return

    setDeleting(true)

    try {
      const res = await deleteStudent(studentToDelete.id)

      setFeedback({
        type: 'success',
        message: res.message || 'Student deleted successfully.',
      })

      setStudentToDelete(null)
      refreshCurrent()
      onStudentsChanged?.()
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.message || 'Unable to delete student.',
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
          <h2 className="text-xl font-semibold text-slate-800">
            Students
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Add and manage student information.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-700"
        >
          <Plus className="h-4 w-4" />
          Add Student
        </button>
      </div>

      {/* Student count */}
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
          <Users className="h-5 w-5" />
        </div>

        <div>
          <p className="text-sm text-slate-500">
            Total Registered Students
          </p>

          <p className="text-xl font-semibold text-slate-800">
            {loading ? '...' : totalRegistered}
          </p>
        </div>
      </div>

      {/* Student list */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">

        <div className="border-b border-slate-200 p-4">
          <h3 className="font-semibold text-slate-800">
            Student List
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            View and manage registered students.
          </p>
        </div>

        {/* Search and filters */}
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/50 p-4 lg:flex-row">

          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or roll number"
              className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="all">All Departments</option>
            {filterMeta.departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="all">All Semesters</option>
            {filterMeta.semesters.map((sem) => (
              <option key={sem} value={String(sem)}>
                Semester {sem}
              </option>
            ))}
          </select>

          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          >
            <option value="all">All Sections</option>
            {filterMeta.sections.map((sec) => (
              <option key={sec} value={sec}>
                Section {sec}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-sm font-medium text-blue-600 hover:underline"
            >
              Clear Filters
            </button>
          )}
        </div>

        {/* Student table */}
        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Student</th>
                <th className="px-3 py-3 font-medium">Roll Number</th>
                <th className="px-3 py-3 font-medium">Department</th>
                <th className="px-3 py-3 font-medium">Semester</th>
                <th className="px-3 py-3 font-medium">Face Status</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">

              {loading && students.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    Loading students...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <Users className="mx-auto mb-2 h-8 w-8 text-slate-300" />

                    <p className="font-medium text-slate-700">
                      No students found
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Add a student to get started.
                    </p>

                    <button
                      type="button"
                      onClick={hasActiveFilters ? clearFilters : openCreateModal}
                      className="mt-3 text-sm font-medium text-blue-600 hover:underline"
                    >
                      {hasActiveFilters ? 'Clear filters' : 'Add Student'}
                    </button>
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr
                    key={student.id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700">
                          {getInitials(student.full_name)}
                        </div>

                        <div>
                          <p className="font-medium text-slate-800">
                            {student.full_name}
                          </p>

                          <p className="text-xs text-slate-500">
                            {student.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-3 text-slate-600">
                      {student.roll_number}
                    </td>

                    <td className="px-3 py-3 text-slate-600">
                      {student.department}
                    </td>

                    <td className="px-3 py-3 text-slate-600">
                      {student.semester} / {student.section}
                    </td>

                    <td className="px-3 py-3">
                      <StatusBadge
                        variant={student.face_registered ? 'online' : 'pending'}
                        label={student.face_registered ? 'Registered' : 'Pending'}
                        showDot
                      />
                    </td>

                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">

                        <button
                          type="button"
                          onClick={() => setFaceStudent(student)}
                          title="Register face"
                          className="rounded-lg border border-blue-200 p-2 text-blue-600 hover:bg-blue-50"
                        >
                          <Camera className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setHistoryStudent(student)}
                          title="Attendance history"
                          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                        >
                          <History className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(student)}
                          title="Edit student"
                          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setStudentToDelete(student)}
                          title="Delete student"
                          className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>

                      </div>
                    </td>
                  </tr>
                ))
              )}

            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          Showing {students.length} of {totalRegistered} students
        </div>

      </section>

      {/* Modals */}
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
          setFaceStudent(null)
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
