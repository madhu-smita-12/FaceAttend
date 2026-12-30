const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')
const TOKEN_KEY = 'faceattend_auth_token'

let unauthorizedHandler = null

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token)
    } else {
      localStorage.removeItem(TOKEN_KEY)
    }
  } catch {
    // ignore storage errors
  }
}

async function fetchJson(endpoint, options = {}, { skipAuthRedirect = false } = {}) {
  const token = getStoredToken()
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  })

  const rawText = await response.text()
  let payload = null
  if (rawText) {
    try {
      payload = JSON.parse(rawText)
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    if (response.status === 401 && !skipAuthRedirect && unauthorizedHandler) {
      setStoredToken('')
      unauthorizedHandler()
    }
    const error = new Error(
      payload?.error || rawText || `Request failed with status ${response.status}`
    )
    error.status = response.status
    error.fieldErrors = payload?.field_errors || {}
    error.duplicate = Boolean(payload?.duplicate)
    error.existingRecord = payload?.existing_record || null
    throw error
  }

  return payload
}

// --- Health ---
export async function getHealthStatus() {
  return fetchJson('/api/health', {}, { skipAuthRedirect: true })
}

// --- Authentication ---
export async function loginUser(credentials) {
  const res = await fetchJson(
    '/api/auth/login',
    { method: 'POST', body: JSON.stringify(credentials) },
    { skipAuthRedirect: true }
  )
  if (res?.token) setStoredToken(res.token)
  return res
}

export async function registerUser(userData) {
  const res = await fetchJson(
    '/api/auth/register',
    { method: 'POST', body: JSON.stringify(userData) },
    { skipAuthRedirect: true }
  )
  if (res?.token) setStoredToken(res.token)
  return res
}

export async function getCurrentUser() {
  return fetchJson('/api/auth/me', {}, { skipAuthRedirect: true })
}

export async function logoutUser() {
  try {
    await fetchJson('/api/auth/logout', { method: 'POST' }, { skipAuthRedirect: true })
  } finally {
    setStoredToken('')
  }
}

// --- Dashboard ---
export async function getDashboardSummary({ search = '', status = 'all' } = {}) {
  const params = new URLSearchParams()
  if (search.trim()) params.set('search', search.trim())
  if (status && status !== 'all') params.set('status', status)
  const query = params.toString()
  return fetchJson(`/api/dashboard/summary${query ? `?${query}` : ''}`)
}

// --- Students ---
export async function getStudents({
  search = '',
  department = 'all',
  semester = 'all',
  section = 'all',
} = {}) {
  const params = new URLSearchParams()
  if (search.trim()) params.set('search', search.trim())
  if (department && department !== 'all') params.set('department', department)
  if (semester && String(semester) !== 'all') params.set('semester', String(semester))
  if (section && section !== 'all') params.set('section', section)
  const query = params.toString()
  return fetchJson(`/api/students${query ? `?${query}` : ''}`)
}

export async function createStudent(studentData) {
  return fetchJson('/api/students', {
    method: 'POST',
    body: JSON.stringify(studentData),
  })
}

export async function updateStudent(studentId, studentData) {
  return fetchJson(`/api/students/${studentId}`, {
    method: 'PUT',
    body: JSON.stringify(studentData),
  })
}

export async function deleteStudent(studentId) {
  return fetchJson(`/api/students/${studentId}`, {
    method: 'DELETE',
  })
}

export async function getStudentAttendanceHistory(studentId, month = '') {
  const params = new URLSearchParams()
  if (month) params.set('month', month)
  const query = params.toString()
  return fetchJson(`/api/students/${studentId}/attendance${query ? `?${query}` : ''}`)
}

// --- Vision / Face Recognition ---
export async function getVisionStatus() {
  return fetchJson('/api/vision/status')
}

export async function retrainVisionModel() {
  return fetchJson('/api/vision/retrain', { method: 'POST' })
}

