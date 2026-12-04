import { useParams } from "react-router-dom";
import { useAdminCeremonyNomineesOrchestration } from "@/orchestration/adminCeremoniesNominees";
import { AdminCeremoniesNomineesScreen } from "@/features/admin/screens/ceremonies/AdminCeremoniesNomineesScreen";
import { PageError } from "@/shared/page-state";
import { useCeremonyWizardContext } from "./ceremonyWizardContext";

export function AdminCeremoniesNomineesPage() {
  const { ceremonyId: ceremonyIdRaw } = useParams();
  const ceremonyIdParsed = ceremonyIdRaw ? Number(ceremonyIdRaw) : NaN;
  const ceremonyId =
    Number.isFinite(ceremonyIdParsed) && ceremonyIdParsed > 0 ? ceremonyIdParsed : null;

  const wizard = useCeremonyWizardContext();
  const o = useAdminCeremonyNomineesOrchestration({
    ceremonyId,
    onWorksheetChange: wizard?.reloadWorksheet
  });
  if (ceremonyId === null) return <PageError message="Invalid ceremony id" />;
  return (
    <AdminCeremoniesNomineesScreen
      o={o}
      ceremonyStatus={wizard?.ceremonyStatus ?? "DRAFT"}
    />
  );
}
