import { useEffect, useState } from 'react'
import { apiRequest } from '../../utils/api'

// Separate from ProfileDetails (Major/Year/Bio) so saving a username never
// overwrites or erases academic profile information.
function AccountSettings({ username, email, onUsernameChanged }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(username || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => { setDraft(username || '') }, [username])

  async function handleSave(event) {
    event.preventDefault()
    setError('')
    setMessage('')
    setSaving(true)
    try {
      const response = await apiRequest('/profile/username', {
        method: 'PATCH',
        body: { username: draft.trim() },
      })
      onUsernameChanged?.(response.username)
      setDraft(response.username)
      setEditing(false)
      setMessage('Username updated successfully.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="tutor-panel profile-settings-panel" aria-labelledby="profile-settings-heading">
      <div className="panel-header has-action">
        <div>
          <h2 id="profile-settings-heading">Account Settings</h2>
          <p>Manage how your name appears to other CampusConnect members.</p>
        </div>
        {!editing && (
          <button type="button" className="btn btn-secondary" onClick={() => {
            setError('')
            setMessage('')
            setEditing(true)
          }}>Edit username</button>
        )}
      </div>

      {error && <p className="panel-error" role="alert">{error}</p>}
      {message && <p className="profile-save-message" role="status">{message}</p>}

      {editing ? (
        <form className="profile-form profile-username-form" onSubmit={handleSave}>
          <label className="profile-form-wide">
            Username
            <input
              name="username"
              type="text"
              autoComplete="username"
              autoFocus
              minLength={3}
              maxLength={30}
              required
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <p className="profile-settings-hint profile-form-wide">3–30 characters. Usernames are unique, regardless of capitalization.</p>
          <div className="profile-form-buttons">
            <button type="submit" className="btn btn-primary" disabled={saving || !draft.trim()}>
              {saving ? 'Saving…' : 'Save username'}
            </button>
            <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => {
              setEditing(false)
              setDraft(username || '')
              setError('')
            }}>Cancel</button>
          </div>
        </form>
      ) : (
        <dl className="detail-list">
          <div><dt>Username</dt><dd>{username}</dd></div>
          <div><dt>Email</dt><dd>{email}</dd></div>
        </dl>
      )}
    </section>
  )
}

export default AccountSettings
