import { useEffect, useRef, useState } from 'react'

// Top card on both profile pages. Public pages never get upload handlers.
function ProfileCard({
  name, subtitle, role, rating, reviewCount, ratingHref = '#reviews',
  avatarUrl, editable = false, avatarBusy = false,
  onAvatarSelected, onAvatarRemove, children,
}) {
  const initial = (name || '?').charAt(0).toUpperCase()
  const pickerRef = useRef(null)
  const [imageBroken, setImageBroken] = useState(false)

  useEffect(() => setImageBroken(false), [avatarUrl])
  const hasImage = Boolean(avatarUrl && !imageBroken)

  return (
    <section className="profile-card">
      <div className="profile-avatar-wrap">
        <div className="profile-avatar" aria-label={`${name || 'User'}'s profile picture`} role="img">
          {hasImage ? (
            <img className="profile-avatar-image" src={avatarUrl} alt="" onError={() => setImageBroken(true)} />
          ) : initial}
        </div>
        {editable && (
          <div className="profile-avatar-actions">
            <input
              ref={pickerRef}
              className="visually-hidden"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-label="Choose a profile picture"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) onAvatarSelected?.(file)
                event.target.value = ''
              }}
            />
            <button
              type="button"
              className="profile-avatar-button"
              disabled={avatarBusy}
              onClick={() => pickerRef.current?.click()}
            >{avatarBusy ? 'Saving…' : hasImage ? 'Change photo' : 'Add photo'}</button>
            {hasImage && (
              <button
                type="button"
                className="profile-avatar-remove"
                disabled={avatarBusy}
                onClick={onAvatarRemove}
              >Remove</button>
            )}
          </div>
        )}
      </div>

      <div className="profile-identity">
        <h1>{name}</h1>
        {subtitle && <p className="profile-subtitle">{subtitle}</p>}
        <div className="profile-pills">
          <span className={`status-pill ${role === 'TUTOR' ? 'is-open' : 'is-booked'}`}>
            {role === 'TUTOR' ? 'Tutor' : 'Student'}
          </span>
          {role === 'TUTOR' && (
            rating != null ? (
              <a href={ratingHref} className="status-pill is-pending rating-pill" aria-label={`Rated ${rating} out of 5 from ${reviewCount ?? 0} reviews`}>
                ★ {Number(rating).toFixed(1)} / 5
                {reviewCount > 0 && ` · ${reviewCount} review${reviewCount === 1 ? '' : 's'}`}
              </a>
            ) : (
              <span className="status-pill is-pending rating-pill rating-empty">☆ No reviews yet</span>
            )
          )}
        </div>
      </div>

      {children && <div className="profile-actions">{children}</div>}
    </section>
  )
}

export default ProfileCard;
