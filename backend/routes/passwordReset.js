const express = require('express')
const bcrypt = require('bcryptjs')
const crypto = require('node:crypto')
const { rateLimit } = require('express-rate-limit')
const pool = require('../db')
const { isEmailConfigured, sendPasswordResetCode } = require('../services/resetEmail')

const router = express.Router()
const CODE_TTL_MINUTES = 10
const MAX_ATTEMPTS = 5
const GENERIC_SENT = 'If this email is registered, a verification code will be sent shortly.'

// Requests are rate-limited by IP as well as by account (in the database).
const requestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many requests. Try again in 15 minutes.' },
})
const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again in 15 minutes.' },
})

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}
function validEmail(value) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}
function codeDigest(code) {
  // HMAC protects six-digit code hashes if database contents are exposed.
  return crypto.createHmac('sha256', process.env.RESET_CODE_PEPPER).update(code).digest('hex')
}
function tokenDigest(value) {
  return crypto.createHash('sha256').update(value).digest('hex')
}
function equalHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const first = Buffer.from(a.trim(), 'hex')
  const second = Buffer.from(b.trim(), 'hex')
  return first.length === 32 && second.length === 32 && crypto.timingSafeEqual(first, second)
}
function settingsReady(req, res, next) {
  if (!process.env.RESET_CODE_PEPPER || !isEmailConfigured()) {
    return res.status(503).json({ message: 'Password recovery is not configured yet. Contact support.' })
  }
  next()
}

// POST /api/auth/password-reset/request { email }
router.post('/request', requestLimiter, settingsReady, async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  if (!validEmail(email)) return res.status(400).json({ message: 'Enter a valid email address.' })
  try {
    const result = await pool.query('SELECT id, email FROM users WHERE LOWER(email) = LOWER($1)', [email])
    const user = result.rows[0]
    if (!user) return res.json({ message: GENERIC_SENT })

    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0')
    const hash = codeDigest(code)
    // One active challenge per account, with 60-second resend cooldown.
    const inserted = await pool.query(
      `INSERT INTO password_reset_requests
          (user_id, code_hash, expires_at, last_sent_at, attempts, verified_hash, verified_until)
       VALUES ($1, $2, NOW() + INTERVAL '10 minutes', NOW(), 0, NULL, NULL)
       ON CONFLICT (user_id) DO UPDATE SET
          code_hash = EXCLUDED.code_hash,
          expires_at = EXCLUDED.expires_at,
          last_sent_at = EXCLUDED.last_sent_at,
          attempts = 0,
          verified_hash = NULL,
          verified_until = NULL
       WHERE password_reset_requests.last_sent_at < NOW() - INTERVAL '60 seconds'
       RETURNING user_id`,
      [user.id, hash]
    )
    if (inserted.rowCount > 0) {
      try {
        await sendPasswordResetCode(user.email, code)
      } catch (error) {
        console.error('Reset email delivery failed:', error.message)
        await pool.query('DELETE FROM password_reset_requests WHERE user_id = $1 AND code_hash = $2', [user.id, hash])
      }
    }
    // Same answer for registered/non-registered and cooldown cases.
    return res.json({ message: GENERIC_SENT })
  } catch (error) {
    console.error('Requesting password reset failed:', error.message)
    return res.status(500).json({ message: 'Unable to process your request right now.' })
  }
})

