import { Link, NavLink } from 'react-router'
import Wordmark from './Wordmark'
import UserMenu from './UserMenu'
import SectionLink from '../routes/SectionLink'

function Navbar({ user, isAuthReady, onSignIn, onSignOut, onAddGemClick, theme, onToggleTheme }) {
  const nextLabel = theme === 'dark' ? 'Switch to light mode' : 'Switch to night mode'

  return (
    <header className="site-header">
      <nav className="nav-links" aria-label="Sections">
        {/* sections of the home page: go home, then scroll to the section */}
        <SectionLink section="discover">Discover</SectionLink>
        <SectionLink section="collection">The Gems</SectionLink>
        <SectionLink section="vibes">Vibes</SectionLink>
        {/* a real route: NavLink marks it .active while the feed is open */}
        <NavLink to="/feed">Feed</NavLink>
      </nav>

      <Link to="/" className="brand" aria-label="LocalGems, back to the home page">
        <Wordmark size="header" />
      </Link>

      <div className="nav-actions">
        {/* the section links hide on small screens; the feed keeps a way in */}
        <NavLink to="/feed" className="theme-btn nav-feed-btn" aria-label="The feed" title="The feed">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="3.5" width="16" height="17" rx="1.5" />
            <path d="M4 15.5h16M7.5 18h5" />
          </svg>
        </NavLink>
        <button
          type="button"
          className="theme-btn"
          onClick={onToggleTheme}
          aria-label={nextLabel}
          title={nextLabel}
        >
          {theme === 'dark' ? (
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4.2" />
              <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.6 6.6 0 0 0 9.7 9.7Z" />
            </svg>
          )}
        </button>
        {isAuthReady && (user ? (
          <UserMenu user={user} onSignOut={onSignOut} />
        ) : (
          <button type="button" className="sign-in-link" onClick={onSignIn}>
            Sign in
          </button>
        ))}
        <button type="button" className="btn-primary" onClick={onAddGemClick}>
          Add a gem
        </button>
      </div>
    </header>
  )
}

export default Navbar
