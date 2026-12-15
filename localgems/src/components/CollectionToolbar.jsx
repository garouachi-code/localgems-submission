import { useEffect, useRef } from 'react'
import { SORTS } from '../data/search'

// Search box and sort menu above the collection. Press "/" anywhere on the
// page to jump into the search box, and Escape inside it to clear it.
function CollectionToolbar({ query, onQueryChange, sort, onSortChange, view, onViewChange }) {
  const inputRef = useRef(null)

  useEffect(() => {
    function handleKey(event) {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target
      const isTyping = target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
      if (isTyping) return
      event.preventDefault()
      inputRef.current?.focus()
      inputRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [])

  return (
    <div className="collection-toolbar" role="search">
      <label className="collection-search">
        <span className="visually-hidden">Search the gems</span>
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && query) {
              event.preventDefault()
              onQueryChange('')
            }
          }}
          placeholder="Search by name, neighbourhood, dish…"
          autoComplete="off"
          spellCheck="false"
        />
        {query ? (
          <button
            type="button"
            className="collection-search-clear"
            onClick={() => { onQueryChange(''); inputRef.current?.focus() }}
            aria-label="Clear search"
          >
            ✕
          </button>
        ) : (
          <kbd className="collection-search-key" aria-hidden="true">/</kbd>
        )}
      </label>

      <label className="collection-sort">
        <span>Sort</span>
        <select value={sort} onChange={(event) => onSortChange(event.target.value)}>
          {SORTS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </label>

      <div className="view-toggle" role="group" aria-label="Show the gems as">
        <button
          type="button"
          className={view === 'grid' ? 'is-active' : ''}
          aria-pressed={view === 'grid'}
          onClick={() => onViewChange('grid')}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <rect x="4" y="4" width="6.5" height="6.5" /><rect x="13.5" y="4" width="6.5" height="6.5" />
            <rect x="4" y="13.5" width="6.5" height="6.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" />
          </svg>
          Grid
        </button>
        <button
          type="button"
          className={view === 'map' ? 'is-active' : ''}
          aria-pressed={view === 'map'}
          onClick={() => onViewChange('map')}
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
            <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
            <circle cx="12" cy="10" r="2.3" />
          </svg>
          Map
        </button>
      </div>
    </div>
  )
}

export default CollectionToolbar
