import { useState } from 'react'

// A gem's photo that fades in once it has loaded, and shows `fallback`
// (usually the gem's emoji) when there's no photo or the link is broken.
function GemImage({ src, alt = '', fallback = null, loading }) {
  const [loadedSrc, setLoadedSrc] = useState(null)
  const [failedSrc, setFailedSrc] = useState(null)

  if (!src || failedSrc === src) return fallback

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      className={`gem-img${loadedSrc === src ? ' is-loaded' : ''}`}
      onLoad={() => setLoadedSrc(src)}
      onError={() => setFailedSrc(src)}
    />
  )
}

export default GemImage
