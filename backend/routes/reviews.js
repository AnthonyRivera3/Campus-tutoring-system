const express = require('express')
const { requireStudent } = require('../middleware/auth')
const pool = require('../db')

// Tutor ratings and reviews. Mounted at /api.
//
//   GET /api/tutors/:id/reviews
//       public: { average, count, reviews: [{ id, rating, comment,
//       student_name, created_at, updated_at }] }, newest first
//   GET /api/student/reviewable-sessions
//       students only: my finished sessions (ACCEPTED, time slot over), newest
//       first, each with my review for it or null:
//       [{ session_id, tutor_id, tutor_name, starts_at, ends_at,
//          course_code, course_title, review: { rating, comment } | null }]
//   PUT /api/student/session-requests/:id/review   { rating, comment }
//       students only: create or update my review of one finished session
//
// Averages are also included in GET /api/tutors and /api/search (catalog.js).
// Table: migrations/005_tutor_reviews.sql
const router = express.Router()

const MAX_COMMENT_LENGTH = 500

// Turns a URL param like "12" into 12, or null if it isn't a positive integer
function parseId(value) {
  const id = Number(value)
  return Number.isInteger(id) && id > 0 ? id : null
}

router.get('/tutors/:id/reviews', async (req, res) => {
  try {
    const tutorId = parseId(req.params.id)
    if (!tutorId) {
      return res.status(400).json({ message: 'A valid tutor id is required.' })
    }

    const result = await pool.query(
      `SELECT rv.id, rv.rating, rv.comment, rv.created_at, rv.updated_at,
         student.username AS student_name
       FROM tutor_reviews rv
       JOIN users student ON student.id = rv.student_id
       WHERE rv.tutor_id = $1
       ORDER BY rv.created_at DESC`,
      [tutorId]
    )

    const reviews = result.rows
    const total = reviews.reduce((sum, review) => sum + review.rating, 0)

    res.json({
      // One decimal place, e.g. 4.7; null when there are no reviews yet
      average: reviews.length ? Math.round((total / reviews.length) * 10) / 10 : null,
      count: reviews.length,
      reviews,
    })
  } catch (error) {
    console.error('Fetching tutor reviews failed:', error.message)
    res.status(500).json({ message: 'Unable to load reviews.' })
  }
})

router.get('/student/reviewable-sessions', requireStudent, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         r.id AS session_id,
         s.starts_at, s.ends_at,
         tutor.id AS tutor_id, tutor.username AS tutor_name,
         c.code AS course_code, c.title AS course_title,
         rv.rating, rv.comment
       FROM session_requests r
       JOIN availability_slots s ON s.id = r.slot_id
       JOIN users tutor ON tutor.id = s.tutor_id
       LEFT JOIN courses c ON c.course_id = r.course_id
       LEFT JOIN tutor_reviews rv ON rv.session_request_id = r.id
       WHERE r.student_id = $1
         AND r.status = 'ACCEPTED'
         AND s.ends_at <= NOW()
       ORDER BY s.starts_at DESC`,
      [req.user.id]
    )

    res.json(
      result.rows.map(({ rating, comment, ...session }) => ({
        ...session,
        review: rating == null ? null : { rating, comment },
      }))
    )
  } catch (error) {
    console.error('Fetching reviewable sessions failed:', error.message)
    res.status(500).json({ message: 'Unable to load your past sessions.' })
  }
})

router.put('/student/session-requests/:id/review', requireStudent, async (req, res) => {
  try {
    const sessionId = parseId(req.params.id)
    const rating = Number(req.body.rating)
    const comment =
      typeof req.body.comment === 'string' && req.body.comment.trim()
        ? req.body.comment.trim()
        : null

    if (!sessionId) {
      return res.status(400).json({ message: 'A valid session id is required.' })
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be a whole number from 1 to 5.' })
    }

    if (comment && comment.length > MAX_COMMENT_LENGTH) {
      return res.status(400).json({
        message: `Reviews must be ${MAX_COMMENT_LENGTH} characters or fewer.`,
      })
    }

    // The session has to be this student's, accepted, and already over
    const sessionResult = await pool.query(
      `SELECT r.status, s.tutor_id, s.ends_at
       FROM session_requests r
       JOIN availability_slots s ON s.id = r.slot_id
       WHERE r.id = $1 AND r.student_id = $2`,
      [sessionId, req.user.id]
    )

    const session = sessionResult.rows[0]

    if (!session) {
      return res.status(404).json({ message: 'Session not found.' })
    }

    if (session.status !== 'ACCEPTED') {
      return res.status(409).json({ message: 'You can only review sessions that took place.' })
    }

    if (new Date(session.ends_at) > new Date()) {
      return res.status(409).json({ message: 'You can review this session once it has ended.' })
    }

    // One review per session: a second save updates the first
    const result = await pool.query(
      `INSERT INTO tutor_reviews (session_request_id, tutor_id, student_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (session_request_id) DO UPDATE
         SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, updated_at = NOW()
       RETURNING id, session_request_id AS session_id, rating, comment, created_at, updated_at`,
      [sessionId, session.tutor_id, req.user.id, rating, comment]
    )

    res.json(result.rows[0])
  } catch (error) {
    console.error('Saving review failed:', error.message)
    res.status(500).json({ message: 'Unable to save your review. Please try again.' })
  }
})

module.exports = router
