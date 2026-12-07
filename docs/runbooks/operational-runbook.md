# Operational Runbook (Prod)

Purpose: quick reference for deploying, rolling back, validating health, and basic troubleshooting of the Fantasy Oscars production stack on Render.

## Environments & Endpoints

- API: <https://api.fantasy-oscars.com>
- Frontend: <https://www.fantasy-oscars.com>
- Health: <https://api.fantasy-oscars.com/health>

## Deploy

### Backend (API, Render Web Service)

1. Merge to `main` (auto-deploy on Render).
2. Verify deploy event in Render → Service → Events.
3. Smoke: `curl -sS https://api.fantasy-oscars.com/health`.

### Frontend (Render Static Site)

1. Merge to `main` (auto-deploy on Render).
2. Verify deploy event.
3. Smoke: load <https://www.fantasy-oscars.com> and check Network `/auth/me` hits the API.

## Rollback

- Backend: Render → API service → Deploys → Redeploy previous successful commit.
- Frontend: Render → Static Site → Deploys → Redeploy previous successful commit.

## Health & Smoke Checklist

Run these after deploys or incidents:

1. API health: `curl -sS https://fantasy-oscars-api-prod.onrender.com/health`
2. Auth unauth path: `curl -i https://api.fantasy-oscars.com/auth/me` (expect 401 JSON)
3. 404 JSON: `curl -i https://api.fantasy-oscars.com/does-not-exist` (expect JSON NOT_FOUND)
4. CORS preflight (frontend):

```bash
curl -i -X OPTIONS 'https://api.fantasy-oscars.com/auth/me' \
  -H 'Origin: https://www.fantasy-oscars.com' \
  -H 'Access-Control-Request-Method: GET'
```

## Logs

- Backend logs: Render → API service → Logs.
- Frontend (static) has no runtime logs; failures show in browser console/Network.

For hosting topology, origins, and secrets, see [deployment runbook](deployment.md).

Go-live gate: follow [go-live checklist & smoke plan](go-live.md) before opening traffic.

## Config (must-have env vars)

- API: `DATABASE_URL`, `AUTH_SECRET`, `CORS_ALLOWED_ORIGINS`, `REALTIME_ENABLED` (optional, default true).
- Frontend: `VITE_API_BASE=https://api.fantasy-oscars.com`

## Troubleshooting Cheatsheet

- Health returns 500: check API logs for stack/error code.
- 401 on `/auth/me` while logged in: likely missing/expired auth cookie or wrong API base in frontend.
- CORS errors in browser: ensure `CORS_ALLOWED_ORIGINS` includes the frontend origin; redeploy API.
- DB connection errors: confirm `DATABASE_URL` password matches the current Postgres user password.
- Build failures (frontend): re-run `pnpm install && pnpm run build --filter @fantasy-oscars/web` locally to reproduce.

## Annual Ceremony Rollover (example: archive 2026 → create 2027)

Goal: close out the prior ceremony, keep its data readable, and stand up the next ceremony with drafting opened for new seasons.

### Guardrails & lock rule

- Ceremony status runs `DRAFT → PUBLISHED → ACTIVE → LOCKED → ARCHIVED`. Seasons and drafts can be created only while the ceremony is `ACTIVE` (open for leagues).
- Drafting is locked for a ceremony once results entry begins (winners are saved) and remains locked through finalization and archival.
- Existing seasons/drafts tied to an older ceremony stay visible historically; new drafts should be created on new seasons tied to the new ceremony.

### Prereqs

- Admin user signed in (UI) or admin token/cookie (API).
- Nominees dataset JSON for the new ceremony (if using bulk upload tooling).

### Steps

1. **Freeze the outgoing ceremony (e.g., 2026)**
   - Ensure all winners are entered in Admin → Results/Winners.
   - Finalize winners (Admin → Results → Finalize winners). This sets `results_finalized_at`; the ceremony stays `LOCKED` and winners become read-only.
   - Archive the ceremony (Admin → Archive). Archive is refused until results are finalized.

