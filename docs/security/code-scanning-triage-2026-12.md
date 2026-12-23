# Code Scanning Triage: December 2026

## TL;DR

- Code scanning was not enabled on the repository. This change adds the CodeQL workflow
  (`.github/workflows/codeql.yml`) and records the results of a local run made before GitHub's first analysis.
- The local run was on 2026-12-22 with CodeQL CLI 2.27.7, for `javascript-typescript` and `actions`, with each
  language's default query suite and `--build-mode=none`. The same settings as the workflow.
- The run found 56 results: 14 are fixed in this change and 42 are dismissed with a reason. None is left open.
- Nothing found is exploitable as it stands. Two fixes matter to the running app: LIKE-pattern escaping in the search
  helpers and two admin searches, and the email format check, which a crafted string could slow.
- 35 of the dismissals are one rule, `js/missing-rate-limiting`. The API has its own limiters, which CodeQL does not
  recognise, and the remaining routes are behind sign-in.
- GitHub's first run may report alerts that the local run did not. Each needs a disposition after merge.

## Fixed in this change

| Rule                                   | Location                                        | Severity | What it meant here                                                                                                                                             | Fix                                                                                                                                                                 |
| -------------------------------------- | ----------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `js/incomplete-sanitization` (2)       | `apps/api/src/domain/search.ts:8`               | high     | `escapeLike` escaped `%` and `_` but not `\`, the escape character. A search ending in `\` swallowed the closing wildcard and matched wrongly                  | `escapeLike` escapes `\` too. Test: `apps/api/tests/unit/domain/search.test.ts`                                                                                     |
| `js/incomplete-sanitization` (2)       | `apps/api/src/routes/admin/filmsReadList.ts:27` | high     | A private copy of the same escaping                                                                                                                            | Uses `escapeLike`                                                                                                                                                   |
| `js/incomplete-sanitization` (2)       | `apps/api/src/routes/admin/peopleList.ts:17`    | high     | A private copy of the same escaping                                                                                                                            | Uses `escapeLike`                                                                                                                                                   |
| `js/polynomial-redos`                  | `packages/shared/src/auth/validation.ts:38`     | high     | The email format regex backtracks quadratically on input like `!@!.!@!.` repeated. The API accepts bodies up to 100 kB, so one request could tie up the server | The check uses index lookups with the same accept/reject rules. Test: `packages/shared/tests/unit/authValidation.test.ts`, which also times a 200 kB hostile string |
| `actions/missing-workflow-permissions` | `.github/workflows/ci.yml:17`                   | medium   | Job `changes` had no `permissions`, so it got the repository default token                                                                                     | Workflow-level `permissions: contents: read`. Test: `tests/unit/tooling/ci-parity.test.mjs`                                                                         |
| `actions/missing-workflow-permissions` | `.github/workflows/ci.yml:45`                   | medium   | Same, job `checks`                                                                                                                                             | Same fix                                                                                                                                                            |
| `actions/missing-workflow-permissions` | `.github/workflows/ci.yml:61`                   | medium   | Same, job `integration`                                                                                                                                        | Same fix                                                                                                                                                            |
| `actions/missing-workflow-permissions` | `.github/workflows/ci.yml:73`                   | medium   | Same, job `build`                                                                                                                                              | Same fix                                                                                                                                                            |
| `actions/missing-workflow-permissions` | `.github/workflows/ci.yml:85`                   | medium   | Same, job `e2e`                                                                                                                                                | Same fix                                                                                                                                                            |
| `actions/missing-workflow-permissions` | `.github/workflows/ci.yml:99`                   | medium   | Same, job `docs`                                                                                                                                               | Same fix                                                                                                                                                            |
| `actions/missing-workflow-permissions` | `.github/workflows/ci.yml:206`                  | medium   | Same, job `gate`                                                                                                                                               | Same fix                                                                                                                                                            |

`(2)` means CodeQL reported the location twice. The line numbers are those of the code before the fix. A second
local run after the fixes no longer reports any of these.

## Dismissed

All are in the "Dismissals to enter" section below, with the comment to paste for each.

| Rule                                         | Location                                              | Severity | What it means here                                                    | Dismissal reason            |
| -------------------------------------------- | ----------------------------------------------------- | -------- | --------------------------------------------------------------------- | --------------------------- |
| `js/request-forgery`                         | `apps/api/src/lib/tmdb.ts:128`                        | critical | A TMDB film id from the URL ends up in the path of a request to TMDB  | false positive              |
| `js/cors-misconfiguration-for-credentials`   | `apps/api/src/server.ts:85`                           | high     | The CORS origin header echoes the request origin                      | false positive              |
| `js/clear-text-storage-of-sensitive-data`    | `apps/api/src/auth/cookie.ts:33`                      | high     | The signed session token is written to a cookie                       | false positive              |
| `js/incomplete-sanitization`                 | `.github/scripts/tokens-check.mjs:241`                | high     | Brand slugs are escaped for a regular expression without escaping `\` | false positive              |
| `js/insufficient-password-hash`              | `apps/api/src/auth/password.ts:40`                    | high     | The legacy SHA-256 verifier                                           | won't fix                   |
| `js/incomplete-multi-character-sanitization` | `apps/web/tests/unit/ui/markdownFixtures.test.tsx:23` | high     | A test strips `<style>` blocks from rendered HTML                     | used in tests               |
| `js/insecure-randomness`                     | `tests/e2e/season-create.spec.ts:28`                  | high     | `Math.random()` makes part of a test username                         | used in tests               |
| `js/missing-rate-limiting` (35 results)      | see the list below                                    | high     | A signed-in route with no limiter that CodeQL recognises              | false positive or won't fix |

## Dismissals to enter

The orchestrator enters these in GitHub after the first run on main. Comments are within GitHub's 280-character
limit. Locations are those of the code in this change.

### `js/request-forgery`: false positive

- `apps/api/src/lib/tmdb.ts:128`

Comment: `False positive: the host is the constant TMDB_BASE_URL. The only tainted part is a TMDB film id that contenderFilmParam validates as a positive whole number, so it cannot change the host or add path segments.`

### `js/cors-misconfiguration-for-credentials`: false positive

- `apps/api/src/server.ts:85`

Comment: `False positive: the origin is echoed only when it is in the CORS_ALLOWED_ORIGINS allowlist from server config. There is no wildcard, and an origin that is not listed gets no CORS headers.`

### `js/clear-text-storage-of-sensitive-data`: false positive

- `apps/api/src/auth/cookie.ts:33`

Comment: `False positive: this is the session cookie itself. It is HttpOnly, Secure in production and SameSite from config, and the token is signed with the server secret. A cookie is the intended place for it.`

### `js/incomplete-sanitization`: false positive

- `.github/scripts/tokens-check.mjs:241`

Comment: `False positive: a dev-only script. The slugs come from BRAND_IDS and are matched by [\w-]+, so a hyphen is the only special character they can contain and no backslash can occur. No user input reaches it.`

### `js/insufficient-password-hash`: won't fix

- `apps/api/src/auth/password.ts:40`

Comment: `Won't fix: SHA-256 only verifies legacy rows (password_algo = 'sha256'). New passwords use scrypt, and a legacy account is rehashed to scrypt at its next login. Removing it would lock out accounts that have not logged in since.`

