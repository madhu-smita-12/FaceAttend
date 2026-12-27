import { useCallback, useEffect, useState } from 'react'
import Sidebar from './components/layout/Sidebar'
import TopHeader from './components/layout/TopHeader'
import DashboardPage from './pages/DashboardPage'
import PlaceholderPage from './pages/PlaceholderPage'
import StudentsPage from './pages/StudentsPage'
import { getDashboardSummary, getHealthStatus } from './services/api'

const PAGE_TITLES = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Overview of classroom attendance, schedule, and backend status',
  },
  'live-session': {
    title: 'Live Classroom',
    subtitle: 'Camera ingestion and face recognition workspace (Phase 2)',
  },
  students: {
    title: 'Students',
    subtitle: 'Register, search, edit, and manage student records in SQLite',
  },
  courses: {
    title: 'Courses & Schedule',
    subtitle: 'Semester subjects, rooms, and lecture timetable',
  },
  attendance: {
    title: 'Attendance Logs',
    subtitle: 'Session-by-session attendance history and verification',
  },
  reports: {
    title: 'Reports',
    subtitle: 'Department summaries and compliance exports',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Stack architecture and environment overview',
  },
}

const VALID_PAGES = Object.keys(PAGE_TITLES)

function getInitialPage() {
  const hash = window.location.hash.replace(/^#/, '').trim()
  return VALID_PAGES.includes(hash) ? hash : 'dashboard'
}

export default function App() {
  const [activePage, setActivePage] = useState(getInitialPage)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const [health, setHealth] = useState(null)
  const [healthLoading, setHealthLoading] = useState(true)
  const [healthError, setHealthError] = useState('')

  const [dashboard, setDashboard] = useState(null)
  const [dashboardLoading, setDashboardLoading] = useState(true)
  const [dashboardError, setDashboardError] = useState('')

  const navigateTo = useCallback((pageId) => {
    const next = VALID_PAGES.includes(pageId) ? pageId : 'dashboard'
    setActivePage(next)
    window.history.replaceState(null, '', `#${next}`)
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

  const fetchDashboard = useCallback(async (search = '', status = 'all') => {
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
  }, [])

  useEffect(() => {
    let active = true
    getHealthStatus()
      .then((result) => {
        if (active) {
          setHealth(result)
          setHealthError('')
        }
      })
      .catch((err) => {
        if (active) {
          setHealth(null)
          setHealthError(err.message || 'Could not reach Flask server')
        }
      })
      .finally(() => {
        if (active) setHealthLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDashboard(searchQuery, statusFilter)
    }, 150)
    return () => clearTimeout(timer)
  }, [searchQuery, statusFilter, fetchDashboard])

  const handleRefresh = () => {
    fetchHealth()
    fetchDashboard(searchQuery, statusFilter)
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
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activePage === 'dashboard' ? (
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
          ) : activePage === 'students' ? (
            <StudentsPage onStudentsChanged={handleRefresh} />
          ) : (
            <PlaceholderPage
              pageId={activePage}
              onBackToDashboard={() => navigateTo('dashboard')}
            />
          )}
        </main>
      </div>
    </div>
  )
}
