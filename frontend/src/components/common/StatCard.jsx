export default function StatCard({ label, value, helper, icon: Icon, trend, tone = 'default' }) {
  const iconTone = {
    default: 'bg-slate-100 text-slate-700',
    brand: 'bg-blue-50 text-blue-600',
    success: 'bg-emerald-50 text-emerald-600',
    warning: 'bg-amber-50 text-amber-600',
  }[tone]

  return (
    <div className="group rounded-xl border border-slate-200/85 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all duration-200 hover:border-slate-300 hover:shadow-[0_4px_12px_rgba(15,23,42,0.05)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-[28px]">
            {value}
          </p>
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconTone}`}>
            <Icon className="h-5 w-5" strokeWidth={1.9} />
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
        {trend && (
          <span className="font-medium text-emerald-700">{trend}</span>
        )}
        <span className="truncate">{helper}</span>
      </div>
    </div>
  )
}
