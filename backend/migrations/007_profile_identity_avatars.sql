-- CampusConnect / 007_profile_identity_avatars.sql
-- Run once against the SHARED Neon database after reviewing with the team.
-- Existing users, passwords, role assignments, bookings, reviews, and tokens are preserved.
-- Cloudinary stores the actual image. Neon stores only its URL and Cloudinary public ID.
BEGIN;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS avatar_public_id TEXT;

-- Stop the migration instead of silently permitting duplicate names by case.
-- Run this read-only query first if desired:
-- SELECT LOWER(username), COUNT(*) FROM public.users
-- GROUP BY LOWER(username) HAVING COUNT(*) > 1;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.users
    GROUP BY LOWER(username)
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Existing case-insensitive duplicate usernames detected. Resolve duplicates before adding the unique index.';
  END IF;
END $$;

-- Guarantees unique usernames even when simultaneous requests race.
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_unique_idx
  ON public.users (LOWER(username));

COMMIT;
