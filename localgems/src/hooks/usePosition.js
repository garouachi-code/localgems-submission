import { useCallback, useRef, useState } from 'react'

// The visitor's position, asked for only when they choose something that
// needs it ("Nearest to me", "Use my location"). Never stored or sent to the
// server: distances are worked out in the browser.
//
//   status: 'idle' | 'locating' | 'ready' | 'denied' | 'unavailable'
//   locate() resolves with { lat, lng }, or rejects with a message to show.
export function usePosition() {
  const [position, setPosition] = useState(null)
  const [status, setStatus] = useState('idle')
  const pending = useRef(null)

  const locate = useCallback(() => {
    if (pending.current) return pending.current // one question at a time

    if (!('geolocation' in navigator)) {
      setStatus('unavailable')
      return Promise.reject(new Error('This browser can’t share your location.'))
    }

    setStatus('locating')
    pending.current = new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          const next = { lat: coords.latitude, lng: coords.longitude }
          setPosition(next)
          setStatus('ready')
          resolve(next)
        },
        (error) => {
          const denied = error.code === error.PERMISSION_DENIED
          setStatus(denied ? 'denied' : 'unavailable')
          reject(new Error(denied
            ? 'Location is blocked for this site. Allow it in your browser’s settings to sort by distance.'
            : 'We couldn’t find where you are just now. Please try again.'))
        },
        // a recent fix is fine; a city-scale answer doesn't need GPS precision
        { enableHighAccuracy: false, timeout: 12000, maximumAge: 5 * 60 * 1000 },
      )
    }).finally(() => {
      pending.current = null
    })
    return pending.current
  }, [])

  return { position, status, locate }
}
