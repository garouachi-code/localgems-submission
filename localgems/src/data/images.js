// Seed photos come from picsum at 600x400. Ask for a larger copy where the
// layout shows them big, so the hero and the detail view stay sharp.
export function sizedImage(url, width, height) {
  if (!url) return url
  return url.replace(
    /(picsum\.photos\/seed\/[^/]+)\/\d+\/\d+/,
    `$1/${width}/${height}`,
  )
}
