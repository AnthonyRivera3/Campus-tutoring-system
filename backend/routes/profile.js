const express = require('express')
const { requireUser } = require('../middleware/auth')
const pool = require('../db')

// The logged-in user's own profile details. Mounted at /api/profile and
// works for students and tutors. A tutor's details also show on their
// public profile through GET /api/tutors.
//
//   GET /api/profile   -> { major, year, bio }
//   PUT /api/profile   { major, year, bio } -> the saved { major, year, bio }
//
// Columns come from migrations/003_user_profiles.sql.
const router = express.Router()

router.use(requireUser)

const YEARS = ['Freshman', 'Sophomore', 'Junior', 'Senior', 'Graduate']
const MAX_MAJOR_LENGTH = 100
const MAX_BIO_LENGTH = 500

// Trims a text field and turns "" (or a missing field) into null
function cleanText(value) {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT major, year, bio FROM users WHERE id = $1',
      [req.user.id]
    )

    res.json(result.rows[0])
  } catch (error) {
    console.error('Fetching profile failed:', error.message)
    res.status(500).json({ message: 'Unable to load your profile.' })
  }
})

router.put('/', async (req, res) => {
  try {
    const major = cleanText(req.body.major)
    const year = cleanText(req.body.year)
    const bio = cleanText(req.body.bio)

    if (major && major.length > MAX_MAJOR_LENGTH) {
      return res.status(400).json({
        message: `Major must be ${MAX_MAJOR_LENGTH} characters or fewer.`,
      })
    }

    if (year && !YEARS.includes(year)) {
      return res.status(400).json({
        message: `Year must be one of: ${YEARS.join(', ')}.`,
      })
    }

    if (bio && bio.length > MAX_BIO_LENGTH) {
      return res.status(400).json({
        message: `Bio must be ${MAX_BIO_LENGTH} characters or fewer.`,
      })
    }

    const result = await pool.query(
      `UPDATE users
       SET major = $1, year = $2, bio = $3
       WHERE id = $4
       RETURNING major, year, bio`,
      [major, year, bio, req.user.id]
    )

    res.json(result.rows[0])
  } catch (error) {
    console.error('Saving profile failed:', error.message)
    res.status(500).json({ message: 'Unable to save your profile. Please try again.' })
  }
})

module.exports = router
