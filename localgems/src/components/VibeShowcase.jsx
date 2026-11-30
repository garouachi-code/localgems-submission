import Icon from './Icon'

const TILES = [
  { vibe: 'all', icon: 'gem', title: 'Every Gem', text: 'The whole collection, from first find to latest.' },
  { vibe: 'chill', icon: 'tea', title: 'Chill', text: 'Slow afternoons, mint tea and quiet jazz cellars.' },
  { vibe: 'foodie', icon: 'skewer', title: 'Foodie', text: 'Street grills and stalls the regulars swear by.' },
  { vibe: 'hidden', icon: 'key', title: 'Hidden', text: 'No sign, no website. Just follow the steam.' },
  { vibe: 'outdoor', icon: 'olive', title: 'Outdoor', text: 'Rooftops, gardens and riverbanks in the open air.' },
  { vibe: 'cultural', icon: 'amphora', title: 'Cultural', text: 'Studios, murals and crafts still made by hand.' },
]

function VibeShowcase({ spots, activeVibe, onSelectVibe, showCounts }) {
  function countFor(vibe) {
    const count = vibe === 'all' ? spots.length : spots.filter((spot) => spot.vibe === vibe).length
    return `${count} ${count === 1 ? 'gem' : 'gems'}`
  }

  return (
    <section className="vibes" id="vibes">
      <h2 className="section-title is-ruled">Explore by Vibe</h2>
      <div className="vibe-grid">
        {TILES.map((tile) => (
          <button
            key={tile.vibe}
            type="button"
            className={`vibe-tile${activeVibe === tile.vibe ? ' is-active' : ''}`}
            aria-pressed={activeVibe === tile.vibe}
            onClick={() => onSelectVibe(tile.vibe)}
          >
            <Icon name={tile.icon} size={46} />
            <h3>{tile.title}</h3>
            <p>{tile.text}</p>
            {showCounts && <span className="vibe-count">{countFor(tile.vibe)}</span>}
          </button>
        ))}
      </div>
    </section>
  )
}

export default VibeShowcase
