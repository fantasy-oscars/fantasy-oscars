import { useCallback, useEffect, useRef, useState } from "react";
import { fetchJson } from "../../../lib/api";
import type { ApiResult } from "../../../lib/types";
import type { PersonSearchRow } from "./types";

/** Debounced people search used when picking contributors. */
export function usePeopleSearch() {
  const [peopleQuery, setPeopleQuery] = useState("");
  const [peopleResults, setPeopleResults] = useState<PersonSearchRow[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [peopleState, setPeopleState] = useState<ApiResult | null>(null);
  const requestSequence = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);

  const searchPeople = useCallback(async () => {
    const q = peopleQuery.trim();
    if (!q) {
      requestSequence.current += 1;
      activeRequest.current?.abort();
      activeRequest.current = null;
      setPeopleResults([]);
      setPeopleLoading(false);
      setPeopleState(null);
      return;
    }
    activeRequest.current?.abort();
    const requestSequenceId = ++requestSequence.current;
    const controller = new AbortController();
    activeRequest.current = controller;
    setPeopleLoading(true);
    setPeopleState(null);
    const res = await fetchJson<{
      people: Array<{
        id: number;
        full_name: string;
        tmdb_id: number | null;
        profile_url?: string | null;
      }>;
    }>(`/admin/people?q=${encodeURIComponent(q)}`, {
      method: "GET",
      signal: controller.signal
    });
    if (requestSequenceId !== requestSequence.current) return;
    activeRequest.current = null;
    setPeopleLoading(false);
    if (!res.ok) {
      setPeopleResults([]);
      setPeopleState({ ok: false, message: res.error ?? "Failed to load people" });
      return;
    }
    setPeopleResults(res.data?.people ?? []);
    setPeopleState({ ok: true, message: "Loaded" });
  }, [peopleQuery]);

  useEffect(() => {
    const q = peopleQuery.trim();
    if (!q) {
      requestSequence.current += 1;
      activeRequest.current?.abort();
      activeRequest.current = null;
      setPeopleResults([]);
      setPeopleLoading(false);
      setPeopleState(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void searchPeople();
    }, 250);
    return () => {
      window.clearTimeout(timer);
      requestSequence.current += 1;
      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, [peopleQuery, searchPeople]);

  return {
    peopleQuery,
    setPeopleQuery,
    peopleResults,
    peopleLoading,
    peopleState,
    searchPeople
  };
}
