import { Link, useLocation } from 'react-router'
import StateMessage from './StateMessage'
import SectionLink from '../routes/SectionLink'

// The catch-all route (path="*"): any address the app doesn't know, e.g. #/nope.
// Same look as the other "nothing here" moments, with a way back.
function NotFoundPage() {
  const { pathname } = useLocation()

  return (
    <main className="account not-found">
      <p className="not-found-code" aria-hidden="true">404</p>
      <StateMessage
        icon="door"
        title="This corner of the city doesn’t exist"
        actions={(
          <>
            <Link to="/feed" className="btn-secondary">See the feed</Link>
            <SectionLink section="collection" className="btn-primary">Browse the gems</SectionLink>
          </>
        )}
      >
        There’s no page at <code className="not-found-path">{pathname}</code>. The link may be
        mistyped, or the page has moved.
      </StateMessage>
    </main>
  )
}

export default NotFoundPage
