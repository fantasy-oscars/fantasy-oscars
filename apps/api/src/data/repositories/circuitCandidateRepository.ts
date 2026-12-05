import { type DbClient, query } from "../db.js";
import type { CircuitCategoryKind } from "../../domain/circuit.js";

export type OfficialCircuitCandidateNominationRow = {
  nomination_id: number;
  ceremony_id: number;
  circuit_category_id: number;
  category_name: string;
  category_kind: CircuitCategoryKind;
  film_tmdb_id: number | null;
  film_title: string;
  film_release_year: number | null;
  film_poster_url: string | null;
  people: Array<{ tmdb_id: number; name: string }>;
  is_winner: boolean;
};

/** Official nominations for the league's enabled, public Circuit ceremonies. */
export async function listOfficialCircuitCandidateNominations(
  client: DbClient,
  circuitId: number,
  ceremonyIds: readonly number[]
): Promise<OfficialCircuitCandidateNominationRow[]> {
  if (ceremonyIds.length === 0) return [];
  const { rows } = await query<OfficialCircuitCandidateNominationRow>(
    client,
    `WITH RECURSIVE source_nominations AS (
       SELECT n.id::int AS nomination_id,
              ce.id::int AS category_edition_id,
              ce.ceremony_id::int AS ceremony_id,
              COALESCE(n.film_id, perf.film_id)::bigint AS source_film_id,
              perf.person_id::bigint AS performance_person_id
       FROM nomination n
       JOIN category_edition ce ON ce.id = n.category_edition_id
       LEFT JOIN performance perf ON perf.id = n.performance_id
       WHERE n.status = 'ACTIVE'
         AND ce.ceremony_id = ANY($2::bigint[])
     ),
     film_chain AS (
       SELECT sn.nomination_id, f.id, f.tmdb_id, f.title, f.release_year,
              f.poster_url, f.consolidated_into_film_id, ARRAY[f.id] AS path
       FROM source_nominations sn
       JOIN film f ON f.id = sn.source_film_id
       UNION ALL
       SELECT fc.nomination_id, f.id, f.tmdb_id, f.title, f.release_year,
              f.poster_url, f.consolidated_into_film_id, fc.path || f.id
       FROM film_chain fc
       JOIN film f ON f.id = fc.consolidated_into_film_id
       WHERE NOT f.id = ANY(fc.path)
     )
     SELECT sn.nomination_id,
            sn.ceremony_id,
            cc.id::int AS circuit_category_id,
            cc.name AS category_name,
            cc.kind AS category_kind,
            film_chain.tmdb_id::int AS film_tmdb_id,
            film_chain.title AS film_title,
            film_chain.release_year::int AS film_release_year,
            film_chain.poster_url AS film_poster_url,
            COALESCE(
              jsonb_agg(DISTINCT jsonb_build_object(
                'tmdb_id', pe.tmdb_id,
                'name', pe.full_name
              )) FILTER (WHERE pe.tmdb_id IS NOT NULL),
              '[]'::jsonb
            ) AS people,
            COALESCE(bool_or(cw.nomination_id IS NOT NULL), FALSE) AS is_winner
     FROM source_nominations sn
     JOIN category_edition ce ON ce.id = sn.category_edition_id
     JOIN circuit_mapping cm
       ON cm.circuit_id = $1 AND cm.category_edition_id = ce.id
     JOIN circuit_category cc ON cc.id = cm.circuit_category_id
     JOIN film_chain
       ON film_chain.nomination_id = sn.nomination_id
      AND film_chain.consolidated_into_film_id IS NULL
     LEFT JOIN nomination_contributor nc ON nc.nomination_id = sn.nomination_id
     LEFT JOIN person pe
       ON pe.id = nc.person_id OR pe.id = sn.performance_person_id
     LEFT JOIN ceremony_winner cw
       ON cw.ceremony_id = sn.ceremony_id
      AND cw.nomination_id = sn.nomination_id
     WHERE film_chain.tmdb_id IS NOT NULL
     GROUP BY sn.nomination_id, sn.ceremony_id, cc.id, cc.name, cc.kind,
              film_chain.tmdb_id, film_chain.title, film_chain.release_year,
              film_chain.poster_url
     ORDER BY sn.ceremony_id, cc.sort_index, sn.nomination_id`,
    [circuitId, ceremonyIds]
  );
  return rows;
}
