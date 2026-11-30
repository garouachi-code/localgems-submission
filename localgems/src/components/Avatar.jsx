// A person's profile photo in a gold ring, or their initial when they have none.
function Avatar({ person, size = 34, className = '' }) {
  const name = person?.displayName || person?.username || '?'
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) }

  return (
    <span className={`avatar ${className}`} style={style} aria-hidden="true">
      {person?.avatar ? <img src={person.avatar} alt="" /> : name.charAt(0).toUpperCase()}
    </span>
  )
}

export default Avatar
