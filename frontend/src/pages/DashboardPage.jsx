import { BookOpen, CalendarCheck2, CheckCircle2, Users } from 'lucide-react'
import StatCard from '../components/common/StatCard'
import AttendanceTrendChart from '../components/dashboard/AttendanceTrendChart'
import LiveSessionPanel from '../components/dashboard/LiveSessionPanel'
import TodayScheduleList from '../components/dashboard/TodayScheduleList'
import RecentActivityTable from '../components/dashboard/RecentActivityTable'
import SystemHealthCard from '../components/dashboard/SystemHealthCard'

export default function DashboardPage({
  dashboard,
  dashboardLoading,
  dashboardError,
  health,
  healthLoading,
  healthError,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onNavigate,
}) {
  const kpis = dashboard?.kpis

  return (
    <div className="space-y-6">
      {/* Live system notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200/70 bg-blue-50/60 px-4 py-3 text-xs text-blue-900">
        <p>
          <span className="font-semibold">
            {dashboard?.is_sample_data ? 'Ready for first scan:' : 'Live data active:'}
          </span>{' '}
          {dashboard?.is_sample_data
            ? 'Register students, capture face samples, and start webcam scanning to log attendance automatically.'
            : `Showing real-time SQLite attendance metrics for ${dashboard?.today_date || 'today'}.`}
        </p>
        <button
          id="open-live-classroom-btn"
          type="button"
          onClick={() => onNavigate('live-session')}
          className="font-semibold text-blue-700 hover:underline whitespace-nowrap"
        >
          Open Live Classroom →
        </button>
      </div>

      {dashboardError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          Failed to load dashboard data from <code className="font-mono">/api/dashboard/summary</code>: {dashboardError}
        </div>
      )}

      {/* KPI Row */}
      <section aria-label="Key attendance metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Attendance Rate"
          value={kpis ? `${kpis.attendance_rate}%` : '—'}
          helper={
            kpis
              ? `${kpis.present_today + kpis.late_today} of ${kpis.expected_today} active seats marked`
              : 'Loading from SQLite…'
          }
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          label="Present Today"
          value={kpis ? `${kpis.present_today}` : '—'}
          helper={kpis ? `${kpis.late_today} late arrivals recorded` : 'Loading from SQLite…'}
          icon={Users}
          tone="brand"
        />
        <StatCard
          label="Active Classes"
          value={kpis ? `${kpis.active_classes}` : '—'}
          helper={kpis ? `${kpis.total_courses} total courses scheduled` : 'Loading from SQLite…'}
          icon={CalendarCheck2}
          tone="warning"
        />
        <StatCard
          label="Registered Students"
          value={kpis ? `${kpis.total_students ?? kpis.total_enrolled_seats}` : '—'}
          helper={
            kpis
              ? `${kpis.face_profiles_ready} / ${kpis.sample_students_in_db} face profiles enrolled`
              : 'Loading from SQLite…'
          }
          icon={BookOpen}
          tone="default"
        />
      </section>

      {/* Primary analytics & camera preview */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <AttendanceTrendChart data={dashboard?.weekly_trend || []} />
        </div>
        <div className="xl:col-span-5">
          <LiveSessionPanel
            session={dashboard?.active_session}
            onOpenLivePage={() => onNavigate('live-session')}
          />
        </div>
      </div>

      {/* Schedule & System health */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-8">
          <TodayScheduleList sessions={dashboard?.today_sessions || []} />
        </div>
        <div className="xl:col-span-4">
          <SystemHealthCard
            health={health}
            loading={healthLoading}
            error={healthError}
          />
        </div>
      </div>

      {/* Recent attendance records table */}
      <RecentActivityTable
        records={dashboard?.recent_activity || []}
        statusFilter={statusFilter}
        onStatusFilterChange={onStatusFilterChange}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        loading={dashboardLoading}
      />
    </div>
  )
}
