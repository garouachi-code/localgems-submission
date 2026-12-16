import { Link } from 'react-router'
import { homeSection } from './paths'

// A link to one section of the home page, from anywhere in the app:
//   <SectionLink section="collection">Browse the gems</SectionLink>
// Works from the home page too: it scrolls to the section again.
function SectionLink({ section, children, ...linkProps }) {
  const { pathname, state } = homeSection(section)
  return (
    <Link to={pathname} state={state} {...linkProps}>
      {children}
    </Link>
  )
}

export default SectionLink
