import Wordmark from './Wordmark'
import UserMenu from './UserMenu'

function Navbar({ user, isAuthReady, onSignIn, onSignOut, onAddGemClick, theme, onToggleTheme }) {
  const nextLabel = theme === 'dark' ? 'Switch to light mode' : 'Switch to night mode'

  return (
    <header className="site-header">
      <nav className="nav-links" aria-label="Sections">
        <a href="#discover">Discover</a>
        <a href="#collection">The Gems</a>
        <a href="#vibes">Vibes</a>
      </nav>

      <a href="#top" className="brand" aria-label="LocalGems, back to top">
        <Wordmark size="header" />
      </a>

      <div className="nav-actions">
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
