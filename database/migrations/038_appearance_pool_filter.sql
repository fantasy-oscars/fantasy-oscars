-- Appearance: mode_preference becomes the light/dark/either pool filter, and the
-- single-mode policy goes. "theme" and NULL (and anything unexpected) mean either.
UPDATE public.app_user
  SET mode_preference = 'either'
  WHERE mode_preference IS NULL
     OR mode_preference NOT IN ('light', 'dark', 'either');

ALTER TABLE public.app_user
  ALTER COLUMN mode_preference SET DEFAULT 'either',
  ALTER COLUMN mode_preference SET NOT NULL,
  DROP CONSTRAINT IF EXISTS app_user_mode_preference_check,
  ADD CONSTRAINT app_user_mode_preference_check
    CHECK (mode_preference IN ('light', 'dark', 'either')),
  DROP COLUMN IF EXISTS single_mode_policy;
