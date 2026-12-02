-- Mathematics and Writing courses, so those departments on the student
-- dashboard and booking page have courses in them.
-- Safe to run more than once. Apply with: cd backend && npm run migrate
--
-- Codes and titles are copied from the College of Staten Island undergraduate
-- catalog (https://csi-undergraduate.catalog.cuny.edu/courses, active courses,
-- checked Dec 2026). CSI's writing courses use two prefixes: ENG for the
-- required composition sequence and EWR for English writing electives.
-- The frontend sorts courses into departments by prefix (MTH -> Mathematics,
-- ENG/EWR -> Writing); see courseDepartment() in StudentBookings.jsx.
--
-- course_id is an identity column, so the database numbers new courses.
-- Courses whose code is already in the table are skipped.

INSERT INTO courses (code, title)
SELECT new_course.code, new_course.title
FROM (VALUES
  -- Mathematics
  ('MTH 102', 'Mathematics for Liberal Arts Students'),
  ('MTH 113', 'Introduction to Probability and Statistics'),
  ('MTH 123', 'College Algebra and Trigonometry'),
  ('MTH 130', 'Pre-Calculus Mathematics'),
  ('MTH 221', 'Business Calculus'),
  ('MTH 228', 'Discrete Mathematical Structures for Computer Science'),
  ('MTH 231', 'Analytic Geometry and Calculus I'),
  ('MTH 232', 'Calculus II'),
  ('MTH 233', 'Calculus III'),
  ('MTH 301', 'Introduction to Mathematical Proof'),
  ('MTH 334', 'Differential Equations'),
  ('MTH 338', 'Linear Algebra'),

  -- Writing
  ('ENG 111', 'Introduction to College Writing'),
  ('ENG 111P', 'Introduction to College Writing Plus'),
  ('ENG 151', 'College Writing'),
  ('EWR 267', 'Craft of Creative Writing'),
  ('EWR 277', 'Introduction to Journalism'),
  ('EWR 313', 'Writing for Advertising and Public Relations'),
  ('EWR 430', 'Creative Writing'),
  ('EWR 437', 'Writing in the Business World'),
  ('EWR 465', 'Writing for the Media')
) AS new_course(code, title)
WHERE NOT EXISTS (
  SELECT 1 FROM courses existing WHERE existing.code = new_course.code
)
ON CONFLICT (code) DO NOTHING;
