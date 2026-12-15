import { useEffect, useState } from 'react'

// A tiny hash router:
//   #/account      → { name: 'account' }
//   #/moderation   → { name: 'moderation' }  (the report queue, for admins)
//   #/feed         → { name: 'feed' }  (everything shared, newest first)
//   #/u/<username> → { name: 'profile', username }  (someone's public page)
//   #/reset-password?token=… → { name: 'reset', token }  (from the reset email)
//   #/gem/<id>     → { name: 'gem', id }
//   anything else  → { name: 'home' }  ("#discover", "#collection" and "#vibes"
//                                       still work as in-page anchors there)
function readRoute() {
  const hash = window.location.hash
  if (hash.startsWith('#/account')) return { name: 'account' }
  if (hash.startsWith('#/moderation')) return { name: 'moderation' }
  if (hash.startsWith('#/feed')) return { name: 'feed' }
  if (hash.startsWith('#/reset-password')) {
    const token = new URLSearchParams(hash.split('?')[1] ?? '').get('token')
    return { name: 'reset', token }
  }
  const gem = hash.match(/^#\/gem\/([^/?#]+)/)
  if (gem) return { name: 'gem', id: decodeURIComponent(gem[1]) }
  const person = hash.match(/^#\/u\/([^/?#]+)/)
  if (person) return { name: 'profile', username: decodeURIComponent(person[1]).toLowerCase() }
  return { name: 'home' }
}

export function profileHref(username) {
  return `#/u/${encodeURIComponent(username)}`
}

export function gemHref(id) {
  return `#/gem/${encodeURIComponent(id)}`
}

export function useRoute() {
  const [route, setRoute] = useState(readRoute)

  useEffect(() => {
    function onHashChange() {
      const next = readRoute()
      setRoute(next)
      // a new page starts at the top; in-page anchors are handled below
      if (next.name !== 'home') window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  // Coming back to the home page via "#collection" and the like: the section
  // only exists after this render, so scroll to it then.
  useEffect(() => {
    if (route.name !== 'home') return
    const id = window.location.hash.slice(1)
    if (id && !id.startsWith('/')) {
      document.getElementById(id)?.scrollIntoView()
    }
  }, [route])

  function goTo(hash) {
    window.location.hash = hash
  }

  return { route, goTo }
}
