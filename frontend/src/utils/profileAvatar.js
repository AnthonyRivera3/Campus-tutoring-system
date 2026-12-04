// Multipart upload needs the browser to set its own Content-Type boundary.
// Our existing apiRequest helper sends JSON, so use fetch for files.
// Match the current CampusConnect API base in utils/api.js.
const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5001/api'

async function avatarRequest(method, file = null) {
  const token = sessionStorage.getItem('token')
  const form = file ? new FormData() : null
  if (form) form.append('avatar', file)

  let response
  try {
    response = await fetch(`${API_BASE}/profile/avatar`, {
      method,
      headers: { Authorization: `Bearer ${token || ''}` },
      ...(form ? { body: form } : {}),
    })
  } catch {
    throw new Error('Unable to connect to the backend. Please try again.')
  }

  if (response.status === 401) {
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('user')
    window.location.assign('/login')
    throw new Error('Your session expired. Please log in again.')
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'Unable to update your profile picture.')
  return data
}

export function uploadProfileAvatar(file) {
  return avatarRequest('POST', file)
}

export function removeProfileAvatar() {
  return avatarRequest('DELETE')
}
