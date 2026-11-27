function FeaturedGem({ spot }) {
  if (!spot) return null

  return (
    <section className="featured-gem">
      <span className="featured-label">Gem of the week</span>
      <div className="featured-content">
        {spot.imageUrl ? (
          <img className="featured-image" src={spot.imageUrl} alt={spot.name} />
        ) : (
          <div className="featured-emoji">{spot.emoji}</div>
        )}
        <div>
          <h2>{spot.name}</h2>
          <p className="spot-card-neighbourhood">{spot.neighbourhood}</p>
          <p>{spot.description}</p>
        </div>
      </div>
    </section>
  )
}

export default FeaturedGem
