import { useEffect } from 'react'
import { useLocation } from 'react-router'

// Scrolling after each navigation. A single-page app keeps the scroll position
// when the "page" changes, so without this a gem's page could open halfway down.
//   - asked for a home section (see paths.js homeSection): scroll to it. The
//     section only exists after this render, which is why it happens in an effect.
//   - anything else: start the new page at the top.
// Renders nothing.
function ScrollManager() {
  const location = useLocation()
  const section = location.state?.scrollTo

  useEffect(() => {
    if (section) {
      // smooth, like the old in-page "#collection" anchors (html has scroll-behavior: smooth)
      document.getElementById(section)?.scrollIntoView()
      return
    }
    // a new page appears at the top straight away, rather than gliding up
    window.scrollTo({ top: 0, behavior: 'instant' })
    // location.key is new for every navigation, even to the same address. A plain
    // href change (the map pin popups) can keep the key, so the path counts too.
  }, [location.key, location.pathname, section])

  return null
}

export default ScrollManager
