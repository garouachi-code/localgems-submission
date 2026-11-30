import { useState } from 'react'

const WORDS = ['', 'Not for me', 'It’s okay', 'Good', 'Great', 'A true gem']

// Pick 1–5 whole stars. Hovering previews; arrow keys move between stars.
function StarInput({ value, onChange, label = 'Your rating', disabled = false, size = 'large' }) {
  const [hovered, setHovered] = useState(0)
  const shown = hovered || value || 0

  function handleKeyDown(event, stars) {
    let next = null
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next = Math.min(5, stars + 1)
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next = Math.max(1, stars - 1)
    if (next === null) return
    event.preventDefault()
    onChange(next)
    event.currentTarget.parentElement.children[next - 1]?.focus()
  }

  return (
    <div className={`star-input star-input-${size}`}>
      <div
        className="star-input-stars"
        role="radiogroup"
        aria-label={label}
        onMouseLeave={() => setHovered(0)}
      >
        {[1, 2, 3, 4, 5].map((stars) => {
          const isChecked = value === stars
          // only one star is reachable by Tab: the chosen one, or the first
          const isTabStop = isChecked || (!value && stars === 1)
          return (
            <button
              key={stars}
              type="button"
              role="radio"
              aria-checked={isChecked}
              aria-label={`${stars} ${stars === 1 ? 'star' : 'stars'}: ${WORDS[stars]}`}
              tabIndex={isTabStop ? 0 : -1}
              className={`star-input-star${stars <= shown ? ' is-on' : ''}`}
              disabled={disabled}
              onMouseEnter={() => setHovered(stars)}
              onFocus={() => setHovered(stars)}
              onBlur={() => setHovered(0)}
              onClick={() => onChange(stars)}
              onKeyDown={(event) => handleKeyDown(event, stars)}
            >
              ★
            </button>
          )
        })}
      </div>
      <span className="star-input-word" aria-hidden="true">{WORDS[shown] || 'Tap a star'}</span>
    </div>
  )
}

export default StarInput
