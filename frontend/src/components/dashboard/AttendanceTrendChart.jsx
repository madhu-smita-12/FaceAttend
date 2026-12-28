import { useState } from 'react'

export default function AttendanceTrendChart({ data = [] }) {
  const [hoveredDay, setHoveredDay] = useState(null)

  const avgRate =
    data.length > 0
      ? (data.reduce((sum, item) => sum + item.rate, 0) / data.length).toFixed(1)
      : '0.0'

  const activePoint = hoveredDay
    ? data.find((d) => d.day === hoveredDay)
    : data[data.length - 1]

  return (
    <section
      className="flex h-full flex-col rounded-xl border border-slate-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-6"
      aria-labelledby="attendance-trend-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="attendance-trend-heading" className="font-display text-base font-bold text-slate-900">
            Weekly Attendance Trend
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Live SQLite daily attendance across registered students
          </p>
        </div>

        <div className="text-right">
          <p className="font-display text-xl font-bold text-slate-900 tabular-nums">{avgRate}%</p>
          <p className="text-[11px] font-medium text-slate-500">6-day average</p>
        </div>
      </div>

      {/* Selected / hovered day readout */}
      <div className="mt-4 flex min-h-[28px] items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
        {activePoint ? (
          <>
            <span className="font-semibold text-slate-800">{activePoint.day} Summary</span>
            <span className="tabular-nums">
              <strong className="font-semibold text-slate-900">{activePoint.rate}%</strong>
              {activePoint.total > 0 && ` (${activePoint.present} / ${activePoint.total} students)`}
            </span>
          </>
        ) : (
          <span>No attendance trend data available</span>
        )}
      </div>

      {/* Bar chart */}
      <div className="mt-6 flex flex-1 items-end gap-3 pt-2 sm:gap-5" role="img" aria-label="Bar chart showing daily attendance rate percentages">
        {data.map((item) => {
          const isToday = Boolean(item.is_today)
          const isSelected = hoveredDay === item.day
          const clampedHeight = item.marked > 0 ? Math.max(8, Math.min(100, item.rate)) : 4

          return (
            <button
              key={item.date || item.day}
              type="button"
              onMouseEnter={() => setHoveredDay(item.day)}
              onMouseLeave={() => setHoveredDay(null)}
              onFocus={() => setHoveredDay(item.day)}
              onBlur={() => setHoveredDay(null)}
              className="group flex flex-1 flex-col items-center gap-2 focus:outline-none"
            >
              <span
                className={`text-[11px] font-semibold tabular-nums transition-colors ${
                  isSelected || isToday ? 'text-slate-900' : 'text-slate-400 group-hover:text-slate-700'
                }`}
              >
                {item.rate}%
              </span>
              <div className="relative flex h-56 w-full items-end overflow-hidden rounded-t-lg bg-slate-100/90">
                <div
                  style={{ height: `${clampedHeight}%` }}
                  className={`w-full rounded-t-lg transition-all duration-300 ${
                    isToday
                      ? 'bg-blue-600 group-hover:bg-blue-700'
                      : isSelected
                        ? 'bg-slate-800'
                        : 'bg-slate-300 group-hover:bg-slate-500'
                  }`}
                />
              </div>
              <span
                className={`text-xs font-medium ${
                  isToday ? 'font-semibold text-blue-700' : 'text-slate-500'
                }`}
              >
                {item.day}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