export async function getStudentFaces(studentId) {
  return fetchJson(`/api/vision/faces/${studentId}`)
}

export async function registerStudentFaces(studentId, images, replaceExisting = false) {
  return fetchJson(`/api/vision/register-face/${studentId}`, {
    method: 'POST',
    body: JSON.stringify({ images, replace_existing: replaceExisting }),
  })
}

export async function deleteStudentFaces(studentId) {
  return fetchJson(`/api/vision/faces/${studentId}`, {
    method: 'DELETE',
  })
}

export async function recognizeFrame({ image, sessionId = null, autoMark = false, status = 'present' }) {
  return fetchJson('/api/vision/recognize', {
    method: 'POST',
    body: JSON.stringify({
      image,
      session_id: sessionId || null,
      auto_mark: autoMark,
      status,
    }),
  })
}

// --- Attendance & Reports ---
export async function getAttendanceRecords({
  search = '',
  status = 'all',
  date = '',
  month = '',
  courseId = 'all',
  sessionId = 'all',
} = {}) {
  const params = new URLSearchParams()
  if (search.trim()) params.set('search', search.trim())
  if (status && status !== 'all') params.set('status', status)
  if (date) params.set('date', date)
  if (month) params.set('month', month)
  if (courseId && courseId !== 'all') params.set('course_id', courseId)
  if (sessionId && sessionId !== 'all') params.set('session_id', sessionId)
  const query = params.toString()
  return fetchJson(`/api/attendance${query ? `?${query}` : ''}`)
}

export async function markAttendance(payload) {
  return fetchJson('/api/attendance/mark', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export async function updateAttendanceRecord(recordId, status) {
  return fetchJson(`/api/attendance/${recordId}`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  })
}

export async function deleteAttendanceRecord(recordId) {
  return fetchJson(`/api/attendance/${recordId}`, {
    method: 'DELETE',
  })
}

export async function getDailyReport({ date = '', sessionId = 'all' } = {}) {
  const params = new URLSearchParams()
  if (date) params.set('date', date)
  if (sessionId && sessionId !== 'all') params.set('session_id', sessionId)
  const query = params.toString()
  return fetchJson(`/api/attendance/daily${query ? `?${query}` : ''}`)
}

export async function getMonthlyReport({ month = '', courseId = 'all' } = {}) {
  const params = new URLSearchParams()
  if (month) params.set('month', month)
  if (courseId && courseId !== 'all') params.set('course_id', courseId)
  const query = params.toString()
  return fetchJson(`/api/attendance/monthly${query ? `?${query}` : ''}`)
}

export function getAttendanceExportUrl({ search = '', status = 'all', date = '', month = '', courseId = 'all' } = {}) {
  const params = new URLSearchParams()
  if (search.trim()) params.set('search', search.trim())
  if (status && status !== 'all') params.set('status', status)
  if (date) params.set('date', date)
  if (month) params.set('month', month)
  if (courseId && courseId !== 'all') params.set('course_id', courseId)
  const token = getStoredToken()
  if (token) params.set('token', token)
  return `${API_BASE_URL}/api/attendance/export?${params.toString()}`
}

// --- Courses & Sessions ---
// --- Courses & Sessions ---
export async function getCourses() {
  return fetchJson('/api/courses')
}

export async function createCourse(courseData) {
  return fetchJson('/api/courses', {
    method: 'POST',
    body: JSON.stringify(courseData),
  })
}

export async function updateCourse(courseId, courseData) {
  return fetchJson(`/api/courses/${courseId}`, {
    method: 'PUT',
    body: JSON.stringify(courseData),
  })
}

export async function deleteCourse(courseId) {
  return fetchJson(`/api/courses/${courseId}`, {
    method: 'DELETE',
  })
}

export async function updateSessionStatus(sessionId, status) {
  return fetchJson(`/api/sessions/${sessionId}/status`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  })
}