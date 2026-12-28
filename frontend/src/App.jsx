import { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import Sidebar from './components/layout/Sidebar'
import TopHeader from './components/layout/TopHeader'
import AttendancePage from './pages/AttendancePage'
import AuthPage from './pages/AuthPage'
import CoursesPage from './pages/CoursesPage'
import DashboardPage from './pages/DashboardPage'
import LiveSessionPage from './pages/LiveSessionPage'
import ReportsPage from './pages/ReportsPage'
import SettingsPage from './pages/SettingsPage'
import StudentsPage from './pages/StudentsPage'
import {
  getCurrentUser,
  getDashboardSummary,
  getHealthStatus,
  getStoredToken,
  logoutUser,
  setUnauthorizedHandler,
} from './services/api'

const PAGE_TITLES = {
  dashboard: {
    title: 'Admin Dashboard',
    subtitle: 'Overview of live attendance, today’s schedule, and system diagnostics',
  },
  'live-session': {
    title: 'Live Classroom Scanner',
    subtitle: 'Webcam face recognition with automatic attendance marking & duplicate guard',
  },
  students: {
    title: 'Students',
    subtitle: 'Register students, capture face samples, and inspect individual histories',
  },
  courses: {
    title: 'Courses & Schedule',
    subtitle: 'Semester courses, lecture rooms, and active session management',
  },
  attendance: {
    title: 'Attendance Logs',
    subtitle: 'Search, filter, update, export CSV, and browse daily rosters',
  },
  reports: {
    title: 'Monthly Reports',
    subtitle: 'Monthly percentages, low-attendance alerts, and CSV compliance exports',
  },
  settings: {
    title: 'Settings & Diagnostics',
    subtitle: 'OpenCV model retraining, stack health, and viva quick reference',
  },
}

const VALID_PAGES = Object.keys(PAGE_TITLES)

function getInitialPage() {
  const hash = window.location.hash.replace(/^#/, '').trim()
  return VALID_PAGES.includes(hash) ? hash : 'dashboard'
}

export default function App() {
  const [user, setUser] = useState(null)
  const [authChecking, setAuthChecking] = useState(true)

  const [activePage, setActivePage] = useState(getInitialPage)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const [health, setHealth] = useState(null)
  const [healthLoading, setHealthLoading] = useState(true)
  const [healthError, setHealthError] = useState('')

  const [dashboard, setDashboard] = useState(null)
  const [dashboardLoading, setDashboardLoading] = useState(false)
  const [dashboardError, setDashboardError] = useState('')

  const navigateTo = useCallback((pageId) => {
    const next = VALID_PAGES.includes(pageId) ? pageId : 'dashboard'
    setActivePage(next)
    window.history.replaceState(null, '', `#${next}`)
  }, [])

  // Handle session expiration / 401 globally
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null)
      setDashboard(null)
    })
  }, [])

  // Verify existing token on load
  useEffect(() => {
    let active = true
    const token = getStoredToken()
    if (!token) {
      setAuthChecking(false)
      return () => {
        active = false
      }
    }
    getCurrentUser()
      .then((res) => {
        if (active) setUser(res.user)
      })
      .catch(() => {
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setAuthChecking(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const handleHashChange = () => {
      setActivePage(getInitialPage())
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  const fetchHealth = useCallback(async () => {
    setHealthLoading(true)
    setHealthError('')
    try {
      const result = await getHealthStatus()
      setHealth(result)
    } catch (err) {
      setHealth(null)
      setHealthError(err.message || 'Could not reach Flask server')
    } finally {
      setHealthLoading(false)
    }
  }, [])

  const fetchDashboard = useCallback(
    async (search = '', status = 'all') => {
      if (!user) return
      setDashboardLoading(true)
      setDashboardError('')
      try {
        const result = await getDashboardSummary({ search, status })
        setDashboard(result)
      } catch (err) {
        setDashboardError(err.message || 'Could not load dashboard summary')
      } finally {
        setDashboardLoading(false)
      }
    },
    [user]
  )

  useEffect(() => {
    fetchHealth()
  }, [fetchHealth])

  useEffect(() => {
    if (!user) return
    const timer = setTimeout(() => {
      fetchDashboard(searchQuery, statusFilter)
    }, 150)
    return () => clearTimeout(timer)
  }, [user, searchQuery, statusFilter, fetchDashboard])

  const handleRefresh = useCallback(() => {
    fetchHealth()
    if (user) {
      fetchDashboard(searchQuery, statusFilter)
    }
  }, [fetchHealth, fetchDashboard, user, searchQuery, statusFilter])

  const handleAuthenticated = (authenticatedUser) => {
    setUser(authenticatedUser)
    fetchHealth()
  }

  const handleLogout = async () => {
    await logoutUser()
    setUser(null)
    setDashboard(null)
    setSearchQuery('')
    setStatusFilter('all')
    navigateTo('dashboard')
  }

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-slate-600">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          Loading FaceAttend…
        </div>
      </div>
    )
  }

  if (!user) {
    return <AuthPage onAuthenticated={handleAuthenticated} />
  }

  const pageMeta = PAGE_TITLES[activePage] || PAGE_TITLES.dashboard
  const apiConnected = health?.status === 'ok' && health?.database?.connected

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <Sidebar
        activePage={activePage}
        onSelectPage={navigateTo}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        apiConnected={apiConnected}
        user={user}
        onLogout={handleLogout}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader
          title={pageMeta.title}
          subtitle={pageMeta.subtitle}
          onOpenSidebar={() => setSidebarOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          healthStatus={health}
          healthLoading={healthLoading}
          onRefresh={handleRefresh}
          showSearch={activePage === 'dashboard'}
          user={user}
          onLogout={handleLogout}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activePage === 'dashboard' && (
            <DashboardPage
              dashboard={dashboard}
              dashboardLoading={dashboardLoading}
              dashboardError={dashboardError}
              health={health}
              healthLoading={healthLoading}
              healthError={healthError}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onNavigate={navigateTo}
            />
          )}
          {activePage === 'live-session' && (
            <LiveSessionPage onAttendanceChanged={handleRefresh} />
          )}
          {activePage === 'students' && (
            <StudentsPage onStudentsChanged={handleRefresh} />
          )}
          {activePage === 'courses' && (
            <CoursesPage onUpdated={handleRefresh} />
          )}
          {activePage === 'attendance' && (
            <AttendancePage onAttendanceChanged={handleRefresh} />
          )}
          {activePage === 'reports' && <ReportsPage />}
          {activePage === 'settings' && (
            <SettingsPage health={health} onRefresh={handleRefresh} />
          )}
        </main>
      </div>
    </div>
  )
}
