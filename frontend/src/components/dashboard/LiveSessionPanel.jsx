import { Camera, Clock, MapPin, UserCheck, Users } from 'lucide-react'
import classroomPreview from '../../assets/classroom-preview.jpg'
import StatusBadge from '../common/StatusBadge'

export default function LiveSessionPanel({ session, onOpenLivePage }) {
  return (
    <section
      className="flex h-full flex-col overflow-hidden rounded-xl border border-slate-200/85 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      aria-labelledby="live-session-heading"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
        <div>
          <h2 id="live-session-heading" className="font-display text-base font-bold text-slate-900">
            Active Classroom Session
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Camera feed container ready for OpenCV pipeline
          </p>
        </div>
        <StatusBadge variant="pending" label="CV Pending" showDot />
      </div>

      {/* Classroom image preview */}
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
        <img
          src={classroomPreview}
          alt="University lecture hall camera view preview"
          className="h-full w-full object-cover opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />

        <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-md bg-slate-950/70 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-xs">
          <Camera className="h-3.5 w-3.5 text-slate-300" />
          <span>{session ? `${session.room_number} · Camera Standby` : 'No Active Camera'}</span>
        </div>

        <div className="absolute right-4 bottom-4 left-4 flex flex-wrap items-end justify-between gap-2 text-white">
          <div>
            <p className="text-[11px] font-medium tracking-wide text-slate-300 uppercase">
              {session ? session.course_code : 'Classroom Preview'}
            </p>
            <p className="font-display text-base font-bold leading-snug">
              {session ? session.course_name : 'No session currently active'}
            </p>
          </div>
          {session && (
            <span className="rounded-md bg-white/15 px-2.5 py-1 text-xs font-medium backdrop-blur-xs tabular-nums">
              {session.present_count + session.late_count} / {session.total_students} marked
            </span>
          )}
        </div>
      </div>

      {/* Session metadata & CTA */}
      <div className="flex flex-1 flex-col justify-between gap-4 p-5 sm:px-6">
        {session ? (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <Clock className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="tabular-nums">
                {session.start_time} – {session.end_time}
              </span>
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
              <span>{session.room_number}</span>
            </div>
            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <Users className="h-4 w-4 shrink-0 text-slate-400" />
              <span>{session.total_students} enrolled</span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Select a scheduled course once camera capture is configured.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 px-3.5 py-3">
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-4 w-4 shrink-0 text-slate-500" />
            <p className="text-xs text-slate-600">
              Face recognition is disabled during initial setup.
            </p>
          </div>
          <button
            id="view-camera-roadmap-btn"
            type="button"
            onClick={onOpenLivePage}
            className="text-xs font-semibold text-blue-600 transition-colors hover:text-blue-700"
          >
            View Setup Status →
          </button>
        </div>
      </div>
    </section>
  )
}
