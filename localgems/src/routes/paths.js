// The app's addresses in one place, so links never hand-build a URL.
// HashRouter puts them after the "#", e.g. /gem/abc shows as #/gem/abc.
//
//   Static routes                 Dynamic routes
//   /             home            /gem/:id        one gem's page
//   /feed         the feed        /u/:username    someone's public profile
//   /account      (signed in)
//   /moderation   (moderators)    /reset-password?token=…  from the reset email
//   anything else → the 404 page

export function gemPath(id) {
  return `/gem/${encodeURIComponent(id)}`
}

export function profilePath(username) {
  return `/u/${encodeURIComponent(username)}`
}

// The home page has sections people jump to from the navbar ("Discover",
// "The Gems", "Vibes"). Under a hash router "#collection" would be read as a
// route, so instead we go to "/" and pass the section along in the location's
// state; ScrollManager scrolls to it once the home page has rendered.
export const HOME_SECTIONS = ['top', 'discover', 'collection', 'vibes']

export function homeSection(section) {
  return { pathname: '/', state: { scrollTo: section } }
}

// A full "#/…" href, for the few places that build plain HTML or a URL to
// share instead of rendering a <Link> (the map's pin popups, "Share").
// HashRouter notices the address change and shows the right page.
export function hashHref(path) {
  return `#${path}`
}
