import type { InboxItem } from "@/lib/types";
import { Box, Button, Divider, Group, Skeleton, Stack, Text, Title } from "@ui";
import type { InvitesInboxView } from "@/orchestration/invites";
import { fullSeasonInviteContextLine, inviteContextLine } from "@/decisions/invites";
import { EmptyState, StandardCard } from "@/primitives";
import { PageError } from "@/shared/page-state";
import "@/primitives/baseline.css";

export function InvitesInboxScreen(props: {
  view: InvitesInboxView;
  onAccept: (invite: InboxItem) => void | Promise<void>;
  onDecline: (invite: InboxItem) => void | Promise<void>;
}) {
  const { view, onAccept, onDecline } = props;

  if (view.state === "loading") {
    return (
      <Box className="baseline-page">
        <Box className="baseline-pageInner">
          <Stack gap="md" role="status" aria-label="Loading invites">
            <Box component="header">
              <Skeleton height="var(--fo-font-size-hero-title)" width="26%" />
              <Box mt="var(--fo-space-dense-2)">
                <Skeleton height="var(--fo-font-size-sm)" width="48%" />
              </Box>
            </Box>
            <StandardCard component="section" aria-label="Pending invites">
              <Stack gap="sm">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <Box key={idx}>
                    {idx !== 0 ? <Divider /> : null}
                    <Group justify="space-between" align="center" wrap="wrap" py="sm">
                      <Skeleton height="var(--fo-font-size-sm)" width="52%" />
                      <Group gap="sm" wrap="wrap">
                        <Skeleton height="36px" width="90px" />
                        <Skeleton height="36px" width="90px" />
                      </Group>
                    </Group>
                  </Box>
                ))}
              </Stack>
            </StandardCard>
          </Stack>
        </Box>
      </Box>
    );
  }

  return (
    <Box className="baseline-page">
      <Box className="baseline-pageInner">
        <Stack gap="md">
          <Box component="header">
            <Title order={2} className="baseline-textHeroTitle">
              Invites
            </Title>
            <Text className="baseline-textBody">
              Accept or decline season invites sent to you.
            </Text>
          </Box>

          <StandardCard component="section" aria-label="Pending invites">
            {view.state === "error" ? (
              <PageError message={view.message} requestId={view.requestId} />
            ) : view.invites.length === 0 ? (
              <EmptyState>No pending invites.</EmptyState>
            ) : (
              <Stack gap="var(--fo-space-0)">
                {view.invites.map((invite, idx) => (
                  <Box key={invite.key}>
                    {idx !== 0 ? <Divider /> : null}
                    <Group justify="space-between" align="flex-start" wrap="wrap" py="sm">
                      <Stack gap="var(--fo-space-4)" miw="var(--fo-space-0)">
                        <Text
                          className="baseline-textCardTitle"
                          lh="var(--fo-line-height-tight)"
                        >
                          {invite.type === "fullSeason"
                            ? fullSeasonInviteContextLine({
                                leagueName: invite.invite.league_name,
                                seasonName: invite.invite.season_name
                              })
                            : inviteContextLine({
                                leagueName: invite.invite.league_name,
                                leagueId: invite.invite.league_id,
                                seasonId: invite.invite.season_id
                              })}
                        </Text>
                      </Stack>
                      <Group gap="sm" wrap="wrap">
                        <Button
                          type="button"
                          variant="filled"
                          onClick={() => void onAccept(invite)}
                        >
                          Accept
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => void onDecline(invite)}
                        >
                          Decline
                        </Button>
                      </Group>
                    </Group>
                  </Box>
                ))}
              </Stack>
            )}
          </StandardCard>
        </Stack>
      </Box>
    </Box>
  );
}
