// "now", "5m", "2h", "3d", "4w", then a date — the short style social feeds use.
export function timeAgo(date) {
  const then = new Date(date)
  const seconds = Math.max(0, (Date.now() - then.getTime()) / 1000)
  if (seconds < 45) return 'now'
  const minutes = seconds / 60
  if (minutes < 60) return `${Math.round(minutes)}m`
  const hours = minutes / 60
  if (hours < 24) return `${Math.round(hours)}h`
  const days = hours / 24
  if (days < 7) return `${Math.round(days)}d`
  if (days < 35) return `${Math.round(days / 7)}w`
  return then.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function fullDate(date) {
  return new Date(date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