### `js/incomplete-multi-character-sanitization`: used in tests

- `apps/web/tests/unit/ui/markdownFixtures.test.tsx:23`

Comment: `Used in tests: the regex removes Mantine <style> blocks from a test's rendered HTML before comparing it with a fixture. It never handles untrusted input and does not sanitize anything for output.`

### `js/insecure-randomness`: used in tests

- `tests/e2e/season-create.spec.ts:28`

Comment: `Used in tests: Math.random() only adds a unique suffix to a throwaway username in an end-to-end test. It is not a secret, token or password.`

### `js/missing-rate-limiting`: false positive

The route has a limiter that CodeQL does not recognise (the API's own `createRateLimitGuard` or
`SlidingWindowRateLimiter`, not `express-rate-limit`).

- `apps/api/src/routes/auth/accountChanges.ts:36`
- `apps/api/src/routes/auth/accountChanges.ts:72`
- `apps/api/src/routes/contenders.ts:69`
- `apps/api/src/routes/contenders.ts:92`
- `apps/api/src/routes/contenders.ts:118`
- `apps/api/src/routes/leagues/join.ts:29`

Comment: `False positive: this route is rate-limited by the API's own limiter (createRateLimitGuard / SlidingWindowRateLimiter in utils/), which CodeQL does not recognise because it is not express-rate-limit. See the limiter on the route.`

