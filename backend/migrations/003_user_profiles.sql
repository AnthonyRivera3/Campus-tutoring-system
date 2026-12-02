-- Profile details for every account (students and tutors), edited on the
-- frontend's My Profile page through GET/PUT /api/profile.
-- Safe to run more than once. Apply with: cd backend && npm run migrate
--
--   major  free text, e.g. "Computer Science" (up to 100 characters)
--   year   'Freshman', 'Sophomore', 'Junior', 'Senior' or 'Graduate'
--          (checked in routes/profile.js)
--   bio    up to 500 characters (also checked in routes/profile.js)
-- All three are optional and start out NULL, so existing accounts are unchanged.

ALTER TABLE users ADD COLUMN IF NOT EXISTS major VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS year VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT;
