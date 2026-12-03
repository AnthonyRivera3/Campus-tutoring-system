-- Ratings and reviews students leave for tutors after a session.
-- Safe to run more than once. Apply with: cd backend && npm run migrate
--
-- A review belongs to one finished session (an ACCEPTED session_request whose
-- time slot has ended), so a student can only review tutors they actually met
-- with, and only once per session (they can edit it afterwards).
-- routes/reviews.js enforces the "finished, accepted, your own" rules.
--
-- tutor_id and student_id are copied from the session so averages and lists
-- don't need to join through slots every time.

CREATE TABLE IF NOT EXISTS tutor_reviews (
  id SERIAL PRIMARY KEY,
  session_request_id INTEGER NOT NULL UNIQUE
    REFERENCES session_requests(id) ON DELETE CASCADE,
  tutor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT CHECK (comment IS NULL OR char_length(comment) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tutor profiles list a tutor's reviews newest first
CREATE INDEX IF NOT EXISTS tutor_reviews_tutor_created_idx
  ON tutor_reviews (tutor_id, created_at DESC);
