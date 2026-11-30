const SPOTS = '/api/spots'
const AUTH = '/api/auth'

// Requests go through Vite's proxy (same origin), so the browser sends the
// httpOnly session cookie automatically.
async function handle(res) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const error = new Error(body.error || `Request failed (${res.status})`)
    error.status = res.status
    throw error
  }
  return res.status === 204 ? null : res.json()
}

function send(url, method, body) {
  return fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  }).then(handle)
}

// ---- spots

export function fetchSpots() {
  return fetch(SPOTS).then(handle)
}

export function createSpot(spot) {
  return send(SPOTS, 'POST', spot)
}

export function toggleSpotFavourite(id) {
  return send(`${SPOTS}/${id}/favourite`, 'PATCH')
}

export function deleteSpot(id) {
  return send(`${SPOTS}/${id}`, 'DELETE')
}

// Your own rating (whole stars, 1–5); the server answers with the updated spot.
export function rateSpot(id, stars) {
  return send(`${SPOTS}/${id}/rating`, 'PUT', { stars })
}

export function clearSpotRating(id) {
  return send(`${SPOTS}/${id}/rating`, 'DELETE')
}

// ---- accounts

export function fetchCurrentUser() {
  return fetch(`${AUTH}/me`).then(handle).then((body) => body.user)
}

export function registerUser(details) {
  return send(`${AUTH}/register`, 'POST', details).then((body) => body.user)
}

export function loginUser(identifier, password) {
  return send(`${AUTH}/login`, 'POST', { identifier, password }).then((body) => body.user)
}

export function logoutUser() {
  return send(`${AUTH}/logout`, 'POST')
}

// ---- the signed-in user's own account

export function updateProfile(changes) {
  return send('/api/account/profile', 'PATCH', changes).then((body) => body.user)
}

export function changeEmail(email, currentPassword) {
  return send('/api/account/email', 'PATCH', { email, currentPassword }).then((body) => body.user)
}

export function changePassword(currentPassword, newPassword) {
  return send('/api/account/password', 'PATCH', { currentPassword, newPassword }).then((body) => body.user)
}

export function deleteAccount(password) {
  return send('/api/account', 'DELETE', { password })
}
