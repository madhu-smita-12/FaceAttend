import { useEffect, useState } from 'react'
import { Loader2, X } from 'lucide-react'
import AlertBanner from '../common/AlertBanner'

const DEPARTMENT_OPTIONS = [
  'Computer Science',
  'Information Technology',
  'Artificial Intelligence & Data Science',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
]

const SEMESTER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8]
const SECTION_SUGGESTIONS = ['A', 'B', 'C', 'D']

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
const ROLL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9/_-]{1,29}$/
const SECTION_PATTERN = /^[A-Za-z0-9]{1,10}$/

function getInitialValues(student) {
  return {
    full_name: student?.full_name || '',
    roll_number: student?.roll_number || '',
    email: student?.email || '',
    department: student?.department || '',
    semester: student?.semester ? String(student.semester) : '',
    section: student?.section || '',
  }
}

function validateForm(values) {
  const errors = {}

  const fullName = values.full_name.trim()
  const rollNumber = values.roll_number.trim()
  const email = values.email.trim()
  const department = values.department.trim()
  const section = values.section.trim()
  const semester = values.semester

  if (!fullName) {
    errors.full_name = 'Student name is required.'
  } else if (fullName.length < 2) {
    errors.full_name = 'Student name must be at least 2 characters.'
  }

  if (!rollNumber) {
    errors.roll_number = 'Roll number is required.'
  } else if (!ROLL_PATTERN.test(rollNumber)) {
    errors.roll_number = 'Use 2–30 characters (letters, numbers, -, _, or /).'
  }

  if (!email) {
    errors.email = 'Email address is required.'
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address.'
  }

  if (!department) {
    errors.department = 'Department is required.'
  }

  if (!semester) {
    errors.semester = 'Semester is required.'
  } else {
    const semNum = Number(semester)
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
      errors.semester = 'Semester must be between 1 and 8.'
    }
  }

  if (!section) {
    errors.section = 'Section is required.'
  } else if (!SECTION_PATTERN.test(section)) {
    errors.section = 'Use 1–10 letters or numbers (e.g., A, B, C).'
  }

  return errors
}

export default function StudentFormModal({
  isOpen,
  mode = 'create',
  initialStudent = null,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(() => getInitialValues(initialStudent))
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose, submitting])

  if (!isOpen) return null

  const isEdit = mode === 'edit'

  const handleChange = (field) => (event) => {
    const value = event.target.value
    setForm((prev) => ({ ...prev, [field]: value }))
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
    if (formError) setFormError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const clientErrors = validateForm(form)
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors)
      setFormError('Please correct the highlighted fields before submitting.')
      return
    }

    setSubmitting(true)
    setFormError('')
    setFieldErrors({})

    try {
      await onSubmit({
        full_name: form.full_name.trim(),
        roll_number: form.roll_number.trim().toUpperCase(),
        email: form.email.trim().toLowerCase(),
        department: form.department.trim(),
        semester: Number(form.semester),
        section: form.section.trim().toUpperCase(),
      })
    } catch (err) {
      setFormError(err.message || 'Unable to save student record.')
      if (err.fieldErrors && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const inputClass = (field) =>
    `mt-1.5 block h-10 w-full rounded-lg border px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
      fieldErrors[field]
        ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/15'
        : 'border-slate-200 bg-white focus:border-blue-500 focus:ring-blue-500/15'
    }`

  // Keep any non-standard existing department selectable during edit
  const availableDepartments =
    form.department && !DEPARTMENT_OPTIONS.includes(form.department)
      ? [form.department, ...DEPARTMENT_OPTIONS]
      : DEPARTMENT_OPTIONS

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={() => !submitting && onClose()}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 id="student-modal-title" className="font-display text-lg font-bold text-slate-900">
              {isEdit ? 'Edit Student Details' : 'Register New Student'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEdit
                ? 'Update student profile details directly in SQLite.'
                : 'Add a student record to SQLite. Roll numbers must be unique.'}
            </p>
          </div>
          <button
            id="close-student-modal-btn"
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 px-6 py-5">
          {formError && (
            <AlertBanner type="error" message={formError} onDismiss={() => setFormError('')} />
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="student-full-name" className="block text-xs font-semibold text-slate-700">
                Student Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="student-full-name"
                type="text"
                value={form.full_name}
                onChange={handleChange('full_name')}
                placeholder="e.g. Siddharth Rao"
                autoComplete="name"
                className={inputClass('full_name')}
              />
              {fieldErrors.full_name && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.full_name}</p>
              )}
            </div>

            <div>
              <label htmlFor="student-roll-number" className="block text-xs font-semibold text-slate-700">
                Roll Number <span className="text-rose-500">*</span>
              </label>
              <input
                id="student-roll-number"
                type="text"
                value={form.roll_number}
                onChange={handleChange('roll_number')}
                placeholder="e.g. CS23-101"
                className={`${inputClass('roll_number')} font-mono uppercase placeholder:font-sans placeholder:normal-case`}
              />
              {fieldErrors.roll_number && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.roll_number}</p>
              )}
            </div>

            <div>
              <label htmlFor="student-email" className="block text-xs font-semibold text-slate-700">
                Email Address <span className="text-rose-500">*</span>
              </label>
              <input
                id="student-email"
                type="email"
                value={form.email}
                onChange={handleChange('email')}
                placeholder="e.g. siddharth.rao@college.edu"
                autoComplete="email"
                className={inputClass('email')}
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.email}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="student-department" className="block text-xs font-semibold text-slate-700">
                Department <span className="text-rose-500">*</span>
              </label>
              <select
                id="student-department"
                value={form.department}
                onChange={handleChange('department')}
                className={inputClass('department')}
              >
                <option value="">Select department…</option>
                {availableDepartments.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
              {fieldErrors.department && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.department}</p>
              )}
            </div>

            <div>
              <label htmlFor="student-semester" className="block text-xs font-semibold text-slate-700">
                Semester <span className="text-rose-500">*</span>
              </label>
              <select
                id="student-semester"
                value={form.semester}
                onChange={handleChange('semester')}
                className={inputClass('semester')}
              >
                <option value="">Select semester…</option>
                {SEMESTER_OPTIONS.map((sem) => (
                  <option key={sem} value={String(sem)}>
                    Semester {sem}
                  </option>
                ))}
              </select>
              {fieldErrors.semester && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.semester}</p>
              )}
            </div>

            <div>
              <label htmlFor="student-section" className="block text-xs font-semibold text-slate-700">
                Section <span className="text-rose-500">*</span>
              </label>
              <input
                id="student-section"
                type="text"
                list="section-suggestions"
                value={form.section}
                onChange={handleChange('section')}
                placeholder="e.g. A"
                maxLength={10}
                className={`${inputClass('section')} uppercase placeholder:normal-case`}
              />
              <datalist id="section-suggestions">
                {SECTION_SUGGESTIONS.map((sec) => (
                  <option key={sec} value={sec} />
                ))}
              </datalist>
              {fieldErrors.section && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.section}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              id="cancel-student-modal-btn"
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              id="submit-student-btn"
              type="submit"
              disabled={submitting}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isEdit ? 'Save Changes' : 'Register Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
