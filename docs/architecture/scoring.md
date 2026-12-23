# Scoring strategies

Seasons choose one scoring strategy. Scoring is applied at the season level once
ceremony winners are known.

This page covers single-ceremony Seasons. Full seasons (Circuit leagues) score
nominations and wins across many ceremonies from a derived ledger; see
[Circuit, scoring and standings](circuit.md#scoring-and-standings).

A category can have more than one winning nomination (ties are supported). Every
drafted winning nomination scores under every strategy.

- **Standard** (`fixed`, default): +1 point for each drafted nominee that wins.
- **Negative** (`negative`): +points for each drafted nominee that wins and -points
  for each drafted nominee that does not, where points is the result's `points` and
  defaults to 1
  (`negativeScoringStrategy` in `apps/api/src/domain/scoring.ts`).
- **Category-weighted** (`category_weighted`): points are based on the season's
  per-category weights (integer, may be negative or zero).
  - Weights are constrained to `[-99, 99]`.
  - A positive weight awards points for each drafted winning nominee in that category.
  - A negative weight penalizes each drafted winning nominee in that category.
  - Zero means the category does not contribute to the total score.

## Results ingestion + standings

- Ceremony winners are entered centrally (admin-only) and stored in `ceremony_winner` (one row per winning nomination; a `category_edition` can have several, because the only constraint is unique(`category_edition_id`, `nomination_id`)).
- Standings are derived from winners for the season's ceremony; all seasons for that
  ceremony see the same winner set (subject to ceremony lifecycle).
- Results are final once `ceremony.results_finalized_at` is set (finalize winners). The
  ceremony stays `LOCKED`, winners become read-only, and the `ceremony:finalized` event
  carries the timestamp so draft rooms switch to the final-results view.
- `GET /drafts/:id/standings` computes per-seat totals using the season's scoring strategy.

## Category weights (category-weighted scoring)

- Stored on the season as a map: `category_edition_id -> integer weight`.
- When switching a season into `category_weighted`, a safe default weight (1) is
  seeded for each ceremony category if explicit weights are not provided.
