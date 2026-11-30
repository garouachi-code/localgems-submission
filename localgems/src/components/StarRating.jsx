// Read-only stars for a gem's average rating, e.g. ★★★★½ 4.5 (12).
// The average comes from real users' ratings; with none yet it says so.
function StarRating({ rating, count = 0, size = 'small' }) {
  if (rating === null || rating === undefined || count === 0) {
    return <span className={`star-rating star-rating-${size} is-empty`}>No ratings yet</span>
  }

  const stars = []
  for (let i = 0; i < 5; i++) {
    stars.push(Math.max(0, Math.min(1, rating - i)))
  }

  const label = `Rated ${rating} out of 5 by ${count} ${count === 1 ? 'person' : 'people'}`

  return (
    <span className={`star-rating star-rating-${size}`} role="img" aria-label={label} title={label}>
      {stars.map((fillAmount, index) => (
        <span className="star" key={index} aria-hidden="true">
          ★
          {fillAmount > 0 && (
            <span className="star-fill" style={{ width: `${fillAmount * 100}%` }}>★</span>
          )}
        </span>
      ))}
      <span className="star-rating-number" aria-hidden="true">
        {rating.toFixed(1)}
        <span className="star-rating-count"> ({count})</span>
      </span>
    </span>
  )
}

export default StarRating
