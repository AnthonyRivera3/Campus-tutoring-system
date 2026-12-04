// HTML and plain-text emails for CampusConnect booking events.
// The times are displayed in the campus time zone, not the server's time zone.
const CAMPUS_TIME_ZONE = process.env.CAMPUS_TIME_ZONE || 'America/New_York'

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function sessionDate(startsAt) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: CAMPUS_TIME_ZONE,
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  }).format(new Date(startsAt))
}

function sessionTime(startsAt, endsAt) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: CAMPUS_TIME_ZONE, hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  })
  return `${formatter.format(new Date(startsAt))} – ${formatter.format(new Date(endsAt))}`
}

function buildTutoringEmail(details) {
  const {
    event, studentName = 'Student', tutorName = 'Tutor',
    courseCode, courseTitle, startsAt, endsAt,
  } = details

  const messages = {
    REQUEST_CREATED: {
      subject: 'CampusConnect | New tutoring request',
      eyebrow: 'NEW REQUEST',
      title: 'You have a new tutoring request',
      intro: `${studentName} has requested a tutoring session with you. Open CampusConnect to accept or decline it.`,
    },
    REQUEST_ACCEPTED: {
      subject: 'CampusConnect | Your tutoring session is confirmed',
      eyebrow: 'SESSION CONFIRMED',
      title: 'Your tutoring session is confirmed',
      intro: `${tutorName} has accepted your tutoring request. Your session is now booked.`,
    },
    REQUEST_DECLINED: {
      subject: 'CampusConnect | Tutoring request declined',
      eyebrow: 'REQUEST UPDATE',
      title: 'Your tutoring request was declined',
      intro: `${tutorName} was unable to accept your request. You can find another available time in CampusConnect.`,
    },
    REQUEST_AUTO_DECLINED: {
      subject: 'CampusConnect | Tutoring request update',
      eyebrow: 'REQUEST UPDATE',
      title: 'This time slot is no longer available',
      intro: `Another request for this time was accepted. You can choose another available time with ${tutorName}.`,
    },
    STUDENT_CANCELLED: {
      subject: 'CampusConnect | Student cancelled a session',
      eyebrow: 'CANCELLATION',
      title: 'A confirmed session was cancelled',
      intro: `${studentName} cancelled a confirmed tutoring session with you. That time is now available for new requests.`,
    },
    TUTOR_CANCELLED: {
      subject: 'CampusConnect | Tutor cancelled your session',
      eyebrow: 'CANCELLATION',
      title: 'Your tutoring session was cancelled',
      intro: `${tutorName} cancelled your confirmed tutoring session. You can find another available time in CampusConnect.`,
    },
  }

  const message = messages[event]
  if (!message) throw new Error(`Unknown notification event: ${event}`)

  const course = courseCode
    ? `${courseCode}${courseTitle ? ` · ${courseTitle}` : ''}`
    : 'No course specified'
  const date = sessionDate(startsAt)
  const time = sessionTime(startsAt, endsAt)

  const plain = [
    message.title, '', message.intro, '',
    `Student: ${studentName}`,
    `Tutor: ${tutorName}`,
    `Course: ${course}`,
    `Date: ${date}`,
    `Time: ${time}`,
    '', 'Open CampusConnect for your latest booking details.',
    'This is an automated notification; please do not reply.',
  ].join('\n')

  const detailsRows = [
    ['Student', studentName], ['Tutor', tutorName],
    ['Course', course], ['Date', date], ['Time', time],
  ].map(([label, value]) => `<tr><td style="padding:10px 0;color:#64748b;width:95px;vertical-align:top;font-size:13px">${escapeHtml(label)}</td><td style="padding:10px 0;color:#111d3b;font-weight:600;font-size:14px">${escapeHtml(value)}</td></tr>`).join('')

  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:28px 12px;background:#f8f6f2;font-family:Segoe UI,Arial,sans-serif;color:#111d3b">
    <div style="max-width:560px;margin:auto;background:#fff;border:1px solid #e0e5f0;border-radius:18px;overflow:hidden">
      <div style="background:#111d3b;padding:25px 30px;color:#fff;font-size:23px;font-weight:700">Campus<span style="color:#8cb0ff">Connect</span></div>
      <div style="padding:30px">
        <div style="font-size:11px;color:#2955db;font-weight:800;letter-spacing:2px;margin-bottom:12px">${escapeHtml(message.eyebrow)}</div>
        <h1 style="font-size:25px;line-height:1.3;margin:0 0 12px;color:#111d3b">${escapeHtml(message.title)}</h1>
        <p style="color:#52627d;line-height:1.7;margin:0 0 22px">${escapeHtml(message.intro)}</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;background:#f6f8ff;border:1px solid #e2e9ff;border-radius:12px"><tbody><tr><td style="padding:18px 22px"><table role="presentation" cellpadding="0" cellspacing="0" style="width:100%">${detailsRows}</table></td></tr></tbody></table>
        <p style="font-size:13px;line-height:1.7;color:#64748b;margin:22px 0 0">Open CampusConnect for your latest booking details. This email was sent automatically.</p>
      </div>
    </div>
  </body></html>`
  return { subject: message.subject, text: plain, html }
}

module.exports = { buildTutoringEmail }
