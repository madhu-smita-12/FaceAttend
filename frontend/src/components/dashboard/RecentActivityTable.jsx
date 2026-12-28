import { Search } from 'lucide-react'
import StatusBadge from '../common/StatusBadge'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'present', label: 'Present' },
  { id: 'late', label: 'Late' },
  { id: 'absent', label: 'Absent' },
]

export default function RecentActivityTable({
  records = [],
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchChange,
  loading,
}) {
  return (
    <section
      className="overflow-hidden rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      aria-labelledby="recent-activity-heading"
    >
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <h2 id="recent-activity-heading" className="font-display text-base font-bold text-slate-900">
            Recent Attendance Records
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Live SQLite entries with date, time, recognition method, and filtering
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative md:hidden">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="table-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter records…"
              className="h-8 w-44 rounded-lg border border-slate-200 bg-slate-50 pr-2.5 pl-8 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div
            className="inline-flex rounded-lg bg-slate-100 p-0.5"
            role="tablist"
            aria-label="Filter attendance by status"
          >
            {FILTERS.map((f) => {
              const active = statusFilter === f.id
              return (
                <button
                  key={f.id}
                  id={`filter-status-${f.id}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onStatusFilterChange(f.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              <th className="px-4 py-3 sm:px-5">Student</th>
              <th className="px-3 py-3">Roll No.</th>
              <th className="px-3 py-3">Course</th>
              <th className="px-3 py-3">Room</th>
              <th className="px-3 py-3">Date &amp; Time</th>
              <th className="px-3 py-3">Method</th>
              <th className="px-4 py-3 text-right sm:px-5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && records.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-10 text-center text-xs text-slate-500">
                  Loading records from Flask API…
                </td>
              </tr>
            ) : records.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-10 text-center text-sm text-slate-500">
                  No attendance records match the current filter.
                </td>
              </tr>
            ) : (
              records.map((row) => (
                <tr key={row.id} className="transition-colors hover:bg-slate-50/70">
                  <td className="px-4 py-3.5 font-medium text-slate-900 whitespace-nowrap sm:px-5">
                    {row.student_name}
                  </td>
                  <td className="px-3 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap">
                    {row.roll_number}
                  </td>
                  <td className="px-3 py-3.5 whitespace-nowrap">
                    <span className="font-medium text-slate-800">{row.course_code}</span>
                    <span className="ml-1.5 hidden text-xs text-slate-500 2xl:inline">
                      {row.course_name}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                    {row.room_number}
                  </td>
                  <td className="px-3 py-3.5 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {row.attendance_date ? `${row.attendance_date} · ${row.marked_time || ''}` : row.marked_at}
                  </td>
                  <td className="px-3 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                    {row.method}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap sm:px-5">
                    <StatusBadge variant={row.status} showDot />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