// POST /api/auth/password-reset/verify { email, code }
// Returns an opaque, short-lived token ONLY after a valid code is verified.
router.post('/verify', verifyLimiter, settingsReady, async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const code = req.body?.code
  if (!validEmail(email) || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ message: 'Enter the six-digit code from your email.' })
  }
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query(
      `SELECT pr.user_id, pr.code_hash, pr.expires_at, pr.attempts
       FROM password_reset_requests pr
       JOIN users u ON u.id = pr.user_id
       WHERE LOWER(u.email) = LOWER($1)
       FOR UPDATE OF pr`, [email]
    )
    const record = result.rows[0]
    if (!record || !record.code_hash || new Date(record.expires_at) <= new Date() || record.attempts >= MAX_ATTEMPTS) {
      await client.query('ROLLBACK')
      return res.status(400).json({ message: 'The code is invalid or expired. Request a new one.' })
    }
    if (!equalHex(record.code_hash, codeDigest(code))) {
      await client.query(
        `UPDATE password_reset_requests
         SET attempts = LEAST(attempts + 1, $2)
         WHERE user_id = $1`, [record.user_id, MAX_ATTEMPTS]
      )
      await client.query('COMMIT')
      return res.status(400).json({ message: 'The code is invalid or expired. Request a new one.' })
    }

    const resetToken = crypto.randomBytes(32).toString('base64url')
    await client.query(
      `UPDATE password_reset_requests
       SET code_hash = NULL, verified_hash = $2, verified_until = NOW() + INTERVAL '10 minutes'
       WHERE user_id = $1`,
      [record.user_id, tokenDigest(resetToken)]
    )
    await client.query('COMMIT')
    return res.json({ reset_token: resetToken, message: 'Email verified.' })
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Verifying reset code failed:', error.message)
    return res.status(500).json({ message: 'Unable to verify this code right now.' })
  } finally {
    client.release()
  }
})

// POST /api/auth/password-reset/complete { email, reset_token, password }
router.post('/complete', verifyLimiter, settingsReady, async (req, res) => {
  const email = normalizeEmail(req.body?.email)
  const token = req.body?.reset_token
  const password = req.body?.password
  if (!validEmail(email) || typeof token !== 'string' || token.length < 40 || token.length > 100) {
    return res.status(400).json({ message: 'Your verification has expired. Request another code.' })
  }
  if (typeof password !== 'string' || password.length < 10 || Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ message: 'Use a password with at least 10 characters (72 bytes maximum).' })
  }
  // Avoid a costly bcrypt calculation for clearly invalid tokens.
  // Re-check under a row lock after hashing to prevent token reuse/races.
  try {
    const precheck = await pool.query(
      `SELECT 1 FROM password_reset_requests pr
       JOIN users u ON u.id = pr.user_id
       WHERE LOWER(u.email) = LOWER($1)
         AND pr.verified_hash = $2
         AND pr.verified_until > NOW()`,
      [email, tokenDigest(token)]
    )
    if (precheck.rowCount === 0) {
      return res.status(400).json({ message: 'Your verification has expired. Request another code.' })
    }
  } catch (error) {
    console.error('Checking password reset token failed:', error.message)
    return res.status(500).json({ message: 'Unable to update your password right now.' })
  }
  const passwordHash = await bcrypt.hash(password, 12)
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await client.query(
      `SELECT pr.user_id, pr.verified_hash, pr.verified_until
       FROM password_reset_requests pr
       JOIN users u ON u.id = pr.user_id
       WHERE LOWER(u.email) = LOWER($1)
       FOR UPDATE OF pr`, [email]
    )
    const record = result.rows[0]
    if (!record || !record.verified_hash || new Date(record.verified_until) <= new Date() ||
        !equalHex(record.verified_hash, tokenDigest(token))) {
      await client.query('ROLLBACK')
      return res.status(400).json({ message: 'Your verification has expired. Request another code.' })
    }

    // Invalidate previously issued JWTs by increasing token_version.
    await client.query(
      `UPDATE users SET password_hash = $1, token_version = token_version + 1
       WHERE id = $2`, [passwordHash, record.user_id]
    )
    await client.query('DELETE FROM password_reset_requests WHERE user_id = $1', [record.user_id])
    await client.query('COMMIT')
    return res.json({ message: 'Password updated. You can sign in now.' })
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Completing password reset failed:', error.message)
    return res.status(500).json({ message: 'Unable to update your password right now.' })
  } finally {
    client.release()
  }
})

module.exports = router
