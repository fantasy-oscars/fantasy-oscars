import { useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { parseCircuitLeagueTab } from "@/decisions/circuitLeagueSchedule";
import { useCircuitLeagueOrchestration } from "@/orchestration/circuitLeague";
import { useCircuitInvitesOrchestration } from "@/orchestration/circuitInvites";
import { CircuitLeagueScreen } from "@/features/circuitLeagues/screens/CircuitLeagueScreen";

export function CircuitLeaguePage() {
  const { fullSeasonId: circuitLeagueId } = useParams();
  const id = Number(circuitLeagueId);
  const [search, setSearch] = useSearchParams();
  const o = useCircuitLeagueOrchestration({ circuitLeagueId: id });
  const [invitesOpen, setInvitesOpen] = useState(false);
  const canInvite =
    o.view.state === "ready" && o.view.detail.viewer.can_manage && o.view.editable.all;
  const invites = useCircuitInvitesOrchestration({
    circuitLeagueId: id,
    enabled: invitesOpen && canInvite
  });

  return (
    <CircuitLeagueScreen
      view={o.view}
      tab={parseCircuitLeagueTab(search.get("tab"))}
      onTabChange={(next) =>
        setSearch(
          (prev) => {
            const params = new URLSearchParams(prev);
            if (next === "season") params.delete("tab");
            else params.set("tab", next);
            return params;
          },
          { replace: true }
        )
      }
      addDrop={o.addDrop}
      passPicks={o.passPicks}
      acting={o.acting}
      memberStatus={o.memberStatus}
      lockStatus={o.lockStatus}
      onSaveArea={o.saveArea}
      invites={{
        state: invites,
        open: invitesOpen && canInvite,
        onOpen: () => setInvitesOpen(true),
        onClose: () => {
          setInvitesOpen(false);
          invites.reset();
        }
      }}
      onJoin={() => void o.join()}
      onLeave={() => void o.leave()}
      onInitialize={() => void o.initialize()}
    />
  );
}
