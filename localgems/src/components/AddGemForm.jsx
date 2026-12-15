import { Suspense, lazy, useRef, useState } from 'react'
import { VIBES } from '../data/spots'
import { fileToGemPhoto } from '../data/photo'
import StarInput from './StarInput'
import { sizedImage } from '../data/images'

// Leaflet loads only when the form is opened
const LocationPicker = lazy(() => import('./LocationPicker'))

const emptyForm = {
  name: '',
  neighbourhood: '',
  vibe: VIBES[0],
  emoji: '',
  description: '',
  photo: null, // resized JPEG data URL, or null
  address: '',
  notes: '',
  menu: '',
  rating: null, // your own stars (1–5), saved as the first rating
  hours: '',
  location: null, // { lat, lng } from the map, or null
  keepPhoto: false, // editing: keep the photo the gem already has
}

// The form, filled in with a gem that's being edited.
function formFromSpot(spot) {
  return {
    ...emptyForm,
    name: spot.name ?? '',
    neighbourhood: spot.neighbourhood ?? '',
    vibe: spot.vibe || VIBES[0],
    emoji: spot.emoji ?? '',
    description: spot.description ?? '',
    address: spot.address ?? '',
    notes: spot.notes ?? '',
    menu: (spot.menu ?? []).join('\n'),
    hours: spot.hours ?? '',
    location: spot.location ?? null,
    keepPhoto: Boolean(spot.imageUrl),
  }
}

// Adding a gem, or editing one (pass `spot`). onSave(details) resolves when saved.
// Editing sends every written field again, plus what happened to the photo.
function AddGemForm({ isOpen, onClose, onSave, spot = null }) {
  const isEditing = spot !== null
  const [form, setForm] = useState(() => (isEditing ? formFromSpot(spot) : emptyForm))
  const [error, setError] = useState('')
  const [photoStatus, setPhotoStatus] = useState('idle') // 'idle' | 'preparing'
  const [isDragging, setIsDragging] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const fileInput = useRef(null)

  if (!isOpen) return null

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function takePhotoFile(file) {
    if (!file) return
    setPhotoStatus('preparing')
    setError('')
    try {
      const photo = await fileToGemPhoto(file)
      setForm((current) => ({ ...current, photo, keepPhoto: false }))
    } catch (err) {
      setError(err.message)
    } finally {
      setPhotoStatus('idle')
    }
  }

  function handleFile(event) {
    const file = event.target.files?.[0]
    event.target.value = '' // lets the same file be picked again
    takePhotoFile(file)
  }

  function handleDrop(event) {
    event.preventDefault()
    setIsDragging(false)
    takePhotoFile(event.dataTransfer.files?.[0])
  }

  function removePhoto() {
    setForm((current) => ({ ...current, photo: null, keepPhoto: false }))
  }

  // what the photo box shows: a new photo, the gem's current one, or nothing
  const photoPreview = form.photo ?? (form.keepPhoto && spot?.imageUrl ? sizedImage(spot.imageUrl, 800, 600) : null)

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSaving || photoStatus === 'preparing') return

    if (!form.name.trim() || !form.neighbourhood.trim() || !form.description.trim()) {
      setError('Please fill in name, neighbourhood and description.')
      return
    }

    setIsSaving(true)
    try {
      const details = {
        name: form.name.trim(),
        neighbourhood: form.neighbourhood.trim(),
        vibe: form.vibe,
        emoji: form.emoji.trim() || '📍',
        description: form.description.trim(),
        photo: form.photo ?? undefined,
        address: form.address.trim(),
        notes: form.notes.trim(),
        menu: form.menu.split('\n').map((line) => line.trim()).filter(Boolean),
        hours: form.hours.trim(),
      }
      if (isEditing) {
        details.location = form.location // null takes it off the map
        if (!form.photo && !form.keepPhoto && spot.imageUrl) details.removePhoto = true
      } else {
        details.location = form.location ?? undefined
        details.rating = form.rating ?? ''
      }
      await onSave(details)
      if (!isEditing) setForm(emptyForm)
      setError('')
      onClose()
    } catch (err) {
      setError(err.message || 'Could not save this gem. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="gem-form-title"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="gem-form-title">{isEditing ? 'Edit gem' : 'Add a gem'}</h2>
        <form onSubmit={handleSubmit}>
          <label>
            Name
            <input name="name" value={form.name} onChange={handleChange} />
          </label>
          <label>
            Neighbourhood
            <input name="neighbourhood" value={form.neighbourhood} onChange={handleChange} />
          </label>
          <label>
            Vibe
            <select name="vibe" value={form.vibe} onChange={handleChange}>
              {VIBES.map((vibe) => (
                <option key={vibe} value={vibe}>{vibe}</option>
              ))}
            </select>
          </label>
          <label>
            Emoji (optional)
            <input name="emoji" value={form.emoji} onChange={handleChange} placeholder="📍" />
          </label>
          <div className="form-field is-wide">
            <span className="form-field-label">Photo (optional)</span>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/*"
              onChange={handleFile}
              hidden
            />
            {photoPreview ? (
              <div className="gem-photo-preview">
                <img src={photoPreview} alt="Your photo of this gem" />
                <div className="gem-photo-actions">
                  <button type="button" className="btn-secondary" onClick={() => fileInput.current?.click()}>
                    Change
                  </button>
                  <button type="button" className="btn-secondary" onClick={removePhoto}>
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className={`gem-photo-drop${isDragging ? ' is-dragging' : ''}`}
                onClick={() => fileInput.current?.click()}
                onDragOver={(event) => { event.preventDefault(); setIsDragging(true) }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                disabled={photoStatus === 'preparing'}
              >
                <span className="gem-photo-drop-title">
                  {photoStatus === 'preparing' ? 'Preparing photo…' : 'Add a photo'}
                </span>
                <span className="gem-photo-drop-hint">Click to choose, or drop one here · JPEG, PNG or WebP</span>
              </button>
            )}
          </div>
          <label>
            Description
            <textarea name="description" value={form.description} onChange={handleChange} rows={3} />
          </label>
          <label>
            Address (optional)
            <input name="address" value={form.address} onChange={handleChange} placeholder="Street, neighbourhood" />
          </label>
          <div className="form-field is-wide">
            <span className="form-field-label">On the map (optional)</span>
            <Suspense fallback={<div className="location-picker-map is-loading" aria-hidden="true" />}>
              <LocationPicker
                value={form.location}
                emoji={form.emoji.trim()}
                onChange={(location) => setForm((current) => ({ ...current, location }))}
              />
            </Suspense>
          </div>
          <label>
            Insider note (optional)
            <textarea name="notes" value={form.notes} onChange={handleChange} rows={2} placeholder="A tip only locals would know" />
          </label>
          <label>
            Menu (optional, one item per line)
            <textarea name="menu" value={form.menu} onChange={handleChange} rows={3} placeholder={"Mint tea — 5 TND\nPastries — 4 TND"} />
          </label>
          <label>
            Hours (optional)
            <input name="hours" value={form.hours} onChange={handleChange} placeholder="9:00 – 18:00 daily" />
          </label>
          {!isEditing && (
            <div className="form-field is-wide">
              <span className="form-field-label">Your rating (optional)</span>
              <StarInput
                value={form.rating}
                onChange={(stars) => setForm((current) => ({ ...current, rating: stars }))}
                label="Your rating for this gem"
                size="medium"
              />
            </div>
          )}

          {error && <p className="form-error">{error}</p>}

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isSaving || photoStatus === 'preparing'}>
              {isSaving ? 'Saving…' : isEditing ? 'Save changes' : 'Add gem'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default AddGemForm
