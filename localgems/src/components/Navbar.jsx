import VibeFilterBar from './VibeFilterBar'

function Navbar({ activeVibe, onChangeVibe, onAddGemClick, theme, onToggleTheme }) {
  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <span className="navbar-brand">LocalGems</span>
        <div className="navbar-actions">
          <VibeFilterBar activeVibe={activeVibe} onChangeVibe={onChangeVibe} />
          <label
            className="theme-switch"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to night mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to night mode'}
          >
            <input type="checkbox" checked={theme === 'dark'} onChange={onToggleTheme} />
            <span className="theme-switch-track">
              <span className="theme-switch-thumb">
                {theme === 'dark' ? (
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
                    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="4.5" />
                    <path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8 6 18M18 6l1.8-1.8" />
                  </svg>
                )}
              </span>
            </span>
          </label>
          <button type="button" className="btn-primary" onClick={onAddGemClick}>
            + Add a gem
          </button>
        </div>
      </div>
    </nav>
  )
}

export default Navbar
