import { useEffect, useRef, useState } from 'react'
import { REPORT_REASONS, REPORT_DETAILS_MAX } from '../data/reports'

// "What's wrong with this?" for a gem or a comment.
// target: { type: 'spot' | 'comment', id, label }. Rendered only while open,
// so every report starts with an empty form.
// onSubmit(reason, details) resolves when sent, or throws an error to show.
function ReportDialog({ target, onClose, onSubmit }) {
  const [reason, setReason] = useState('')
  const [details, setDetails] = useState('')
  const [error, setError] = useState('')
  const [isSending, setIsSending] = useState(false)
  const firstOption = useRef(null)

  useEffect(() => {
    firstOption.current?.focus()
  }, [])

  // onClose should be stable (App passes a useCallback)
  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const reasons = REPORT_REASONS[target.type]
  const needsDetails = reason === 'other'
  const noun = { spot: 'gem', comment: 'comment', photo: 'photo' }[target.type]

  async function handleSubmit(event) {
    event.preventDefault()
    if (!reason) {
      setError('Choose what’s wrong.')
      return
    }
    if (needsDetails && !details.trim()) {
      setError('Tell us a little about what’s wrong.')
      return
    }
    setError('')
    setIsSending(true)
    try {
      await onSubmit(reason, details.trim())
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal report-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close">✕</button>

        <h2 id="report-title">Report this {noun}</h2>
        {target.label && <p className="report-subject">{target.label}</p>}

        <form onSubmit={handleSubmit} noValidate>
          <fieldset className="report-reasons">
            <legend>What’s wrong?</legend>
            {reasons.map((option, index) => (
              <label key={option.value} className={`report-reason${reason === option.value ? ' is-selected' : ''}`}>
                <input
                  ref={index === 0 ? firstOption : undefined}
                  type="radio"
                  name="reason"
                  value={option.value}
                  checked={reason === option.value}
                  onChange={() => setReason(option.value)}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </fieldset>

          <label className="report-details">
            {needsDetails ? 'Tell us more' : 'Anything to add? (optional)'}
            <textarea
              rows={3}
              value={details}
              maxLength={REPORT_DETAILS_MAX}
              onChange={(event) => setDetails(event.target.value)}
              placeholder={{
                spot: 'e.g. It closed last spring, a phone shop is there now.',
                comment: 'e.g. This is the third ad they’ve posted today.',
                photo: 'e.g. This is a different café across the street.',
              }[target.type]}
            />
          </label>

          <p className="report-note">
            Reports are anonymous: the person who posted this won’t see who reported it.
            A moderator will take a look.
          </p>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={isSending}>
              {isSending ? 'Sending…' : 'Send report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default ReportDialog
