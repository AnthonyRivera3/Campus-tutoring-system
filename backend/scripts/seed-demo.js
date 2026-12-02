// Fills the database with demo tutors, students, courses taught, open times,
// past sessions with ratings/reviews, pending requests, and today's sessions,
// so the app looks lived-in for a demo.
//
//   npm run seed:demo          add the demo data (refuses if it's already there)
//   npm run seed:demo:remove   delete the demo data again
//
// Every demo account's email ends in @csi.example.com. example.com is
// reserved for examples, so no real person can own these addresses (nothing
// gets emailed to a stranger if email sending is added later), and removing
// the demo data is a single DELETE: every table cascades from users, so this
// never touches the real accounts or their data.
//
// All demo accounts share one password: DEMO_PASSWORD below.
// Dates are relative to when the script runs (past sessions over the last few
// weeks, open times over the next two weeks, a few sessions today), in this
// machine's time zone. Random choices use a fixed seed, so every run makes
// the same data.
//
// Needs migrations 001-005 (`npm run migrate`) and the courses from 004.
const bcrypt = require('bcryptjs')
const pool = require('../db')

const DEMO_DOMAIN = 'csi.example.com'
const DEMO_PASSWORD = 'CampusDemo2026'

// ---------- People ----------

// quality: how this tutor's ratings tend to go (see RATING_ODDS)
const TUTORS = [
  {
    name: 'Priya Raman', email: 'priya.raman', major: 'Computer Science', year: 'Senior', quality: 'great',
    courses: ['CSC 126', 'CSC 211', 'CSC 228', 'MTH 228'],
    bio: "Senior CS major and TA for CSC 126 last spring. I like drawing things out on the whiteboard, so expect a lot of boxes and arrows when we talk about pointers and linked lists. Happy to help you debug, but I'll make you drive.",
  },
  {
    name: 'Marcus Bell', email: 'mbell27', major: 'Mathematics', year: 'Junior', quality: 'great',
    courses: ['MTH 123', 'MTH 130', 'MTH 231', 'MTH 232'],
    bio: "Math major who failed his first calc quiz and figured out how to turn it around, so I know the feeling. I focus on why the steps work, not just memorizing them. Bring your homework or a practice exam.",
  },
  {
    name: 'Elena Russo', email: 'elena.russo', major: 'English', year: 'Senior', quality: 'great',
    courses: ['ENG 111', 'ENG 151', 'EWR 267', 'EWR 430'],
    bio: "English major with a creative writing focus. I've worked in the Writing Center for two years. I can help with anything from a blank page to a final draft: thesis statements, organization, citations, or workshopping a short story.",
  },
  {
    name: 'Daniel Okafor', email: 'dokafor', major: 'Computer Science', year: 'Graduate', quality: 'good',
    courses: ['CSC 220', 'CSC 326', 'CSC 330', 'CSC 446'],
    bio: "CS master's student. I tutor the upper-level courses: discrete structures, information structures, OO design, and computer architecture. Good fit if you're stuck on a proof, a design project, or anything with assembly.",
  },
  {
    name: 'Sofia Martinez', email: 'sofia.martinez02', major: 'Mathematics', year: 'Senior', quality: 'great',
    courses: ['MTH 233', 'MTH 301', 'MTH 334', 'MTH 338'],
    bio: "Senior math major heading to grad school. I love helping people get comfortable with proofs and linear algebra. We'll go at your pace and work through examples together until it clicks.",
  },
  {
    name: 'Kevin Nguyen', email: 'kevin.nguyen', major: 'Computer Science', year: 'Junior', quality: 'good',
    courses: ['CSC 126', 'CSC 211', 'CSC 220'],
    bio: "Junior in CS. Took CSC 126 and 211 here, so I know the assignments and what the exams look like. Best for intro programming in C++, debugging, and getting started on labs.",
  },
  {
    name: 'Aisha Rahman', email: 'arahman', major: 'Biology', year: 'Junior', quality: 'good',
    courses: ['MTH 113', 'ENG 111', 'ENG 151'],
    bio: "Bio major on the pre-med track. I tutor intro stats and the composition sequence, since I write a lot of lab reports and research papers. Bring your data set or your draft.",
  },
  {
    name: 'Tom Esposito', email: 'tom.esposito', major: 'Business', year: 'Senior', quality: 'mixed',
    courses: ['MTH 102', 'MTH 221', 'EWR 437'],
    bio: "Business major, Staten Island born and raised. I help with business calc and liberal arts math, plus business writing: memos, cover letters, and reports.",
  },
  {
    name: 'Grace Kim', email: 'gracekim.si', major: 'English', year: 'Junior', quality: 'great',
    courses: ['ENG 151', 'EWR 277', 'EWR 313', 'EWR 465'],
    bio: "Journalism student and editor at the campus paper. I can help you find your angle, tighten your lede, and cut a draft down to the word count without losing what matters.",
  },
  {
    name: 'Omar Haddad', email: 'omar.haddad', major: 'Engineering Science', year: 'Senior', quality: 'good',
    courses: ['MTH 231', 'MTH 232', 'MTH 233', 'MTH 334'],
    bio: "Engineering science senior. I use calculus and differential equations every day, so I like connecting the math to real problems. Great if you want lots of practice problems.",
  },
  {
    name: 'Natalie Chen', email: 'natalie.chen', major: 'Computer Science', year: 'Senior', quality: 'great',
    courses: ['CSC 228', 'CSC 346', 'MTH 228', 'MTH 338'],
    bio: "Double major in CS and math. Data structures and algorithms are my favorite thing to tutor, along with automata theory and linear algebra. I'll help you see the patterns behind the problems.",
  },
  {
    name: 'Luis Ortega', email: 'lortega', major: 'Mathematics', year: 'Sophomore', quality: 'mixed',
    courses: ['MTH 102', 'MTH 113', 'MTH 123', 'MTH 130'],
    bio: "Sophomore math major. I tutor the intro courses: college algebra, pre-calc, and stats. Patient with anyone who thinks they're \"not a math person.\"",
  },
]

