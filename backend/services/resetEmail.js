const nodemailer = require('nodemailer')

function isEmailConfigured() {
  return Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_PORT &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    process.env.SMTP_FROM
  )
}

async function sendPasswordResetCode(to, code) {
  if (!isEmailConfigured()) throw new Error('SMTP is not configured')

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  })

  // No reset code or reset token is sent to the app other than through email.
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject: 'CampusConnect password reset code',
    text: `Your CampusConnect password reset code is ${code}.\n\nIt expires in 10 minutes. If you did not request this, you can ignore this email. Never share this code.`,
    html: `<!doctype html><html><body style="margin:0;background:#f8f6f2;padding:32px;font-family:Segoe UI,Arial,sans-serif;color:#111d3b">
      <div style="max-width:500px;margin:auto;background:#fff;border:1px solid #e0e5f0;border-radius:18px;overflow:hidden">
        <div style="background:#111d3b;padding:24px 30px;color:#fff;font-size:23px;font-weight:700">Campus<span style="color:#8cb0ff">Connect</span></div>
        <div style="padding:30px"><h1 style="font-size:24px;margin:0 0 12px">Reset your password</h1>
        <p style="line-height:1.7;color:#596780">Use this code to verify your identity and choose a new password.</p>
        <p style="background:#edf2ff;border:1px solid #d9e4ff;padding:18px;text-align:center;letter-spacing:8px;font-size:30px;font-weight:800;border-radius:12px">${code}</p>
        <p style="font-size:14px;color:#596780;line-height:1.7">Expires in 10 minutes. If you did not request it, ignore this message. Never share your code.</p>
        </div></div></body></html>`,
  })
}

module.exports = { isEmailConfigured, sendPasswordResetCode }
