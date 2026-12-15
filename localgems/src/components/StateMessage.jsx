import Icon from './Icon'

// The one look for "nothing here", "couldn't load" and "not found" moments:
// an icon, a short title, a line of help, and what you can do about it.
function StateMessage({ icon = 'gem', title, children, actions, tone, compact = false }) {
  const isError = tone === 'error'
  return (
    <div
      className={`state-message${isError ? ' is-error' : ''}${compact ? ' is-compact' : ''}`}
      role={isError ? 'alert' : undefined}
    >
      <span className="state-message-icon">
        <Icon name={icon} size={compact ? 32 : 44} />
      </span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {actions && <div className="state-message-actions">{actions}</div>}
    </div>
  )
}

export default StateMessage