// needs: the subjects each student gets tutoring in, so a psych major isn't
// booking automata theory
const STUDENTS = [
  { name: 'Jessica Morales', needs: ['math', 'writing'], email: 'jessica.morales', major: 'Nursing', year: 'Sophomore', bio: 'Nursing student. Stats and writing are the two classes I need the most help with this semester.' },
  { name: 'Anthony Russo', needs: ['cs', 'math'], email: 'anthony.russo14', major: 'Computer Science', year: 'Freshman', bio: 'First year CS. Learning C++ and trying not to fall behind on labs.' },
  { name: 'Emily Walsh', needs: ['math', 'writing'], email: 'emily.walsh', major: 'Psychology', year: 'Junior', bio: null },
  { name: 'Christopher Lee', needs: ['cs', 'math'], email: 'clee', major: 'Computer Science', year: 'Sophomore', bio: 'Working on data structures. Pointers still scare me a little.' },
  { name: 'Fatima Ali', needs: ['math', 'writing'], email: 'fatima.ali', major: 'Biology', year: 'Sophomore', bio: 'Bio major, need help with calc and lab report writing.' },
  { name: 'Michael Santoro', needs: ['math', 'writing'], email: 'msantoro', major: 'Accounting', year: 'Junior', bio: null },
  { name: 'Ashley Johnson', needs: ['writing'], email: 'ashley.johnson', major: 'English', year: 'Freshman', bio: 'I like writing fiction but research papers are a different story.' },
  { name: 'David Cohen', needs: ['math'], email: 'david.cohen', major: 'Mathematics', year: 'Sophomore', bio: 'Math major. Proofs are my current struggle.' },
  { name: 'Brianna Thomas', needs: ['math', 'writing'], email: 'brianna.thomas', major: 'Business', year: 'Junior', bio: null },
  { name: 'Ryan Murphy', needs: ['cs', 'math'], email: 'ryan.murphy', major: 'Engineering Science', year: 'Freshman', bio: 'Engineering student taking Calc I and intro programming at the same time.' },
  { name: 'Yasmin Haddad', needs: ['cs', 'math', 'writing'], email: 'yasmin.h', major: 'Computer Science', year: 'Junior', bio: 'CS junior. Want to get better at algorithms before internship interviews.' },
  { name: 'Joseph Caruso', needs: ['writing', 'math'], email: 'jcaruso', major: 'History', year: 'Senior', bio: null },
  { name: 'Samantha Park', needs: ['math', 'writing'], email: 'samantha.park', major: 'Psychology', year: 'Sophomore', bio: 'Psych major taking intro stats. Not a numbers person, but trying.' },
  { name: 'Kenneth Adeyemi', needs: ['cs'], email: 'kadeyemi', major: 'Computer Science', year: 'Senior', bio: 'Finishing up my CS degree. Computer architecture is the last big hurdle.' },
  { name: 'Olivia Brennan', needs: ['writing', 'math'], email: 'olivia.brennan', major: 'Education', year: 'Junior', bio: 'Future elementary school teacher. Working on my writing and math fundamentals.' },
  { name: 'Mohammed Saleh', needs: ['math', 'cs'], email: 'msaleh', major: 'Engineering Science', year: 'Sophomore', bio: null },
  { name: 'Hannah Goldberg', needs: ['writing'], email: 'hannah.goldberg', major: 'English', year: 'Junior', bio: 'Journalism track. Writing for the campus paper this semester.' },
  { name: 'Victor Petrov', needs: ['math'], email: 'victor.petrov', major: 'Mathematics', year: 'Junior', bio: 'Math major. Linear algebra and diff eq this term.' },
  { name: 'Danielle Rivera', needs: ['math', 'writing'], email: 'danielle.rivera', major: 'Nursing', year: 'Freshman', bio: null },
  { name: 'Jason Wu', needs: ['cs', 'math'], email: 'jason.wu', major: 'Computer Science', year: 'Sophomore', bio: 'CS sophomore, mostly here for CSC 220 and 228.' },
  { name: 'Nicole Ferraro', needs: ['math', 'writing'], email: 'nferraro', major: 'Business', year: 'Sophomore', bio: 'Business major. Business calc is the one class keeping me up at night.' },
  { name: 'Isaiah Brooks', needs: ['math', 'writing'], email: 'isaiah.brooks', major: 'Biology', year: 'Junior', bio: null },
  { name: 'Mei Lin', needs: ['cs', 'math'], email: 'mei.lin', major: 'Computer Science', year: 'Freshman', bio: 'First year CS student. Excited but a little overwhelmed.' },
  { name: 'Gabriel Santos', needs: ['writing'], email: 'gabriel.santos', major: 'Psychology', year: 'Senior', bio: 'Senior writing my thesis. Need help keeping my research paper organized.' },
]