### `js/missing-rate-limiting`: won't fix

Signed-in routes with no limiter of their own. Each needs a valid session, each runs bounded, indexed queries for the
caller, and the sign-in, registration, reset, join and TMDB paths that an attacker could abuse already have limiters.
A per-user limit across the whole API is a product decision and a behaviour change; it is not part of this ticket.

- `apps/api/src/routes/auth/deleteMe.ts:27`
- `apps/api/src/routes/auth/deleteMe.ts:28`
- `apps/api/src/routes/auth/logout.ts:17`
- `apps/api/src/routes/auth/me.ts:19`
- `apps/api/src/routes/auth/preferences.ts:20`
- `apps/api/src/routes/circuitDrafts.ts:26`
- `apps/api/src/routes/circuitInvites.ts:23`
- `apps/api/src/routes/circuitLeagues.ts:85`
- `apps/api/src/routes/draftPlans/create.ts:26`
- `apps/api/src/routes/draftPlans/get.ts:20`
- `apps/api/src/routes/draftPlans/items.ts:22`
- `apps/api/src/routes/draftPlans/list.ts:19`
- `apps/api/src/routes/drafts.ts:34`
- `apps/api/src/routes/leagues/circuitLeagues.ts:24`
- `apps/api/src/routes/leagues/circuitLeagues.ts:41`
- `apps/api/src/routes/leagues/leaguesCreate.ts:47`
- `apps/api/src/routes/leagues/leaguesGet.ts:20`
- `apps/api/src/routes/leagues/leaguesList.ts:14`
- `apps/api/src/routes/leagues/membersDeleteLeague.ts:24`
- `apps/api/src/routes/leagues/membersDeleteMember.ts:25`
- `apps/api/src/routes/leagues/membersList.ts:23`
- `apps/api/src/routes/leagues/membersTransfer.ts:24`
- `apps/api/src/routes/leagues/publicGet.ts:20`
- `apps/api/src/routes/leagues/publicList.ts:17`
- `apps/api/src/routes/leagues/seasonsCreate.ts:29`
- `apps/api/src/routes/leagues/seasonsList.ts:23`
- `apps/api/src/routes/seasons.ts:16`
- `apps/api/src/server.ts:144`

Comment: `Won't fix: the route needs a signed-in session (admin for /admin) and runs bounded queries for that user. The abusable paths (login, register, reset, join, invite claim, TMDB search) have their own limiters. A global per-user limit is a separate decision.`

### `js/missing-rate-limiting`: won't fix (health probe)

- `apps/api/src/routes/health.ts:14`

Comment: `Won't fix: /health/ready is polled by uptime monitors and the deploy check, and runs SELECT 1 plus a migration lookup. Rate-limiting it risks a 429 reading as an outage. It exposes no data beyond up/down and migration names.`

## After merge

After the first CodeQL run on main:

1. Enter each dismissal above on its alert, with the reason and the comment as written. Match alerts by rule id and
   path; the line may differ by a few lines if main moved.
2. List the open code-scanning alerts. Any alert that is not in this record (GitHub's analysis can differ from the
   local run) needs its own triage: fix it, or dismiss it with a reason, and add it to this record.
3. Check that no open alert is left without a disposition.

The 14 fixed results should not appear. If one does, check that the fix is on main.
