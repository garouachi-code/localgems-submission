import { VIBES } from '../data/spots'

function VibeFilterBar({ activeVibe, onChangeVibe }) {
  const options = ['all', ...VIBES]

  return (
    <div className="vibe-filter-bar">
      {options.map((vibe) => (
        <button
          key={vibe}
          type="button"
          className={`filter-btn${activeVibe === vibe ? ' is-active' : ''}`}
          onClick={() => onChangeVibe(vibe)}
        >
          {vibe}
        </button>
      ))}
    </div>
  )
}

export default VibeFilterBar
