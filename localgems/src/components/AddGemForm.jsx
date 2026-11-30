import { useState } from 'react'
import { VIBES } from '../data/spots'
import StarInput from './StarInput'

const emptyForm = {
  name: '',
  neighbourhood: '',
  vibe: VIBES[0],
  emoji: '',
  description: '',
  imageUrl: '',
  address: '',
  notes: '',
  menu: '',
  rating: null, // your own stars (1–5), saved as the first rating
  hours: '',
}

function AddGemForm({ isOpen, onClose, onAddSpot }) {
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')

  if (!isOpen) return null

  function handleChange(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!form.name.trim() || !form.neighbourhood.trim() || !form.description.trim()) {
      setError('Please fill in name, neighbourhood and description.')
      return
    }

    if (form.imageUrl.trim() && !/^https?:\/\//i.test(form.imageUrl.trim())) {
      setError('Image URL must start with http:// or https://')
      return
    }

    try {
      await onAddSpot({
        name: form.name.trim(),
        neighbourhood: form.neighbourhood.trim(),
        vibe: form.vibe,
        emoji: form.emoji.trim() || '📍',
        description: form.description.trim(),
        imageUrl: form.imageUrl.trim(),
        address: form.address.trim(),
        notes: form.notes.trim(),
        menu: form.menu.split('\n').map((line) => line.trim()).filter(Boolean),
        rating: form.rating ?? '',
        hours: form.hours.trim(),
      })
      setForm(emptyForm)
      setError('')
      onClose()
    } catch (err) {
      setError(err.message || 'Could not save this gem — please try again.')
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(event) => event.stopPropagation()}>
        <h2>Add a gem</h2>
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
          <label>
            Image URL (optional)
            <input
              name="imageUrl"
              value={form.imageUrl}
              onChange={handleChange}
              placeholder="https://..."
              type="text"
            />
          </label>
          <label>
            Description
            <textarea name="description" value={form.description} onChange={handleChange} rows={3} />
          </label>
          <label>
            Address (optional)
            <input name="address" value={form.address} onChange={handleChange} placeholder="Street, neighbourhood" />
          </label>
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
          <div className="form-field is-wide">
            <span className="form-field-label">Your rating (optional)</span>
            <StarInput
              value={form.rating}
              onChange={(stars) => setForm((current) => ({ ...current, rating: stars }))}
              label="Your rating for this gem"
              size="medium"
            />
          </div>

          {error && <p className="form-error">{error}</p>}

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary">Add gem</button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default AddGemForm
