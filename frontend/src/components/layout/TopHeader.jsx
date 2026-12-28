import { LogOut, Menu, RefreshCw, Search } from 'lucide-react'
import StatusBadge from '../common/StatusBadge'

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'FA'
}

export default function TopHeader({
  title,
  subtitle,
  onOpenSidebar,
  searchQuery,
  onSearchChange,
  healthStatus,
  healthLoading,
  onRefresh,
  showSearch = true,
  user,
  onLogout,
}) {
  const isConnected = healthStatus?.status === 'ok' && healthStatus?.database?.connected

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            id="open-sidebar-btn"
            type="button"
            onClick={onOpenSidebar}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-bold text-slate-900 sm:text-xl">
              {title}
            </h1>
            {subtitle && (
              <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {showSearch && (
            <div className="relative hidden md:block">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="global-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search student or course…"
                className="h-9 w-56 rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/15 lg:w-64"
              />
            </div>
          )}

          <div className="hidden sm:block">
            <StatusBadge
              variant={healthLoading ? 'pending' : isConnected ? 'online' : 'offline'}
              label={healthLoading ? 'Checking API…' : isConnected ? 'API & SQLite Live' : 'Backend Offline'}
              showDot
            />
          </div>

          <button
            id="refresh-dashboard-btn"
            type="button"
            onClick={onRefresh}
            disabled={healthLoading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60"
            title="Refresh backend status and data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {onLogout && (
            <button
              id="header-logout-btn"
              type="button"
              onClick={onLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Logout</span>
            </button>
          )}

          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white"
            title={user ? `${user.full_name} (${user.role})` : 'Faculty Administrator'}
            aria-label={user?.full_name || 'Faculty Administrator'}
          >
            {getInitials(user?.full_name)}
          </div>
        </div>
      </div>
    </header>
  )
}
