const VARIANT_STYLES = {
  present: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  late: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  absent: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  active: 'bg-blue-50 text-blue-700 ring-blue-600/20',
  completed: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  scheduled: 'bg-slate-50 text-slate-600 ring-slate-400/25',
  online: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  offline: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  neutral: 'bg-slate-100 text-slate-700 ring-slate-500/20',
}

const DOT_COLORS = {
  present: 'bg-emerald-500',
  late: 'bg-amber-500',
  absent: 'bg-rose-500',
  active: 'bg-blue-500',
  completed: 'bg-slate-500',
  scheduled: 'bg-slate-400',
  online: 'bg-emerald-500',
  offline: 'bg-rose-500',
  pending: 'bg-amber-500',
  neutral: 'bg-slate-400',
}

export default function StatusBadge({ variant = 'neutral', label, showDot = false, className = '' }) {
  const style = VARIANT_STYLES[variant] || VARIANT_STYLES.neutral
  const dotColor = DOT_COLORS[variant] || DOT_COLORS.neutral

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset capitalize whitespace-nowrap ${style} ${className}`}
    >
      {showDot && <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} aria-hidden="true" />}
      {label || variant}
    </span>
  )
}
