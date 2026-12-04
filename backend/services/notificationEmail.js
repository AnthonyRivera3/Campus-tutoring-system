const nodemailer = require('nodemailer')
const { isEmailConfigured } = require('./resetEmail')
const { buildTutoringEmail } = require('./templates/tutoringEmails')

function createTransport() {
  if (!isEmailConfigured()) throw new Error('Booking notification SMTP is not configured')
  const port = Number(process.env.SMTP_PORT)
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    connectionTimeout: 12000,
    greetingTimeout: 12000,
    socketTimeout: 16000,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  })
}

async function sendNotification(details) {
  if (!details.to) throw new Error('Booking notification has no recipient')
  const mail = buildTutoringEmail(details)
  return createTransport().sendMail({
    from: process.env.SMTP_FROM,
    to: details.to,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  })
}

// Intentionally never rejects: the database action is already committed, and
// SMTP failures must not make the frontend retry and duplicate an action.
// Failed sends are logged, but this simple implementation does not retry them.
async function sendNotificationsSafely(notifications) {
  await Promise.all(notifications.map(async (details) => {
    try {
      await sendNotification(details)
    } catch (error) {
      console.error(`Booking email failed (${details.event}, request ${details.requestId}):`, error.message)
    }
  }))
}

module.exports = { sendNotificationsSafely }
