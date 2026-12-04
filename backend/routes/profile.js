const express = require('express')
const multer = require('multer')
const sharp = require('sharp')
const { requireUser } = require('../middleware/auth')
const pool = require('../db')
const { isAvatarStorageConfigured, uploadAvatar, deleteAvatar } = require('../services/avatarStorage')

// Mounted at /api/profile; every route requires the logged-in user's JWT.
// Existing GET / and PUT / keep their original major/year/bio behavior.
// PATCH  /api/profile/username          JSON { username }
// POST   /api/profile/avatar            multipart/form-data field "avatar"
// DELETE /api/profile/avatar            removes own picture
const router = express.Router()
router.use(requireUser)

const YEARS = ['Freshman', 'Sophomore', 'Junior', 'Senior', 'Graduate']
const MAX_MAJOR_LENGTH = 100
const MAX_BIO_LENGTH = 500
const MAX_AVATAR_BYTES = 3 * 1024 * 1024

function cleanText(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT major, year, bio, username, avatar_url FROM users WHERE id = $1',
      [req.user.id]
    )
    if (!result.rows[0]) return res.status(404).json({ message: 'Account not found.' })
    res.json(result.rows[0])
  } catch (error) {
    console.error('Fetching profile failed:', error.message)
    res.status(500).json({ message: 'Unable to load your profile.' })
  }
})

router.put('/', async (req, res) => {
  try {
    const major = cleanText(req.body?.major)
    const year = cleanText(req.body?.year)
    const bio = cleanText(req.body?.bio)

    if (major && major.length > MAX_MAJOR_LENGTH) {
      return res.status(400).json({ message: `Major must be ${MAX_MAJOR_LENGTH} characters or fewer.` })
    }
    if (year && !YEARS.includes(year)) {
      return res.status(400).json({ message: `Year must be one of: ${YEARS.join(', ')}.` })
    }
    if (bio && bio.length > MAX_BIO_LENGTH) {
      return res.status(400).json({ message: `Bio must be ${MAX_BIO_LENGTH} characters or fewer.` })
    }

    const result = await pool.query(
      `UPDATE users SET major = $1, year = $2, bio = $3
       WHERE id = $4 RETURNING major, year, bio, username, avatar_url`,
      [major, year, bio, req.user.id]
    )
    if (!result.rows[0]) return res.status(404).json({ message: 'Account not found.' })
    res.json(result.rows[0])
  } catch (error) {
    console.error('Saving profile failed:', error.message)
    res.status(500).json({ message: 'Unable to save your profile. Please try again.' })
  }
})

// Username changes are independent of the About editor, so they never clear
// major/year/bio when only a username is submitted.
router.patch('/username', async (req, res) => {
  const username = cleanText(req.body?.username)
  if (!username || username.length < 3 || username.length > 30) {
    return res.status(400).json({ message: 'Username must be between 3 and 30 characters.' })
  }

  try {
    const result = await pool.query(
      `UPDATE users SET username = $1 WHERE id = $2
       RETURNING id, username`,
      [username, req.user.id]
    )
    if (!result.rows[0]) return res.status(404).json({ message: 'Account not found.' })
    res.json({ message: 'Username updated.', username: result.rows[0].username })
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'That username is already taken.' })
    }
    console.error('Updating username failed:', error.message)
    res.status(500).json({ message: 'Unable to update username. Please try again.' })
  }
})

// We reject unsupported MIME types early, then actually decode/re-encode the
// file with sharp. Its contents are not trusted just because the name ends in JPG.
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_AVATAR_BYTES, files: 1 },
  fileFilter(req, file, cb) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) {
      return cb(new Error('Choose a JPG, PNG, or WebP image.'))
    }
    cb(null, true)
  },
}).single('avatar')

function parseAvatar(req, res, next) {
  avatarUpload(req, res, (error) => {
    if (!error) return next()
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ message: 'Profile pictures must be 3 MB or smaller.' })
    }
    return res.status(400).json({ message: error.message || 'Invalid image upload.' })
  })
}

router.post('/avatar', parseAvatar, async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Select a profile picture.' })
  if (!isAvatarStorageConfigured()) {
    return res.status(503).json({ message: 'Profile picture storage is not configured yet.' })
  }

  let uploaded = null
  let client = null
  try {
    // Strip EXIF/metadata, normalize format and dimensions. Also verifies that
    // image bytes can actually be decoded; limits unusually large images.
    const imageBuffer = await sharp(req.file.buffer, { limitInputPixels: 25000000 })
      .rotate()
      .resize(512, 512, { fit: 'cover', position: 'attention' })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 85, mozjpeg: true })
      .toBuffer()

    uploaded = await uploadAvatar(imageBuffer, req.user.id)
    client = await pool.connect()
    await client.query('BEGIN')
    const previous = await client.query(
      'SELECT avatar_public_id FROM users WHERE id = $1 FOR UPDATE',
      [req.user.id]
    )
    if (!previous.rows[0]) {
      await client.query('ROLLBACK')
      await deleteAvatar(uploaded.avatar_public_id).catch(() => {})
      return res.status(404).json({ message: 'Account not found.' })
    }
    const priorId = previous.rows[0].avatar_public_id
    await client.query(
      'UPDATE users SET avatar_url = $1, avatar_public_id = $2 WHERE id = $3',
      [uploaded.avatar_url, uploaded.avatar_public_id, req.user.id]
    )
    await client.query('COMMIT')
    // The profile is already saved, so a cloud cleanup issue shouldn't undo it.
    if (priorId && priorId !== uploaded.avatar_public_id) {
      deleteAvatar(priorId).catch(error => console.error('Old avatar cleanup failed:', error.message))
    }
    return res.json({ message: 'Profile picture updated.', avatar_url: uploaded.avatar_url })
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {})
    if (uploaded) await deleteAvatar(uploaded.avatar_public_id).catch(() => {})
    if (error.name === 'Error' && /Input buffer|image|pixel|unsupported|corrupt/i.test(error.message) &&
        !/Cloudinary/i.test(error.message)) {
      return res.status(400).json({ message: 'This image could not be processed. Choose a JPG, PNG, or WebP image.' })
    }
    console.error('Uploading avatar failed:', error.message)
    return res.status(500).json({ message: 'Unable to upload your picture. Please try again.' })
  } finally {
    if (client) client.release()
  }
})

router.delete('/avatar', async (req, res) => {
  let client = null
  try {
    client = await pool.connect()
    await client.query('BEGIN')
    const found = await client.query(
      'SELECT avatar_public_id FROM users WHERE id = $1 FOR UPDATE',
      [req.user.id]
    )
    if (!found.rows[0]) {
      await client.query('ROLLBACK')
      return res.status(404).json({ message: 'Account not found.' })
    }
    await client.query(
      'UPDATE users SET avatar_url = NULL, avatar_public_id = NULL WHERE id = $1',
      [req.user.id]
    )
    await client.query('COMMIT')
    if (found.rows[0].avatar_public_id) {
      deleteAvatar(found.rows[0].avatar_public_id)
        .catch(error => console.error('Avatar removal cleanup failed:', error.message))
    }
    res.json({ message: 'Profile picture removed.', avatar_url: null })
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => {})
    console.error('Removing profile picture failed:', error.message)
    res.status(500).json({ message: 'Unable to remove your picture. Please try again.' })
  } finally {
    if (client) client.release()
  }
})

module.exports = router
