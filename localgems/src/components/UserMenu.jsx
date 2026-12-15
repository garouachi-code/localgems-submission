import { useEffect, useRef, useState } from 'react'
import Avatar from './Avatar'

// The signed-in user's avatar (their initial in a gold ring) with a small menu.
function UserMenu({ user, onSignOut }) {
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    function onPointer(event) {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false)
    }
    function onKey(event) {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [isOpen])

  const name = user.displayName || user.username

  return (
    <div className="user-menu" ref={rootRef}>
      <button
        type="button"
        className="user-menu-trigger"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={`Account menu for ${name}`}
      >
        <Avatar person={user} size={34} />
        <span className="user-menu-name">{name}</span>
      </button>

      {isOpen && (
        <div className="user-menu-panel" role="menu">
          <div className="user-menu-who">
            <strong>{name}</strong>
            <span>@{user.username}</span>
          </div>
          <a
            href="#/account"
            role="menuitem"
            className="user-menu-item"
            onClick={() => setIsOpen(false)}
          >
            Your account
          </a>
          <a
            href={`#/u/${encodeURIComponent(user.username)}`}
            role="menuitem"
            className="user-menu-item"
            onClick={() => setIsOpen(false)}
          >
            Your public profile
          </a>
          <a
            href="#/feed"
            role="menuitem"
            className="user-menu-item"
            onClick={() => setIsOpen(false)}
          >
            The feed
          </a>
          {user.isAdmin && (
            <a
              href="#/moderation"
              role="menuitem"
              className="user-menu-item"
              onClick={() => setIsOpen(false)}
            >
              Moderation
            </a>
          )}
          <button
            type="button"
            role="menuitem"
            className="user-menu-item"
            onClick={() => {
              setIsOpen(false)
              onSignOut()
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export default UserMenu
