import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { VIBES } from '../data/spots'
import { fileToGemPhoto } from '../data/photo'
import StarInput from './StarInput'
import { sizedImage } from '../data/images'
import { GEM_LIMITS, validateGem } from '../data/validateGem'
import './add-gem-form.css'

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

// Fields in the order they appear, so focus goes to the topmost invalid one
const FIELD_ORDER = ['name', 'neighbourhood', 'vibe', 'emoji', 'description', 'address', 'notes', 'menu', 'hours']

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
  const [touched, setTouched] = useState({}) // fields the user has left (or tried to submit)
  const fileInput = useRef(null)
  const errorBox = useRef(null)

  // bring a server / photo error into view if the form was scrolled down
  useEffect(() => {
    if (error) errorBox.current?.scrollIntoView({ block: 'nearest' })
  }, [error])

  if (!isOpen) return null

  // rules live in validateGem; an error only shows once its field was touched
  const errors = validateGem(form)
  const shown = (field) => (touched[field] ? errors[field] : undefined)

  const nearLimit = (field) => field in GEM_LIMITS && form[field].length >= GEM_LIMITS[field] * 0.8

  // props shared by every validated field: error styling, a11y links, blur tracking
  function fieldProps(field) {
    return {
      name: field,
      value: form[field],
      onChange: handleChange,
      onBlur: () => setTouched((current) => ({ ...current, [field]: true })),
      'aria-invalid': shown(field) ? 'true' : undefined,
      'aria-describedby': [shown(field) && `${field}-error`, nearLimit(field) && `${field}-count`]
        .filter(Boolean).join(' ') || undefined,
      maxLength: GEM_LIMITS[field],
    }
  }

  function fieldError(field) {
    return shown(field) && <span id={`${field}-error`} className="field-error" role="alert">{errors[field]}</span>
  }

  // character counter, only once the text is near the limit
  function counter(field) {
    if (!nearLimit(field)) return null
    const length = form[field].length
    const max = GEM_LIMITS[field]
    return (
      <span id={`${field}-count`} className={`field-counter${length >= max ? ' is-over' : ''}`}>
        {length} / {max}
      </span>
    )
  }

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

    // show every error, then jump to the first invalid field
    const invalid = FIELD_ORDER.filter((field) => errors[field])
    if (invalid.length > 0) {
      setTouched(Object.fromEntries(invalid.map((field) => [field, true])))
      setError('')
      event.currentTarget.elements[invalid[0]]?.focus()
      return
    }

    setError('')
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
      setTouched({})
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
        <form onSubmit={handleSubmit} noValidate aria-busy={isSaving}>
          {/* server and photo errors appear here, at the top of the form */}
          {error && <p ref={errorBox} className="form-error" role="alert">{error}</p>}
          <label>
            Name
            <input {...fieldProps('name')} required />
            {fieldError('name')}
          </label>
          <label>
            Neighbourhood
            <input {...fieldProps('neighbourhood')} required />
            {fieldError('neighbourhood')}
          </label>
          <label>
            Vibe
            <select name="vibe" value={form.vibe} onChange={handleChange} required>
              {VIBES.map((vibe) => (
                <option key={vibe} value={vibe}>{vibe}</option>
              ))}
            </select>
          </label>
          <label>
            Emoji (optional)
            <input {...fieldProps('emoji')} placeholder="📍" />
            {fieldError('emoji')}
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
            <textarea {...fieldProps('description')} rows={3} required />
            {fieldError('description')}
            {counter('description')}
          </label>
          <label>
            Address (optional)
            <input {...fieldProps('address')} placeholder="Street, neighbourhood" />
            {fieldError('address')}
            {counter('address')}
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
            <textarea {...fieldProps('notes')} rows={2} placeholder="A tip only locals would know" />
            {fieldError('notes')}
            {counter('notes')}
          </label>
          <label>
            Menu (optional, one item per line)
            <textarea {...fieldProps('menu')} rows={3} placeholder={"Mint tea — 5 TND\nPastries — 4 TND"} />
            {fieldError('menu')}
          </label>
          <label>
            Hours (optional)
            <input {...fieldProps('hours')} placeholder="9:00 – 18:00 daily" />
            {fieldError('hours')}
            {counter('hours')}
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

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isSaving || photoStatus === 'preparing'}>
              {isSaving && <span className="btn-spinner" aria-hidden="true" />}
              {isSaving ? 'Saving…' : isEditing ? 'Save changes' : 'Add gem'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default AddGemForm
