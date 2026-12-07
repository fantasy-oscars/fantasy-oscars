-- Repair WAIVER transactions stamped at the time of their run (ADR 0005,
-- sections 7 to 9).
--
-- A waiver result takes effect at the window's resolution instant, 00:00
-- America/Los_Angeles on the day after the window's last day, however late
-- the run happens. Until now a WAIVER transaction, and so the acquire and
-- release boundaries it made, took the run's now(). A run after midnight
-- therefore opened the add's interval after an occasion on the resolution
-- day, and the add did not score for its claimant.
--
-- This moves such a transaction's occurred_at, and the ownership boundaries
-- it made, back to the resolution instant of its run's window. A run is
-- repaired only when that is safe: no other transaction touched its added or
-- dropped selection between the resolution instant and the run. (Free agency
-- was already closed in that gap; a drop was not.) A run that is not safe is
-- left as it was, and reported in a warning. It stays findable: its WAIVER
-- transactions are still stamped after their resolution instant (see the
-- Circuit waiver runs runbook). Scores are not recomputed here; the runbook
-- rebuilds the ledger of the affected Circuits.
--
-- The history tables are append-only by trigger, so the two update triggers
-- are lifted for this repair alone, inside this migration's transaction.

CREATE TEMP TABLE circuit_waiver_repair_candidate ON COMMIT DROP AS
SELECT t.id AS transaction_id,
       t.circuit_league_id,
       t.add_selection_id,
       t.drop_selection_id,
       t.occurred_at AS old_at,
       r.id AS run_id,
       ((r.window_ends_on + 1)::timestamp AT TIME ZONE 'America/Los_Angeles') AS new_at
FROM public.circuit_transaction t
JOIN public.circuit_waiver_claim c ON c.id = t.claim_id
JOIN public.circuit_waiver_run r ON r.id = c.run_id
WHERE t.kind = 'WAIVER'
  AND t.occurred_at > ((r.window_ends_on + 1)::timestamp AT TIME ZONE 'America/Los_Angeles');

-- A run is repaired whole or not at all: its transactions share one stamp and
-- may chain (one claim dropping what an earlier claim of the run added).
CREATE TEMP TABLE circuit_waiver_repair_unsafe_run ON COMMIT DROP AS
SELECT DISTINCT c.run_id, c.circuit_league_id
FROM circuit_waiver_repair_candidate c
WHERE EXISTS (
  SELECT 1
  FROM public.circuit_transaction o
  WHERE o.circuit_league_id = c.circuit_league_id
    AND o.id <> c.transaction_id
    AND (o.add_selection_id IN (c.add_selection_id, c.drop_selection_id)
         OR o.drop_selection_id IN (c.add_selection_id, c.drop_selection_id))
    -- Between the resolution instant and this transaction, in log order.
    AND o.occurred_at > c.new_at
    AND (o.occurred_at, o.id) < (c.old_at, c.transaction_id)
    AND NOT EXISTS (
      SELECT 1 FROM circuit_waiver_repair_candidate s
      WHERE s.transaction_id = o.id AND s.run_id = c.run_id
    )
);

DO $$
DECLARE
  unsafe text;
  repaired text;
BEGIN
  SELECT string_agg(format('league %s run %s', circuit_league_id, run_id), ', ')
    INTO unsafe FROM circuit_waiver_repair_unsafe_run;
  IF unsafe IS NOT NULL THEN
    RAISE WARNING 'circuit waiver repair skipped, resolve by hand: %', unsafe;
  END IF;
  SELECT string_agg(DISTINCT c.circuit_league_id::text, ', ')
    INTO repaired
    FROM circuit_waiver_repair_candidate c
    WHERE NOT EXISTS (SELECT 1 FROM circuit_waiver_repair_unsafe_run u WHERE u.run_id = c.run_id);
  IF repaired IS NOT NULL THEN
    RAISE NOTICE 'circuit waiver repair moved transactions in leagues: %; rebuild their scores', repaired;
  END IF;
END
$$;

CREATE TEMP TABLE circuit_waiver_repair ON COMMIT DROP AS
SELECT c.transaction_id, c.new_at
FROM circuit_waiver_repair_candidate c
WHERE NOT EXISTS (SELECT 1 FROM circuit_waiver_repair_unsafe_run u WHERE u.run_id = c.run_id);

ALTER TABLE public.circuit_transaction
  DISABLE TRIGGER circuit_transaction_forbid_update_before_update;
ALTER TABLE public.circuit_ownership
  DISABLE TRIGGER circuit_ownership_close_only_before_update;

UPDATE public.circuit_transaction t
SET occurred_at = r.new_at
FROM circuit_waiver_repair r
WHERE t.id = r.transaction_id;

UPDATE public.circuit_ownership o
SET acquired_at = r.new_at
FROM circuit_waiver_repair r
WHERE o.acquired_transaction_id = r.transaction_id;

UPDATE public.circuit_ownership o
SET released_at = r.new_at
FROM circuit_waiver_repair r
WHERE o.released_transaction_id = r.transaction_id;

ALTER TABLE public.circuit_transaction
  ENABLE TRIGGER circuit_transaction_forbid_update_before_update;
ALTER TABLE public.circuit_ownership
  ENABLE TRIGGER circuit_ownership_close_only_before_update;