// ---------- Reviews and notes ----------

// Chance of each star rating by tutor quality
const RATING_ODDS = {
  great: [[5, 0.75], [4, 0.22], [3, 0.03]],
  good: [[5, 0.5], [4, 0.38], [3, 0.1], [2, 0.02]],
  mixed: [[5, 0.3], [4, 0.4], [3, 0.22], [2, 0.08]],
}

// Review comments by subject and rating. {course} becomes the course code.
// Each comment is used at most once across all tutors.
const COMMENTS = {
  cs: {
    5: [
      'Walked me through the problem with drawings until it finally clicked. Went into my {course} exam actually feeling ready.',
      "Super patient with my debugging questions. Instead of just fixing my code, showed me how to find the bug myself.",
      'Explained it better than my textbook did. Would book again before every {course} project.',
      'Came in with half-broken code and left understanding why it was broken. Huge help.',
      'Really good at breaking big assignments into small steps. My {course} grade went up a whole letter.',
      'Knew exactly which topics show up on the midterm and drilled me on them.',
      'Chill, friendly, and actually knows the material. Booking again next week.',
      "Explained the hardest topic in {course} in a way that finally made sense. Wish I'd found this tutor at the start of the semester.",
      'Helped me plan out my {course} project before writing any code. Saved me so much time.',
    ],
    4: [
      'Really helpful on the lab, though we ran a little short on time at the end.',
      'Good explanations of {course} concepts. Sometimes went a bit fast, but slowed down when I asked.',
      'Helped me get my project compiling and passing the tests. Would come back.',
      'Solid session, cleared up most of my questions from lecture.',
      "Knowledgeable and friendly. Would've liked a few more practice problems.",
      'Good review session before the quiz. Covered most of what I needed.',
    ],
    3: [
      'Okay session. Helped with the homework but I still feel shaky on the theory.',
      'Nice person, but we spent a lot of the hour setting up my laptop.',
      'Helpful for the basics, less so for the harder {course} material.',
    ],
    2: [
      "Showed up 15 minutes late and we didn't get through what I needed.",
    ],
  },
  math: {
    5: [
      'Finally understand the material from this unit. Explained every step and never made me feel dumb for asking.',
      'Went through three past {course} exams with me. Got a B+ on the midterm after failing the first quiz.',
      'Amazing at explaining why the formulas work, not just how to use them.',
      'So patient. I asked the same question five different ways and got a clear answer every time.',
      "Made proofs feel way less scary. Great at showing how to start when you're stuck.",
      'Helped me set up the problems on my {course} homework and check my work. Super clear.',
      'Drew pictures and graphs for everything and it finally made sense.',
      "Best tutor I've had at CSI. Organized, encouraging, and really knows {course}.",
      'Turned a page of confusing notes into a one-page study sheet with me. Lifesaver before the final.',
    ],
    4: [
      'Clear explanations and lots of practice problems. Sometimes moved on a bit quickly.',
      'Good session for exam review. Helped me figure out which topics to focus on.',
      "Really knows the material. Would've liked more time on word problems.",
      'Helpful with the homework problems I was stuck on. Will book again before the final.',
      'Friendly and prepared. Went a little over my head at the start but adjusted.',
      'Good at spotting where my algebra went wrong. Learned to check my own work.',
    ],
    3: [
      'Helped with the homework but I wanted more of the concepts behind it.',
      'Decent session. We only got through half of what I brought.',
      'Knows the material but explanations were hard to follow sometimes.',
    ],
    2: [
      'Felt rushed, and some of the answers we worked out turned out to be wrong.',
    ],
  },
  writing: {
    5: [
      'Helped me turn a messy draft into an essay with an actual thesis. Got an A- on the paper.',
      'Great at asking questions that made me figure out what I was really trying to argue.',
      'Really helped with my research paper citations. MLA finally makes sense.',
      'Gave honest, specific feedback on my draft without rewriting it for me. Exactly what I needed.',
      'My {course} professor said my second draft was a huge improvement. Thank you!',
      'Helped me outline before writing, which saved me hours. Booking again for the next paper.',
      'Super encouraging and great with feedback on flow and transitions.',
      'Workshopped my draft and gave me ideas I never would have thought of.',
    ],
    4: [
      'Good feedback on structure. Would have liked more help with grammar too.',
      'Helpful session on my thesis statement. A bit short on time for the conclusion.',
      'Really nice and gave useful notes. Will come back before the final portfolio.',
      'Helped me cut my essay down to the word limit without losing my main points.',
      'Solid advice on my opening paragraph and how to grab the reader.',
    ],
    3: [
      'Fine for proofreading, but I was hoping for help with the bigger picture.',
      "Helpful, but focused on sections I'd already fixed.",
      'Okay session. Some good tips but it felt a bit unstructured.',
    ],
    2: [
      "Mostly just fixed commas. Didn't really help with my argument.",
    ],
  },
}