2. **Create the new ceremony record**
   - Use Admin → Ceremonies → New ceremony (preferred).
   - Fill identity (name/code/year) and the ceremony date.

3. **Publish the ceremony**
   - Publishing needs only the name and code, so the ceremony can go out with its date before nominations are announced. It is visible to users as "Coming soon", and commissioners can already create seasons and invite players; drafts cannot start until step 4. To take it back, use Withdraw on the Publish step; it is refused while any season exists (`409 CEREMONY_HAS_SEASONS`). See the [admin runbook](admin.md#publishing-withdrawing-and-going-live).
   - Add categories and populate nominees; both stay editable while the ceremony is `PUBLISHED`.

4. **Open for leagues**
   - Admin → Open for leagues. It is refused (`409 CEREMONY_INCOMPLETE`) while any category has no nominee, and the error lists those categories.
   - Opening freezes categories and nominees. Seasons set up while it was published can now start their drafts; new seasons can still be created as usual.

5. **Smoke**
   - Confirm old seasons remain visible.
   - Confirm new ceremony is visible in the Ceremonies index and can be selected when creating a season.

6. **Post-rollover checklist**

- Admin UI: upload nominees success message logged; categories render with radio buttons.
- Admin UI: Winners page shows empty winners and unlocked state.
- Communicate to commissioners that drafts for the new ceremony are now open; remind them drafting will lock immediately when the first winner is saved.

## Circuit nomination and ceremony days

The owner is the only global admin, so these steps are the owner's. Dates and the plan behind them are in the [series plan](../planning/series/plan.md#7-operational-work-outside-code).

**Before opening a Circuit to players.** Create the ceremonies in `DRAFT` with only the mapped categories, create the Circuit, add the ceremonies, group any that share an event, build the Circuit categories, map every edition and enter every nomination and ceremony date. Open the Circuit's **Readiness** tab (`?tab=readiness`): it must show no missing dates, no ceremony without a mapping and no Circuit category that no ceremony supplies (unmapped editions are listed but do not block). Activate the Circuit, then announce it and its rules page (the **Rules** button on each season page) to players.

**On each nomination day:**

1. Import any new films and people from TMDB. Admin film search costs nine TMDB calls per search, so search sparingly.
2. Enter the nominations. The bulk upload works while the ceremony is `DRAFT`.
3. Check the list against the announcement, then publish the ceremony, so winners can be entered later. Until package 01 lands, a published nomination can only be revoked or replaced.
4. On the Circuit's **Readiness** tab, check the ceremony's editions are all mapped; an unmapped edition scores nothing.

**On each ceremony day:**

1. Enter the winner of each mapped category. The first winner locks the ceremony.
2. Finalise when complete.
3. Standings rebuild by themselves after each write and members see them live. If a rebuild failed (`circuit_score_rebuild_failed` in the logs), run the [score rebuild](#circuit-score-rebuild).

**If a date moves.** Change it in the ceremony admin (nominations date or ceremony datetime). The league's windows re-derive at once, scores rebuild and members get a `schedule:update`. Moving a ceremony that an initialised league already uses, or changing a mapping, asks for confirmation naming the affected leagues (409 `CIRCUIT_EDIT_NEEDS_CONFIRMATION` without `?confirm=true`).

**At each window resolution.** Watch the [waiver run](#circuit-waiver-runs) for every league at 00:00 Pacific of the window's resolution day.

## Circuit waiver runs

Waiver windows of full seasons (Circuit leagues) run in the API's waiver scheduler, just after midnight Pacific on each window's resolution day (see [Circuit, waivers](../architecture/circuit.md#waivers-priority-and-chips) and the scheduler settings in the [deployment runbook](deployment.md)).

**Check a run.** In the API logs, search for `circuit_waiver_run_completed` (one line per league and window, with `won`, `lost` and `chips_expired`) and `circuit_waiver_run_failed` (with the error). In the database (`psql "$DATABASE_URL"`):

```sql
-- Runs of one league, newest first.
SELECT id, window_starts_on, status, started_at, completed_at
FROM circuit_waiver_run WHERE circuit_league_id = <id>
ORDER BY window_starts_on DESC;

-- Claims still pending in windows that should have run.
SELECT circuit_league_id, window_starts_on, count(*)
FROM circuit_waiver_claim WHERE status = 'PENDING'
GROUP BY 1, 2 ORDER BY 2;
```

A run is one transaction, so a committed run is always `COMPLETED`; there is no half-finished run to repair. A window that resolved but has no run either has not been checked yet (the next check is within `CIRCUIT_WAIVER_SCHEDULER_INTERVAL_MS`, default 10 minutes) or failed and rolled back. Players see free agency closed until it runs.

**Re-run a stuck window.** Find the error in `circuit_waiver_run_failed` and fix its cause first; the scheduler retries on every check and stops that league's later windows until the failing one succeeds. To run now instead of waiting, from a shell on the API service:

```bash
cd apps/api
DATABASE_URL="$DATABASE_URL" pnpm exec tsx src/scripts/run-circuit-waivers.ts
```

It runs every due window under the scheduler's advisory lock and prints what it ran; `Another instance holds the waiver lock` means a check is already running, so wait and look again. Repeating it is safe: a window with a completed run is never run twice. Restarting the API also runs a check at startup. A run from the script sends no live update; players see the results when they next load the page.

Never delete a `circuit_waiver_run` row to force a re-run: its wins are already in the transaction log and rosters.

## Circuit waiver stamps repair

A waiver result takes effect at its window's resolution instant (00:00 Pacific on the resolution day), whenever the run happens, so it is ahead of any scoring occasion that day. Runs before this rule stamped their WAIVER transactions, and the ownership boundaries they made, with the time of the run. A run just after midnight then opened its add after an occasion on the resolution day, and the add did not score for the claimant. Migration `037_circuit_waiver_resolution_instant.sql` moves those stamps back.

**After deploying 037.** The migration repairs ownership, not points. Rebuild the ledger of every Circuit that has a league with waiver transactions (idempotent, so rebuilding all of them is safe), as in the [score rebuild](#circuit-score-rebuild):

```sql
SELECT DISTINCT cl.circuit_id
FROM circuit_transaction t
JOIN circuit_league cl ON cl.id = t.circuit_league_id
WHERE t.kind = 'WAIVER';
```

`POST /admin/circuits/<id>/scores/rebuild` for each id. The migration also prints a notice naming the leagues it moved.

**Runs the migration left alone.** It repairs a run whole or not at all, and skips one when another transaction touched the run's added or dropped selection between the resolution instant and the run (for example the previous owner dropped it at 00:30 and the run, at 01:00, gave it to the claimant). Moving that run to 00:00 would give a selection two owners, so it prints a warning (`circuit waiver repair skipped`) and leaves it. List what remains:

```sql
SELECT t.id, t.circuit_league_id, t.occurred_at,
       ((r.window_ends_on + 1)::timestamp AT TIME ZONE 'America/Los_Angeles') AS resolution_instant
FROM circuit_transaction t
JOIN circuit_waiver_claim c ON c.id = t.claim_id
JOIN circuit_waiver_run r ON r.id = c.run_id
WHERE t.kind = 'WAIVER'
  AND t.occurred_at > ((r.window_ends_on + 1)::timestamp AT TIME ZONE 'America/Los_Angeles')
ORDER BY t.circuit_league_id, t.occurred_at;
```

Each row is a decision for the owner: the occasions on that resolution day were scored with the add arriving late, which is the old behaviour. Fix it only with a reviewed one-off script that also settles the conflicting transaction; the history tables are append-only by trigger.

## Circuit score rebuild

Full-season points live in `circuit_score_entry`, a ledger rebuilt from ownership history, nominations, winners and league weights (see [Circuit, scoring and standings](../architecture/circuit.md#scoring-and-standings)). Writes rebuild it automatically; a failed automatic rebuild logs `circuit_score_rebuild_failed` (or `circuit_score_day_rebuild_failed` from the scheduler) and leaves the write in place.

**Repair a Circuit's points** after such a failure, or after a film consolidation or TMDB person-id change (neither triggers a rebuild): as an admin, `POST /admin/circuits/<id>/scores/rebuild`. It rebuilds every league of the Circuit, returns `{ "rebuild": { "leagues", "occasions", "entries" } }` and writes a `rebuild_circuit_scores` audit row. It is idempotent, so running it again is safe; members see the new standings live.

## Bootstrap First Production Admin (one-time, safe path)

Goal: create/promote a single admin without direct SQL. Uses a one-time secret stored in Render.

Preconditions:

- Render API service has `ADMIN_BOOTSTRAP_SECRET` set to a strong random value.
- Render API service has `DATABASE_URL` configured.

Steps (from Render Shell on the API service):

```bash
export DATABASE_URL="$DATABASE_URL"
export ADMIN_BOOTSTRAP_SECRET="$ADMIN_BOOTSTRAP_SECRET" # Render injects it
pnpm run admin:bootstrap -- \
  --username admin \
  --email admin@example.com \
  --password 'TempAdminP@ss123' \
  --secret "$ADMIN_BOOTSTRAP_SECRET"
```

Behavior:

- Creates the user if missing; otherwise promotes existing user to `is_admin=true`.
- Resets the password to the provided value; logs result to stdout.

Post-steps:

1. Log in via web UI with the admin creds; open Admin section to confirm access.
2. Call an admin endpoint (e.g., set active ceremony) to verify authorization.
3. Rotate `ADMIN_BOOTSTRAP_SECRET` to a new random value or remove it to disable further use.

## Observability (Render)

- **API logs:** Render dashboard → API service → Logs. Use the search box to filter by path snippets (`/drafts`, `/auth`, `/admin`, `/ceremony`). For a time window, set the time filter (e.g., “past 1h”) then search; copy/paste logs for incident notes.
- **Realtime (Socket.IO) checks:**
  - Browser Network tab: websocket upgrade to `https://api.fantasy-oscars.com/socket.io/…` should return 101. Failures show 4xx (auth) or 5xx; check console for CORS errors.
  - Common API error codes: `401/403` (unauthenticated/unauthorized), `409 CEREMONY_INACTIVE` (wrong ceremony), `409 ACTIVE_CEREMONY_NOT_SET`, `409 DRAFTS_LOCKED` (winners entered).
  - Ceremony lifecycle codes: `409 CEREMONY_NOT_ACTIVE` (draft start before the ceremony is open for leagues, or season create while it is still `DRAFT`), `409 CEREMONY_HAS_SEASONS` / `409 CIRCUIT_HAS_SEASONS` (withdraw while seasons exist), `409 CIRCUIT_NOT_LIVE` (full-season draft start before the Circuit is active), `409 CIRCUIT_NOT_PUBLISHED` (Circuit withdraw from any status but `PUBLISHED`), `409 CEREMONY_CONTENT_LOCKED` (category, nomination, or contributor-association edit after it opened when that association affects Circuit person matching; non-person-matching categories allow display-only contributor associations), `409 CEREMONY_NOT_PUBLISHED` (open for leagues or withdraw from any status but `PUBLISHED`), `409 CEREMONY_INCOMPLETE` (open for leagues with categories missing nominees), `409 CEREMONY_RESULTS_FINALIZED` (winner change or second finalize), `409 CEREMONY_RESULTS_NOT_FINALIZED` (archive before finalize).
- **Web runtime errors:** Static site has no server logs; use browser console + Network tab. If a client error corresponds to API failures, correlate timestamps with API logs above.
- **Healthy signals:** `GET /health` returns `{ ok: true, service: "api", status: "healthy" }`; Socket.IO connects without retry loops; `/auth/me` returns 200 for authenticated users and 401 for logged-out sessions.
