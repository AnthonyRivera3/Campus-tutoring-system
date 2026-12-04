-- CampusConnect password recovery. Does not modify existing passwords.
-- Run using the team's migration runner AFTER reviewing its behavior, or run once in Neon SQL Editor.
-- token_version lets a password reset invalidate JWTs issued before the reset.
BEGIN;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.password_reset_requests (
  user_id INTEGER PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  code_hash CHAR(64),
  expires_at TIMESTAMPTZ NOT NULL,
  last_sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  attempts SMALLINT NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  verified_hash CHAR(64),
  verified_until TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS password_reset_requests_expiry_idx
  ON public.password_reset_requests (expires_at);

COMMIT;
