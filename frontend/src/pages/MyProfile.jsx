import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import AppHeader from '../components/AppHeader'
import ProfileCard from '../components/profile/ProfileCard'
import ProfileDetails from '../components/profile/ProfileDetails'
import MyTutorCourses from '../components/profile/MyTutorCourses'
import AccountSettings from '../components/profile/AccountSettings'
import { apiRequest } from '../utils/api'
import { uploadProfileAvatar, removeProfileAvatar } from '../utils/profileAvatar'
import { getCurrentUser, homePath, updateCurrentUser } from '../utils/session'
import './Dashboard.css'
import './TutorDashboard.css'
import './Profile.css'
import './ProfileEnhancements.css'

function MyProfile() {
  const [user, setUser] = useState(() => getCurrentUser())
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [avatarError, setAvatarError] = useState('')
  const [avatarMessage, setAvatarMessage] = useState('')
  const [ratingSummary, setRatingSummary] = useState(null)
  const isTutor = user?.role === 'TUTOR'

  useEffect(() => {
    apiRequest('/profile')
      .then((profile) => {
        const updated = updateCurrentUser({
          username: profile.username,
          avatar_url: profile.avatar_url,
        })
        if (updated) setUser(updated)
      })
      .catch((err) => setAvatarError(err.message))
  }, [])

  useEffect(() => {
    if (!isTutor || !user?.id) return
    apiRequest(`/tutors/${user.id}/reviews`)
      .then(({ average, count }) => setRatingSummary({ average, count }))
      .catch(() => {})
  }, [isTutor, user?.id])

  function onUsernameChanged(username) {
    const updated = updateCurrentUser({ username })
    if (updated) setUser(updated)
  }

  async function onAvatarSelected(file) {
    setAvatarError('')
    setAvatarMessage('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAvatarError('Choose a JPG, PNG, or WebP picture.')
      return
    }
    if (file.size > 3 * 1024 * 1024) {
      setAvatarError('Choose a picture 3 MB or smaller.')
      return
    }
    setAvatarBusy(true)
    try {
      const result = await uploadProfileAvatar(file)
      const updated = updateCurrentUser({ avatar_url: result.avatar_url })
      if (updated) setUser(updated)
      setAvatarMessage('Profile picture updated successfully.')
    } catch (err) {
      setAvatarError(err.message)
    } finally {
      setAvatarBusy(false)
    }
  }

  async function onAvatarRemove() {
    setAvatarError('')
    setAvatarMessage('')
    setAvatarBusy(true)
    try {
      await removeProfileAvatar()
      const updated = updateCurrentUser({ avatar_url: null })
      if (updated) setUser(updated)
      setAvatarMessage('Profile picture removed.')
    } catch (err) {
      setAvatarError(err.message)
    } finally {
      setAvatarBusy(false)
    }
  }

  if (!user) return null // App.jsx's RequireAuth handles unauthenticated users

  return (
    <div className="dashboard-page">
      <AppHeader showSearch={!isTutor} />
      <main className="dashboard-main profile-main">
        <Link to={homePath(user)} className="profile-back">← Back to dashboard</Link>

        <ProfileCard
          name={user.username}
          subtitle={user.email}
          role={user.role}
          avatarUrl={user.avatar_url}
          editable
          avatarBusy={avatarBusy}
          onAvatarSelected={onAvatarSelected}
          onAvatarRemove={onAvatarRemove}
          rating={ratingSummary?.average}
          reviewCount={ratingSummary?.count}
          ratingHref={`/tutors/${user.id}#reviews`}
        >
          {isTutor && (
            <Link to={`/tutors/${user.id}`} className="btn btn-secondary">View public profile</Link>
          )}
        </ProfileCard>

        {avatarError && <p className="panel-error profile-avatar-feedback" role="alert">{avatarError}</p>}
        {avatarMessage && <p className="profile-save-message profile-avatar-feedback" role="status">{avatarMessage}</p>}
        <p className="profile-upload-guidance">Profile photos: JPG, PNG or WebP · 3 MB maximum. Your photo may be visible to other CampusConnect members.</p>

        <AccountSettings username={user.username} email={user.email} onUsernameChanged={onUsernameChanged} />
        <ProfileDetails role={user.role} />
        {isTutor && <MyTutorCourses />}

        <footer className="dashboard-footer">
          CampusConnect · Your campus learning community
        </footer>
      </main>
    </div>
  )
}

export default MyProfile
