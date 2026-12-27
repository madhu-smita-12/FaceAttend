const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

async function fetchJson(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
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
    const error = new Error(
      payload?.error || rawText || `Request failed with status ${response.status}`
    )
    error.status = response.status
    error.fieldErrors = payload?.field_errors || {}
    throw error
  }

  return payload
}

export async function getHealthStatus() {
  return fetchJson('/api/health')
}

export async function getDashboardSummary({ search = '', status = 'all' } = {}) {
  const params = new URLSearchParams()
  if (search.trim()) params.set('search', search.trim())
  if (status && status !== 'all') params.set('status', status)
  const query = params.toString()
  return fetchJson(`/api/dashboard/summary${query ? `?${query}` : ''}`)
}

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
