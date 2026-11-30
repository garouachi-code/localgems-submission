import Icon from './Icon'

const PILLARS = [
  {
    icon: 'door',
    title: 'Hidden Corners',
    text: 'Unmarked doors, back passages and rooftops you won’t find on a map.',
  },
  {
    icon: 'cloche',
    title: 'Local Tables',
    text: 'Street grills and courtyard cafés, recommended by their regulars.',
  },
  {
    icon: 'seal',
    title: 'Honest Ratings',
    text: 'Every gem rated and annotated by someone who keeps going back.',
  },
]

function Pillars() {
  return (
    <section className="pillars" aria-label="What makes a gem">
      {PILLARS.map((pillar) => (
        <div className="pillar" key={pillar.title}>
          <div className="pillar-head">
            <Icon name={pillar.icon} size={40} />
            <h3>{pillar.title}</h3>
          </div>
          <p>{pillar.text}</p>
        </div>
      ))}
    </section>
  )
}

export default Pillars