// What students write when requesting a time, by subject
const REQUEST_NOTES = {
  cs: [
    "My lab won't compile and it's due Friday.",
    'Can we go over the practice exam?',
    'Stuck on the current assignment and could use a second pair of eyes.',
    'Want to review everything since the midterm.',
    'Need help planning my project before I start coding.',
    "I keep getting the wrong output and can't figure out why.",
  ],
  math: [
    'Can we go over the practice midterm?',
    'Stuck on problem set 5, especially the last two questions.',
    'Want to review for the final.',
    "I don't know how to start some of these problems. Can we do examples?",
    'Can you check my homework before I hand it in?',
    'I lost points on the last quiz and want to understand what I did wrong.',
  ],
  writing: [
    'Could you look over my essay draft?',
    'Need help outlining my research paper.',
    'Can we work on my thesis statement?',
    'I have a first draft and want feedback on my intro.',
    'Need help with MLA citations for my paper.',
    'My paper is way over the word limit. Help me cut it down?',
  ],
}

// ---------- Helpers ----------

// Small seeded random number generator (mulberry32), so every run makes the same data
function makeRandom(seed) {
  let a = seed
  return function random() {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const random = makeRandom(20261202)
const pick = (list) => list[Math.floor(random() * list.length)]
const between = (min, max) => min + Math.floor(random() * (max - min + 1))
const chance = (p) => random() < p

function subjectOf(code) {
  if (code.startsWith('CSC')) return 'cs'
  if (code.startsWith('MTH')) return 'math'
  return 'writing'
}

function pickRating(quality) {
  let roll = random()
  for (const [rating, odds] of RATING_ODDS[quality]) {
    if (roll < odds) return rating
    roll -= odds
  }
  return 4
}

// An unused comment for this subject/rating, or null when they've run out
function takeComment(subject, rating, courseCode) {
  const pool = COMMENTS[subject][rating]
  if (!pool || pool.length === 0) return null
  const comment = pool.splice(Math.floor(random() * pool.length), 1)[0]
  return comment.replace('{course}', courseCode || 'this class')
}

// A date `daysFromToday` days away (negative = past) at a local hour:minute
function at(daysFromToday, hour, minute = 0) {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysFromToday, hour, minute)
}

const isWeekend = (date) => date.getDay() === 0 || date.getDay() === 6
const addMinutes = (date, minutes) => new Date(date.getTime() + minutes * 60000)
const addHours = (date, hours) => addMinutes(date, hours * 60)

const SESSION_HOURS = [10, 11, 12, 13, 14, 15, 16, 17, 18]

// ---------- Seeding ----------

async function seed() {
  const existing = await pool.query(
    'SELECT COUNT(*)::int AS n FROM users WHERE email LIKE $1',
    [`%@${DEMO_DOMAIN}`]
  )
  if (existing.rows[0].n > 0) {
    console.log(`Demo data is already there (${existing.rows[0].n} accounts). Run "npm run seed:demo:remove" first to start over.`)
    return
  }

  const courseRows = await pool.query('SELECT course_id, code FROM courses')
  const courseIds = new Map(courseRows.rows.map((row) => [row.code, row.course_id]))
  const missing = [...new Set(TUTORS.flatMap((t) => t.courses))].filter((code) => !courseIds.has(code))
  if (missing.length > 0) {
    throw new Error(`These courses aren't in the database: ${missing.join(', ')}. Run "npm run migrate" first.`)
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12)
  const now = new Date()
  const counts = { tutors: 0, students: 0, slots: 0, pastSessions: 0, reviews: 0, pending: 0, upcoming: 0, today: 0, declined: 0, cancelled: 0 }

  // Everything in one transaction: either all the demo data goes in or none
  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    async function addUser(person, role) {
      // Accounts "created" at some point in the fall semester
      const createdAt = at(-between(50, 100), between(9, 21), between(0, 59))
      const result = await client.query(
        `INSERT INTO users (username, email, password_hash, role, major, year, bio, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [person.name, `${person.email}@${DEMO_DOMAIN}`, passwordHash, role,
          person.major, person.year, person.bio, createdAt]
      )
      return result.rows[0].id
    }

    async function addSlot(tutorId, startsAt, minutes) {
      const result = await client.query(
        `INSERT INTO availability_slots (tutor_id, starts_at, ends_at, created_at)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [tutorId, startsAt, addMinutes(startsAt, minutes), addHours(startsAt, -between(48, 240))]
      )
      counts.slots++
      return result.rows[0].id
    }

    async function addRequest({ slotId, studentId, courseCode, note, status, createdAt, respondedAt = null, cancelledAt = null }) {
      const result = await client.query(
        `INSERT INTO session_requests
           (slot_id, student_id, course_id, note, status, created_at, responded_at, cancelled_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [slotId, studentId, courseCode ? courseIds.get(courseCode) : null, note,
          status, createdAt, respondedAt, cancelledAt]
      )
      return result.rows[0].id
    }

    const studentsBySubject = { cs: [], math: [], writing: [] }
    for (const student of STUDENTS) {
      const id = await addUser(student, 'STUDENT')
      for (const subject of student.needs) studentsBySubject[subject].push(id)
      counts.students++
    }

    for (const [index, tutor] of TUTORS.entries()) {
      const tutorId = await addUser(tutor, 'TUTOR')
      counts.tutors++

      for (const code of tutor.courses) {
        await client.query(
          'INSERT INTO tutor_courses (tutor_id, course_id) VALUES ($1, $2)',
          [tutorId, courseIds.get(code)]
        )
      }

      // Don't give one tutor two slots at the same day and hour
      const usedTimes = new Set()
      function freeTime(daysFrom, daysTo) {
        for (let tries = 0; tries < 50; tries++) {
          const day = between(daysFrom, daysTo)
          const hour = pick(SESSION_HOURS)
          const start = at(day, hour, pick([0, 0, 30]))
          const key = `${day}-${hour}`
          if (!isWeekend(start) && !usedTimes.has(key)) {
            usedTimes.add(key)
            return start
          }
        }
        return null
      }

      // A course this tutor teaches (sometimes students don't say which)
      const courseFor = () => (chance(0.85) ? pick(tutor.courses) : null)
      const subjectFor = (code) => subjectOf(code || tutor.courses[0])
      // A student who gets tutoring in this subject
      const studentFor = (code) => pick(studentsBySubject[subjectFor(code)])
      // A note for the request; `avoid` keeps two students on one slot from
      // writing the exact same thing
      function noteFor(code, avoid = new Set()) {
        if (!chance(0.7)) return null
        const options = REQUEST_NOTES[subjectFor(code)].filter((note) => !avoid.has(note))
        const note = pick(options)
        avoid.add(note)
        return note
      }

      // Past sessions that happened, most of them reviewed
      const pastCount = between(4, 8)
      for (let i = 0; i < pastCount; i++) {
        const start = freeTime(-42, -2)
        if (!start) continue
        const minutes = pick([60, 60, 90])
        const slotId = await addSlot(tutorId, start, minutes)
        const code = courseFor()
        const studentId = studentFor(code)
        const requestedAt = addHours(start, -between(24, 120))
        const sessionId = await addRequest({
          slotId, studentId, courseCode: code, note: noteFor(code), status: 'ACCEPTED',
          createdAt: requestedAt, respondedAt: addHours(requestedAt, between(1, 20)),
        })
        counts.pastSessions++

        if (chance(0.8)) {
          const rating = pickRating(tutor.quality)
          const comment = chance(0.8) ? takeComment(subjectFor(code), rating, code) : null
          const reviewedAt = addHours(addMinutes(start, minutes), between(2, 40))
          await client.query(
            `INSERT INTO tutor_reviews
               (session_request_id, tutor_id, student_id, rating, comment, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $6)`,
            [sessionId, tutorId, studentId, rating, comment, reviewedAt < now ? reviewedAt : now]
          )
          counts.reviews++
        }
      }

      // A past request the tutor declined (that time just went unused)
      if (chance(0.5)) {
        const start = freeTime(-30, -3)
        if (start) {
          const slotId = await addSlot(tutorId, start, 60)
          const code = courseFor()
          const requestedAt = addHours(start, -between(24, 72))
          await addRequest({
            slotId, studentId: studentFor(code), courseCode: code, note: noteFor(code),
            status: 'DECLINED', createdAt: requestedAt, respondedAt: addHours(requestedAt, between(2, 12)),
          })
          counts.declined++
        }
      }

      // The first four tutors have sessions today, set around the time the
      // script runs so the Today tab shows finished, in-progress and upcoming
      // sessions. Hours that would fall outside today are skipped.
      if (index < 4) {
        const offsets = [[-3, 0], [-3, 2], [0, 2], [-4, 3]][index]
        for (const offset of offsets) {
          const hour = now.getHours() + offset
          if (hour < 7 || hour > 22) continue
          const start = at(0, hour)
          usedTimes.add(`0-${hour}`)
          const slotId = await addSlot(tutorId, start, 60)
          const code = courseFor()
          const requestedAt = addHours(start, -between(30, 96))
          await addRequest({
            slotId, studentId: studentFor(code), courseCode: code, note: noteFor(code),
            status: 'ACCEPTED', createdAt: requestedAt, respondedAt: addHours(requestedAt, between(1, 10)),
          })
          counts.today++
        }
      }

      // Upcoming open times: some open, some requested, some already booked
      const futureCount = between(4, 7)
      for (let i = 0; i < futureCount; i++) {
        const start = freeTime(1, 13)
        if (!start) continue
        const slotId = await addSlot(tutorId, start, pick([60, 60, 90]))
        const roll = random()

        if (roll < 0.35) {
          // One or two students asking for this time
          const askers = new Map() // studentId -> course code
          const firstCode = courseFor()
          askers.set(studentFor(firstCode), firstCode)
          if (chance(0.25)) {
            const secondCode = courseFor()
            askers.set(studentFor(secondCode), secondCode)
          }
          const notesUsed = new Set()
          for (const [studentId, code] of askers) {
            await addRequest({
              slotId, studentId, courseCode: code, note: noteFor(code, notesUsed), status: 'PENDING',
              createdAt: addHours(now, -between(1, 48)),
            })
            counts.pending++
          }
        } else if (roll < 0.6) {
          const code = courseFor()
          const requestedAt = addHours(now, -between(12, 96))
          await addRequest({
            slotId, studentId: studentFor(code), courseCode: code, note: noteFor(code), status: 'ACCEPTED',
            createdAt: requestedAt, respondedAt: addHours(requestedAt, between(1, 10)),
          })
          counts.upcoming++
        } else if (roll < 0.7) {
          // Booked and then cancelled by the student, so the time is open again
          const code = courseFor()
          const requestedAt = addHours(now, -between(48, 120))
          await addRequest({
            slotId, studentId: studentFor(code), courseCode: code, note: noteFor(code), status: 'CANCELLED',
            createdAt: requestedAt, respondedAt: addHours(requestedAt, between(1, 8)),
            cancelledAt: addHours(now, -between(1, 24)),
          })
          counts.cancelled++
        }
      }
    }

    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }

  console.log('Added demo data:')
  console.log(`  ${counts.tutors} tutors and ${counts.students} students (emails @${DEMO_DOMAIN}, password "${DEMO_PASSWORD}")`)
  console.log(`  ${counts.slots} time slots: ${counts.pastSessions} past sessions (${counts.reviews} reviewed), ${counts.today} sessions today,`)
  console.log(`  ${counts.upcoming} upcoming booked sessions, ${counts.pending} pending requests, ${counts.declined} declined, ${counts.cancelled} cancelled`)
}

async function remove() {
  // Every table cascades from users, so this removes their slots, requests,
  // reviews and courses too. Only accounts on the demo domain match.
  const result = await pool.query(
    'DELETE FROM users WHERE email LIKE $1 RETURNING id',
    [`%@${DEMO_DOMAIN}`]
  )
  console.log(`Removed ${result.rowCount} demo accounts and everything attached to them.`)
}

const run = process.argv.includes('--remove') ? remove : seed

run()
  .catch((error) => {
    console.error('Demo seed failed:', error.message)
    process.exitCode = 1
  })
  .finally(() => pool.end())
