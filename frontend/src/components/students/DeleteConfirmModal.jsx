import { useEffect } from 'react'
import { Loader2, Trash2, X } from 'lucide-react'

export default function DeleteConfirmModal({
  student,
  deleting = false,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!student) return
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !deleting) onCancel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [student, deleting, onCancel])

  if (!student) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={() => !deleting && onCancel()}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <Trash2 className="h-5 w-5" />
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label="Close delete dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <h2 id="delete-modal-title" className="mt-4 font-display text-lg font-bold text-slate-900">
          Delete Student Record?
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          This will permanently remove{' '}
          <span className="font-semibold text-slate-900">{student.full_name}</span>{' '}
          (<span className="font-mono text-xs font-semibold text-slate-800">{student.roll_number}</span>)
          and any linked attendance records from the SQLite database.
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            id="cancel-delete-student-btn"
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="h-9 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            id="confirm-delete-student-btn"
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-rose-600 px-4 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60"
          >
            {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Delete Student
          </button>
        </div>
      </div>
    </div>
  )
}
