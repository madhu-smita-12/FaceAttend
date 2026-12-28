import { useState } from 'react'
import {
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ScanFace,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import AlertBanner from '../components/common/AlertBanner'
import { loginUser, registerUser } from '../services/api'

const DEPARTMENTS = [
  'Computer Science',
  'Information Technology',
  'Artificial Intelligence & Data Science',
  'Electronics & Communication',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
]

export default function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState('login') // 'login' | 'register'
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [department, setDepartment] = useState('Computer Science')
  const [role, setRole] = useState('faculty')
  const [showPassword, setShowPassword] = useState(false)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setError('')
    setFieldErrors({})
  }

  const fillDemoAdmin = () => {
    setMode('login')
    setEmail('admin@faceattend.edu')
    setPassword('Admin@123')
    setError('')
    setFieldErrors({})
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setFieldErrors({})
    setLoading(true)

    try {
      const res =
        mode === 'login'
          ? await loginUser({ email: email.trim(), password })
          : await registerUser({
              full_name: fullName.trim(),
              email: email.trim(),
              password,
              department,
              role,
            })
      onAuthenticated(res.user)
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.')
      if (err.fieldErrors) setFieldErrors(err.fieldErrors)
    } finally {
      setLoading(false)
    }
  }

  const inputClass = (field) =>
    `mt-1.5 block h-10 w-full rounded-lg border px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:outline-none focus:ring-2 ${
      fieldErrors[field]
        ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/15'
        : 'border-slate-200 bg-white focus:border-blue-500 focus:ring-blue-500/15'
    }`

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Left branding panel */}
      <div className="hidden w-1/2 flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
            <ScanFace className="h-6 w-6" />
          </div>
          <div>
            <p className="font-display text-lg font-bold leading-tight">FaceAttend</p>
            <p className="text-xs text-slate-400">AI Classroom Attendance Management</p>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-blue-200">
            <Sparkles className="h-3.5 w-3.5" />
            OpenCV Haar Cascade + LBPH Engine
          </div>

          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight">
            Automated Attendance, Built for Modern Classrooms.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Register students with multi-angle webcam face capture, recognize attendees in real
            time, prevent duplicate same-day entries, and export daily or monthly reports in one
            click.
          </p>

          <ul className="space-y-3 pt-2 text-sm text-slate-200">
            {[
              { icon: Camera, text: 'Browser webcam capture + photo upload fallback' },
              { icon: ShieldCheck, text: 'Duplicate-day protection enforced at database level' },
              { icon: CheckCircle2, text: 'Individual student history, daily & monthly reports' },
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-blue-300">
                  <Icon className="h-4 w-4" />
                </span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-slate-400">
          Built with React 19 · Tailwind CSS v4 · Python Flask · OpenCV · SQLite
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          {/* Mobile brand */}
          <div className="mb-8 flex items-center justify-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <ScanFace className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-bold text-slate-900">FaceAttend</span>
          </div>

          <div className="rounded-2xl border border-slate-200/85 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="font-display text-xl font-bold text-slate-900">
              {mode === 'login' ? 'Sign in to FaceAttend' : 'Create Faculty Account'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {mode === 'login'
                ? 'Access attendance dashboard, webcam scanner, and student records.'
                : 'Register a new admin or faculty account to manage attendance.'}
            </p>

            {/* Tab switch */}
            <div className="mt-5 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
              <button
                id="auth-tab-login"
                type="button"
                onClick={() => switchMode('login')}
                className={`rounded-md py-1.5 text-xs font-semibold transition-all ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </button>
              <button
                id="auth-tab-register"
                type="button"
                onClick={() => switchMode('register')}
                className={`rounded-md py-1.5 text-xs font-semibold transition-all ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Register
              </button>
            </div>

            {error && (
              <div className="mt-4">
                <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-full-name" className="block text-xs font-semibold text-slate-700">
                    Full Name
                  </label>
                  <input
                    id="auth-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Dr. Ananya Sharma"
                    className={inputClass('full_name')}
                  />
                  {fieldErrors.full_name && (
                    <p className="mt-1 text-xs text-rose-600">{fieldErrors.full_name}</p>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@faceattend.edu"
                  autoComplete="email"
                  className={inputClass('email')}
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'login' ? 'Enter your password' : 'Minimum 6 characters'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    className={`${inputClass('password')} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.password}</p>
                )}
              </div>

              {mode === 'register' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="auth-department" className="block text-xs font-semibold text-slate-700">
                      Department
                    </label>
                    <select
                      id="auth-department"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className={inputClass('department')}
                    >
                      {DEPARTMENTS.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="auth-role" className="block text-xs font-semibold text-slate-700">
                      Role
                    </label>
                    <select
                      id="auth-role"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      className={inputClass('role')}
                    >
                      <option value="faculty">Faculty</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </div>
                </div>
              )}

              <button
                id="auth-submit-btn"
                type="submit"
                disabled={loading}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            {mode === 'login' && (
              <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-xs text-blue-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">Demo Administrator Account</p>
                    <p className="mt-0.5 font-mono text-[11px] text-blue-700">
                      admin@faceattend.edu / Admin@123
                    </p>
                  </div>
                  <button
                    id="fill-demo-admin-btn"
                    type="button"
                    onClick={fillDemoAdmin}
                    className="rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 shadow-xs ring-1 ring-blue-200 transition-colors hover:bg-blue-100"
                  >
                    Use Demo
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
