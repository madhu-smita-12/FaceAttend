
import { BookOpen, CalendarCheck2, CheckCircle2, Users } from 'lucide-react'
import StatCard from '../components/common/StatCard'
import TodayScheduleList from '../components/dashboard/TodayScheduleList'
import RecentActivityTable from '../components/dashboard/RecentActivityTable'

export default function DashboardPage({
  dashboard,
  dashboardLoading,
  dashboardError,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onNavigate,
}) {
  const kpis = dashboard?.kpis

  return (
    <div className="space-y-6">

      {/* Welcome Section */}
      <div>
        <h2 className="text-xl font-semibold text-slate-800">
          Welcome to FaceAttend!
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Manage students and track classroom attendance easily.
        </p>
      </div>

      {/* Error Message */}
      {dashboardError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Unable to load attendance data: {dashboardError}
        </div>
      )}

      {/* Attendance Statistics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          label="Attendance Rate"
          value={kpis ? `${kpis.attendance_rate}%` : '—'}
          helper="Today's attendance"
          icon={CheckCircle2}
          tone="success"
        />

        <StatCard
          label="Present Today"
          value={kpis ? `${kpis.present_today}` : '—'}
          helper="Students marked present"
          icon={Users}
          tone="brand"
        />

        <StatCard
          label="Total Classes"
          value={kpis ? `${kpis.total_courses}` : '—'}
          helper="Registered courses"
          icon={CalendarCheck2}
          tone="warning"
        />

        <StatCard
          label="Total Students"
          value={kpis ? `${kpis.total_students ?? kpis.total_enrolled_seats}` : '—'}
          helper="Registered students"
          icon={BookOpen}
          tone="default"
        />

      </section>

      {/* Today's Schedule */}
      <section>
        <TodayScheduleList
          sessions={dashboard?.today_sessions || []}
        />
      </section>

      {/* Recent Attendance */}
      <section>
        <RecentActivityTable
          records={dashboard?.recent_activity || []}
          statusFilter={statusFilter}
          onStatusFilterChange={onStatusFilterChange}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          loading={dashboardLoading}
        />
      </section>

      {/* Open Live Classroom */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => onNavigate('live-session')}
          className="rounded-lg bg-slate-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700"
        >
          Open Live Classroom
        </button>
      </div>

    </div>
  )
}
