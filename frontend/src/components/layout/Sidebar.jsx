import {
  LayoutDashboard,
  Camera,
  Users,
  BookOpen,
  ClipboardCheck,
  BarChart3,
  Settings,
  ScanFace,
  LogOut,
  X,
} from 'lucide-react'

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'live-session', label: 'Live Classroom', icon: Camera },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'courses', label: 'Courses & Schedule', icon: BookOpen },
  { id: 'attendance', label: 'Attendance Logs', icon: ClipboardCheck },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export default function Sidebar({
  activePage,
  onSelectPage,
  isOpen,
  onClose,
  apiConnected,
  user,
  onLogout,
}) {
  const handleSelect = (id) => {
    onSelectPage(id)
    onClose()
  }

  return (
    <>
      {/* Mobile overlay backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/35 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Primary navigation"
      >
        {/* Brand header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white shadow-sm">
              <ScanFace className="h-5 w-5" strokeWidth={2} />
            </div>
            <div>
              <p className="font-display text-sm font-bold leading-tight text-slate-900">
                FaceAttend
              </p>
              <p className="text-[11px] font-medium text-slate-500">Campus Attendance</p>
            </div>
          </div>

          <button
            id="close-sidebar-btn"
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Workspace
          </p>
          <ul className="space-y-1">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = activePage === id
              return (
                <li key={id}>
                  <button
                    id={`nav-${id}`}
                    type="button"
                    onClick={() => handleSelect(id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-slate-900 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`h-[18px] w-[18px] ${
                          isActive ? 'text-white' : 'text-slate-400'
                        }`}
                        strokeWidth={1.9}
                      />
                      <span>{label}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        {/* Bottom environment + user summary */}
        <div className="space-y-3 border-t border-slate-200/80 p-4">
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">System Status</span>
              <span
                className={`h-2 w-2 rounded-full ${
                  apiConnected ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                aria-hidden="true"
              />
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              {apiConnected
                ? 'Flask API, SQLite & OpenCV ready.'
                : 'Connecting to Flask backend…'}
            </p>
          </div>

          {user && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-white px-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900">{user.full_name}</p>
                <p className="truncate text-[10px] font-medium text-slate-500 capitalize">
                  {user.role} · {user.department}
                </p>
              </div>
              <button
                id="sidebar-logout-btn"
                type="button"
                onClick={onLogout}
                title="Logout"
                className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                aria-label="Logout"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  )
}
