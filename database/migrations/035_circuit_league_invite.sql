-- Invites to a full awards season (a Circuit league). Kept apart from
-- season_invite, which keys on season_id (ADR 0005: no Circuit table
-- references a Season table). The two kinds mirror season invites: a
-- PLACEHOLDER is a shareable link claimed by token; a USER_TARGETED invite
-- names one user and lands in their inbox. Claiming one makes the user a
-- league member if they are not one yet, then a member of the season.

CREATE TABLE public.circuit_league_invite (
  id bigserial PRIMARY KEY,
  circuit_league_id bigint NOT NULL
    REFERENCES public.circuit_league(id) ON DELETE CASCADE,
  intended_user_id bigint NULL REFERENCES public.app_user(id) ON DELETE CASCADE,
  token_hash character(64) NULL,
  kind text NOT NULL,
  status text NOT NULL DEFAULT 'PENDING',
  label text NULL,
  created_by_user_id bigint NOT NULL REFERENCES public.app_user(id) ON DELETE CASCADE,
  claimed_by_user_id bigint NULL REFERENCES public.app_user(id) ON DELETE SET NULL,
  claimed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT circuit_league_invite_kind_check
    CHECK (kind IN ('PLACEHOLDER', 'USER_TARGETED')),
  CONSTRAINT circuit_league_invite_status_check
    CHECK (status IN ('PENDING', 'CLAIMED', 'REVOKED', 'DECLINED')),
  CONSTRAINT circuit_league_invite_kind_shape_check CHECK (
    (kind = 'PLACEHOLDER' AND token_hash IS NOT NULL AND intended_user_id IS NULL)
    OR (kind = 'USER_TARGETED' AND token_hash IS NULL AND intended_user_id IS NOT NULL)
  ),
  CONSTRAINT circuit_league_invite_token_key UNIQUE (token_hash)
);

CREATE INDEX circuit_league_invite_league_idx
  ON public.circuit_league_invite (circuit_league_id);

-- One pending invite per user per season.
CREATE UNIQUE INDEX circuit_league_invite_pending_user_key
  ON public.circuit_league_invite (circuit_league_id, intended_user_id)
  WHERE kind = 'USER_TARGETED' AND status = 'PENDING';

CREATE INDEX circuit_league_invite_inbox_idx
  ON public.circuit_league_invite (intended_user_id)
  WHERE status = 'PENDING';

CREATE TRIGGER circuit_league_invite_touch_updated_at
  BEFORE UPDATE ON public.circuit_league_invite
  FOR EACH ROW EXECUTE FUNCTION public.touch_season_invite_updated_at();
