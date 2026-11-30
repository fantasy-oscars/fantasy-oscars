import { useCallback, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "../lib/api";
import { notify } from "../notifications";
import type { ApiResult, CircuitLeagueInvite } from "../lib/types";
import { errorCode, errorMessage, errorRequestId, unwrap } from "./query/errors";
import { queryKeys } from "./query/keys";

/*
 * The commissioner's invites to a full awards season: by username (it lands
 * in the player's inbox) or by a single-use link. The link's token is only
 * returned when it is created, so the new link is kept here to show and copy;
 * older links can only be revoked. Every write returns the pending invites.
 */

type InviteList = { invites: CircuitLeagueInvite[] };

export function buildFullSeasonInviteLink(token: string) {
  return `${window.location.origin}/invites/full-season/${encodeURIComponent(token)}`;
}

function toast(id: string, message: string) {
  notify({
    id,
    severity: "success",
    trigger_type: "user_action",
    scope: "local",
    durability: "ephemeral",
    requires_decision: false,
    message
  });
}

export function useCircuitInvitesOrchestration(input: {
  circuitLeagueId: number;
  /** Reads only while the modal is open and the viewer manages the season. */
  enabled: boolean;
}) {
  const { circuitLeagueId, enabled } = input;
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.circuitLeagues.invites(circuitLeagueId),
    enabled,
    queryFn: async () =>
      unwrap(
        await fetchJson<InviteList>(`/circuit-leagues/${circuitLeagueId}/invites`, {
          method: "GET"
        }),
        "Could not load invites"
      )?.invites ?? []
  });

  const [status, setStatus] = useState<ApiResult | null>(null);
  const [newLink, setNewLink] = useState<string | null>(null);
  const [username, setUsername] = useState("");
  const [pickedUserId, setPickedUserId] = useState<number | null>(null);
  const [label, setLabel] = useState("");
  const [matches, setMatches] = useState<Array<{ id: number; username: string }>>([]);
  const [searching, setSearching] = useState(false);

  // Suggest players as the commissioner types; the invite write stays authoritative.
  useEffect(() => {
    const q = username.trim();
    if (!enabled || !q) {
      setMatches([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    const handle = window.setTimeout(() => {
      void (async () => {
        setSearching(true);
        const res = await fetchJson<{ users: Array<{ id: number; username: string }> }>(
          `/circuit-leagues/${circuitLeagueId}/invitees?q=${encodeURIComponent(q)}`,
          { method: "GET" }
        );
        if (cancelled) return;
        setSearching(false);
        setMatches(res.ok ? (res.data?.users ?? []) : []);
      })();
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [enabled, username, circuitLeagueId]);

  const send = useCallback(
    async <T extends InviteList>(path: string, body?: unknown) =>
      unwrap(
        await fetchJson<T>(`/circuit-leagues/${circuitLeagueId}${path}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body ?? {})
        }),
        "Could not update invites"
      ),
    [circuitLeagueId]
  );

  const onWritten = useCallback(
    (data: InviteList | undefined) => {
      if (data) {
        queryClient.setQueryData(
          queryKeys.circuitLeagues.invites(circuitLeagueId),
          data.invites
        );
      }
    },
    [queryClient, circuitLeagueId]
  );

  const onFailed = useCallback(
    (err: unknown) => {
      setStatus({
        ok: false,
        message: errorMessage(err, "Could not update invites"),
        requestId: errorRequestId(err)
      });
      // Locked meanwhile: refresh the season so the invite controls go away.
      if (errorCode(err) === "CIRCUIT_LEAGUE_LOCKED") {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.circuitLeagues.detail(circuitLeagueId)
        });
      }
    },
    [queryClient, circuitLeagueId]
  );

  const userInvite = useMutation({
    mutationFn: async () =>
      send(
        "/user-invites",
        pickedUserId !== null ? { user_id: pickedUserId } : { username: username.trim() }
      ),
    onSuccess: (data) => {
      onWritten(data);
      toast("circuitLeague.invite.sent", `Invite sent to ${username.trim()}`);
      setUsername("");
      setPickedUserId(null);
      setMatches([]);
    },
    onError: onFailed
  });

  const linkInvite = useMutation({
    mutationFn: async () =>
      send<InviteList & { token: string }>("/invites", {
        label: label.trim() || null
      }),
    onSuccess: (data) => {
      onWritten(data);
      if (!data) return;
      const link = buildFullSeasonInviteLink(data.token);
      setNewLink(link);
      setLabel("");
      setStatus(null);
      void navigator.clipboard?.writeText(link).then(
        () => toast("circuitLeague.invite.copied", "Invite link copied"),
        () => undefined
      );
    },
    onError: onFailed
  });

  const revoke = useMutation({
    mutationFn: async (inviteId: number) => send(`/invites/${inviteId}/revoke`),
    onSuccess: (data) => {
      onWritten(data);
      toast("circuitLeague.invite.revoked", "Invite revoked");
    },
    onError: onFailed
  });

  const copyNewLink = useCallback(() => {
    if (!newLink) return;
    void navigator.clipboard?.writeText(newLink).then(
      () => toast("circuitLeague.invite.copied", "Invite link copied"),
      () => undefined
    );
  }, [newLink]);

  /** Clears the form state when the modal closes. */
  const reset = useCallback(() => {
    setStatus(null);
    setNewLink(null);
    setUsername("");
    setPickedUserId(null);
    setLabel("");
    setMatches([]);
  }, []);

  return {
    invites: query.data ?? [],
    loading: query.isPending && enabled,
    loadError: query.isError
      ? {
          ok: false as const,
          message: errorMessage(query.error, "Could not load invites"),
          requestId: errorRequestId(query.error)
        }
      : null,
    working: userInvite.isPending || linkInvite.isPending || revoke.isPending,
    status,
    newLink,
    username,
    searching,
    matches,
    label,
    setLabel,
    changeUsername: (next: string) => {
      setUsername(next);
      setPickedUserId(null);
    },
    pickUser: (id: number, name: string) => {
      setUsername(name);
      setPickedUserId(id);
    },
    inviteUser: () => {
      setStatus(null);
      if (!username.trim()) {
        setStatus({ ok: false, message: "Enter a username" });
        return;
      }
      userInvite.mutate();
    },
    createLink: () => {
      setStatus(null);
      linkInvite.mutate();
    },
    revoke: (inviteId: number) => {
      setStatus(null);
      revoke.mutate(inviteId);
    },
    copyNewLink,
    reset
  };
}

export type CircuitInvitesState = ReturnType<typeof useCircuitInvitesOrchestration>;
