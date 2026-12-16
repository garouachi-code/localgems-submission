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

// Ends every session of this account, on all devices (this one too).
export function logoutEverywhere() {
  return send(`${AUTH}/logout-all`, 'POST')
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

// ---- comments

export function fetchComments(spotId) {
  return fetch(`${SPOTS}/${spotId}/comments`).then(handle)
}

export function postComment(spotId, text, parentId = null) {
  return send(`${SPOTS}/${spotId}/comments`, 'POST', { text, parentId })
}

export function toggleCommentLike(commentId) {
  return send(`/api/comments/${commentId}/like`, 'POST')
}

export function deleteComment(commentId) {
  return send(`/api/comments/${commentId}`, 'DELETE')
}

// ---- reports and moderation

// targetType: 'spot' | 'comment' | 'photo'. Answers { alreadyReported }.
export function reportContent(targetType, targetId, reason, details) {
  return send('/api/reports', 'POST', { targetType, targetId, reason, details })
}

// Moderators only: the open queue, then dismiss or remove one item.
export function fetchReports() {
  return fetch('/api/reports').then(handle).then((body) => body.items)
}

export function resolveReport(targetType, targetId, action) {
  return send('/api/reports/resolve', 'POST', { targetType, targetId, action })
}

// ---- editing

// Send the gem's full set of written fields, as when adding it. Optional:
// location ({ lat, lng } or null), photo (a new data URL), removePhoto (true).
export function updateSpot(id, changes) {
  return send(`${SPOTS}/${id}`, 'PATCH', changes)
}

export function editComment(commentId, text) {
  return send(`/api/comments/${commentId}`, 'PATCH', { text })
}

// ---- public profiles

// { profile, stats: { gems, ratings, comments }, recentComments }
export function fetchProfile(username) {
  return fetch(`/api/users/${encodeURIComponent(username)}`).then(handle)
}

// ---- forgotten passwords

export function requestPasswordReset(email) {
  return send(`${AUTH}/forgot-password`, 'POST', { email })
}

// { valid, username }
export function checkResetToken(token) {
  return send(`${AUTH}/reset-password/check`, 'POST', { token })
}

// Sets the new password and signs this browser in; resolves with the user.
export function resetPassword(token, password) {
  return send(`${AUTH}/reset-password`, 'POST', { token, password }).then((body) => body.user)
}

// ---- gem galleries

// { photos: [{ id, url, caption, author, createdAt, isCover, isOwn, canDelete, canMakeCover }], canAdd }
export function fetchPhotos(spotId) {
  return fetch(`${SPOTS}/${spotId}/photos`).then(handle)
}

// photo: a resized data URL (see data/photo.js). Answers { photo, becameCover }.
export function addPhoto(spotId, photo, caption = '') {
  return send(`${SPOTS}/${spotId}/photos`, 'POST', { photo, caption })
}

// Answers { removed, wasCover }.
export function deletePhoto(photoId) {
  return send(`/api/photos/${photoId}`, 'DELETE')
}

// Answers { imageUrl }.
export function setCoverPhoto(spotId, photoId) {
  return send(`${SPOTS}/${spotId}/cover`, 'PUT', { photoId })
}

// ---- feed

// A page of posts, newest first; pass the last page's nextCursor for the next one.
export function fetchFeed(before) {
  const query = before ? `?before=${encodeURIComponent(before)}` : ''
  return fetch(`/api/feed${query}`).then(handle)
}

// type: 'spot' (a gem post) or 'photo'. Answers { liked, likeCount }.
export function setPostLike(type, id, liked) {
  return send(`/api/likes/${type}/${encodeURIComponent(id)}`, liked ? 'PUT' : 'DELETE')
}
