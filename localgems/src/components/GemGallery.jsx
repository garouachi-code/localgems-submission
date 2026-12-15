import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { createPortal } from 'react-dom'
import Avatar from './Avatar'
import { fetchPhotos, addPhoto, deletePhoto, setCoverPhoto } from '../data/api'
import { fileToGemPhoto } from '../data/photo'
import { sizedImage } from '../data/images'
import { profilePath } from '../routes/paths'
import { timeAgo, fullDate } from '../data/time'

const CAPTION_MAX = 140
const SHOWN = 8 // thumbnails before "+N more"
const MAX_AT_ONCE = 6

function Chevron({ direction }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={direction === 'left' ? 'M14.5 5.5 8 12l6.5 6.5' : 'M9.5 5.5 16 12l-6.5 6.5'} />
    </svg>
  )
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8.5h3.2L8.8 6h6.4l1.6 2.5H20v10H4Z" />
      <circle cx="12" cy="13.2" r="3.2" />
    </svg>
  )
}

// Full screen, one photo at a time: arrows, swipe, Esc. Credits whoever took it.
function PhotoViewer({ photos, index, spotName, onIndex, onClose, onDelete, onMakeCover, onReport }) {
  const photo = photos[index]
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const closeButton = useRef(null)
  const swipeStart = useRef(null)
  const count = photos.length

  const go = useCallback((step) => {
    setConfirmingDelete(false)
    onIndex((index + step + count) % count)
  }, [index, count, onIndex])

  // remember what had focus, keep the page still behind, and give it all back on close
  useEffect(() => {
    const opener = document.activeElement
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    closeButton.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      opener?.focus?.()
    }
  }, [])

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowLeft' && count > 1) go(-1)
      if (event.key === 'ArrowRight' && count > 1) go(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, count, onClose])

  if (!photo) return null
  const name = photo.author ? (photo.author.displayName || photo.author.username) : null

  return createPortal(
    <div className="photo-viewer" role="dialog" aria-modal="true" aria-label={`Photos of ${spotName}`}>
      <div className="photo-viewer-bar">
        <span className="photo-viewer-count" aria-live="polite">{index + 1} / {count}</span>
        <button ref={closeButton} type="button" className="photo-viewer-close" onClick={onClose} aria-label="Close photos" />
      </div>

      <div
        className="photo-viewer-stage"
        onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
        onPointerDown={(event) => { swipeStart.current = event.clientX }}
        onPointerUp={(event) => {
          if (swipeStart.current === null || count < 2) return
          const dx = event.clientX - swipeStart.current
          swipeStart.current = null
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
        }}
      >
        <img key={photo.url} src={photo.url} alt={photo.caption || `Photo of ${spotName}`} draggable="false" />
        {count > 1 && (
          <>
            <button type="button" className="photo-viewer-nav is-prev" onClick={() => go(-1)} aria-label="Previous photo">
              <Chevron direction="left" />
            </button>
            <button type="button" className="photo-viewer-nav is-next" onClick={() => go(1)} aria-label="Next photo">
              <Chevron direction="right" />
            </button>
          </>
        )}
      </div>

      <div className="photo-viewer-info">
        <div className="photo-viewer-credit">
          {photo.author ? (
            <>
              <Avatar person={photo.author} size={34} />
              <span>
                Photo by{' '}
                <Link className="person-link" to={profilePath(photo.author.username)} onClick={onClose}>
                  <strong>{name}</strong>
                </Link>
                {photo.createdAt && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <time dateTime={photo.createdAt} title={fullDate(photo.createdAt)}>{timeAgo(photo.createdAt)}</time>
                  </>
                )}
              </span>
            </>
          ) : (
            <span>{photo.id ? 'Photo by a former member' : 'The original photo of this gem'}</span>
          )}
          {photo.isCover && <span className="photo-cover-badge">Cover</span>}
        </div>

        {photo.caption && <p className="photo-viewer-caption">{photo.caption}</p>}

        {photo.id && (
          <div className="photo-viewer-actions">
            {confirmingDelete ? (
              <span className="photo-viewer-confirm">
                Remove this photo for everyone?
                <button type="button" className="btn-danger" onClick={() => onDelete(photo)}>Remove</button>
                <button type="button" className="btn-secondary" onClick={() => setConfirmingDelete(false)}>Keep it</button>
              </span>
            ) : (
              <>
                {photo.canMakeCover && (
                  <button type="button" className="btn-secondary" onClick={() => onMakeCover(photo)}>Make it the cover</button>
                )}
                {photo.canDelete && (
                  <button type="button" className="btn-secondary" onClick={() => setConfirmingDelete(true)}>Remove</button>
                )}
                {!photo.isOwn && (
                  <button type="button" className="text-btn photo-viewer-report" onClick={() => onReport(photo)}>Report</button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>,
    // straight into <body>, so no transformed ancestor on the page can box it in
    document.body,
  )
}

// The gem's photos: its cover and everyone else's. #/gem/<id>
// onSpotChange(changes) keeps the gem's cover and photo count in step.
function GemGallery({ spot, user, requireAuth, run, notify, onReport, onSpotChange }) {
  const [photos, setPhotos] = useState([])
  const [status, setStatus] = useState('loading')
  const [staged, setStaged] = useState([]) // [{ key, dataUrl, caption }]
  const [isPreparing, setIsPreparing] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [viewing, setViewing] = useState(null) // index, or null
  const fileInput = useRef(null)

  // reload when the gem, its cover, or the viewer changes (what they may do depends on who's looking)
  useEffect(() => {
    let cancelled = false
    fetchPhotos(spot.id)
      .then((data) => {
        if (cancelled) return
        setPhotos(data.photos)
        setStatus('ready')
      })
      .catch(() => !cancelled && setStatus('error'))
    return () => { cancelled = true }
  }, [spot.id, spot.imageUrl, user?.id])

  function pickFiles() {
    requireAuth(() => fileInput.current?.click(), 'Sign in to add your photos of this gem.')
  }

  async function stageFiles(fileList) {
    const files = [...(fileList ?? [])].filter((file) => file.type.startsWith('image/')).slice(0, MAX_AT_ONCE)
    if (files.length === 0) return
    setIsPreparing(true)
    const ready = []
    for (const file of files) {
      try {
        ready.push({ key: `${file.name}-${file.size}-${Math.random()}`, dataUrl: await fileToGemPhoto(file), caption: '' })
      } catch (error) {
        notify(error.message)
      }
    }
    setStaged((current) => [...current, ...ready].slice(0, MAX_AT_ONCE))
    setIsPreparing(false)
  }

  function handleDrop(event) {
    event.preventDefault()
    setIsDragging(false)
    const files = event.dataTransfer.files
    requireAuth(() => stageFiles(files), 'Sign in to add your photos of this gem.')
  }

  async function uploadStaged() {
    setIsUploading(true)
    let added = 0
    await run(async () => {
      for (const item of staged) {
        const { photo, becameCover } = await addPhoto(spot.id, item.dataUrl, item.caption.trim())
        added += 1
        setPhotos((current) => [...current, photo])
        setStaged((current) => current.filter((other) => other.key !== item.key))
        if (becameCover) onSpotChange({ imageUrl: photo.url })
      }
    }, 'Sign in to add your photos of this gem.')
    if (added > 0) {
      onSpotChange({ photoCount: (spot.photoCount ?? 0) + added })
      notify(added === 1 ? 'Photo added' : `${added} photos added`)
    }
    setIsUploading(false)
  }

  function handleDelete(photo) {
    run(async () => {
      const { wasCover } = await deletePhoto(photo.id)
      const remaining = photos.filter((other) => other.id !== photo.id)
      setPhotos(remaining)
      setViewing(remaining.length === 0 ? null : Math.min(viewing ?? 0, remaining.length - 1))
      onSpotChange({ photoCount: Math.max(0, (spot.photoCount ?? 1) - 1), ...(wasCover && { imageUrl: '' }) })
      notify('Photo removed')
    }, 'Sign in to manage photos.')
  }

  function handleMakeCover(photo) {
    run(async () => {
      const { imageUrl } = await setCoverPhoto(spot.id, photo.id)
      setPhotos((current) => current.map((other) => ({ ...other, isCover: other.id === photo.id, canMakeCover: other.id !== photo.id && Boolean(other.id) })))
      onSpotChange({ imageUrl })
      notify('Cover updated')
    }, 'Sign in to choose the cover.')
  }

  function handleReport(photo) {
    setViewing(null)
    onReport({ type: 'photo', id: photo.id, label: `A photo of ${spot.name}` })
  }

  const shown = photos.slice(0, SHOWN)
  const hidden = photos.length - shown.length

  return (
    <section
      className={`gem-section gem-gallery${isDragging ? ' is-dragging' : ''}`}
      aria-labelledby="gallery-title"
      onDragOver={(event) => { event.preventDefault(); setIsDragging(true) }}
      onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setIsDragging(false) }}
      onDrop={handleDrop}
    >
      <header className="gem-gallery-head">
        <h2 id="gallery-title">
          Photos{status === 'ready' && photos.length > 0 && <span className="gem-gallery-count">{photos.length}</span>}
        </h2>
        <button type="button" className="gem-gallery-add" onClick={pickFiles} disabled={isPreparing || isUploading}>
          <CameraIcon />
          {isPreparing ? 'Preparing…' : 'Add photos'}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/*"
          multiple
          hidden
          onChange={(event) => { stageFiles(event.target.files); event.target.value = '' }}
        />
      </header>

      {status === 'loading' && (
        <div className="gem-gallery-grid" aria-busy="true">
          {[0, 1, 2, 3].map((n) => <span key={n} className="gem-gallery-thumb is-placeholder" />)}
        </div>
      )}

      {status === 'error' && <p className="gem-gallery-note">The photos didn’t load. Reload the page to try again.</p>}

      {status === 'ready' && photos.length === 0 && staged.length === 0 && (
        <button type="button" className="gem-gallery-empty" onClick={pickFiles}>
          <CameraIcon />
          <span>
            <strong>Been here? Add the first photo.</strong>
            <span>Click to choose, or drop pictures here. They help others recognise the place.</span>
          </span>
        </button>
      )}

      {status === 'ready' && photos.length > 0 && (
        <ul className="gem-gallery-grid">
          {shown.map((photo, index) => {
            const isLastShown = index === shown.length - 1 && hidden > 0
            return (
              <li key={photo.id ?? photo.url}>
                <button
                  type="button"
                  className="gem-gallery-thumb"
                  onClick={() => setViewing(index)}
                  aria-label={isLastShown ? `See all ${photos.length} photos` : `Open photo ${index + 1}${photo.caption ? `: ${photo.caption}` : ''}`}
                >
                  <img src={sizedImage(photo.url, 600, 600)} alt="" loading="lazy" />
                  {photo.isCover && !isLastShown && <span className="photo-cover-badge">Cover</span>}
                  {isLastShown && <span className="gem-gallery-more">+{hidden + 1}</span>}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {staged.length > 0 && (
        <div className="gem-gallery-staging">
          <p className="gem-gallery-staging-title">
            {staged.length === 1 ? 'Ready to add 1 photo' : `Ready to add ${staged.length} photos`}
          </p>
          <ul>
            {staged.map((item) => (
              <li key={item.key}>
                <img src={item.dataUrl} alt="" />
                <input
                  type="text"
                  value={item.caption}
                  maxLength={CAPTION_MAX}
                  placeholder="Caption (optional)"
                  aria-label="Caption for this photo (optional)"
                  disabled={isUploading}
                  onChange={(event) => setStaged((current) => current.map((other) => (
                    other.key === item.key ? { ...other, caption: event.target.value } : other
                  )))}
                />
                <button
                  type="button"
                  className="gem-gallery-unstage"
                  aria-label="Don’t add this photo"
                  disabled={isUploading}
                  onClick={() => setStaged((current) => current.filter((other) => other.key !== item.key))}
                />
              </li>
            ))}
          </ul>
          <div className="gem-gallery-staging-actions">
            <button type="button" className="btn-secondary" disabled={isUploading} onClick={() => setStaged([])}>Cancel</button>
            <button type="button" className="btn-primary" disabled={isUploading} onClick={uploadStaged}>
              {isUploading ? 'Adding…' : staged.length === 1 ? 'Add photo' : `Add ${staged.length} photos`}
            </button>
          </div>
        </div>
      )}

      {viewing !== null && photos.length > 0 && (
        <PhotoViewer
          photos={photos}
          index={Math.min(viewing, photos.length - 1)}
          spotName={spot.name}
          onIndex={setViewing}
          onClose={() => setViewing(null)}
          onDelete={handleDelete}
          onMakeCover={handleMakeCover}
          onReport={handleReport}
        />
      )}
    </section>
  )
}

export default GemGallery
