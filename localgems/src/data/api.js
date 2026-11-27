const BASE = '/api/spots'

async function handle(res) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Request failed (${res.status})`)
  }
  return res.status === 204 ? null : res.json()
}

export function fetchSpots() {
  return fetch(BASE).then(handle)
}

export function createSpot(spot) {
  return fetch(BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(spot),
  }).then(handle)
}

export function toggleSpotFavourite(id) {
  return fetch(`${BASE}/${id}/favourite`, { method: 'PATCH' }).then(handle)
}

export function deleteSpot(id) {
  return fetch(`${BASE}/${id}`, { method: 'DELETE' }).then(handle)
}
