import {
  ActionIcon,
  Box,
  Button,
  Divider,
  Group,
  Modal,
  Skeleton,
  Stack,
  Text,
  TextInput,
  Title,
  Tooltip
} from "@ui";
import type { ApiResult, CircuitLeagueInvite } from "@/lib/types";
import { UserSearchCombobox } from "@/shared/comboboxes/UserSearchCombobox";
import { FormStatus } from "@/shared/forms";
import { EmptyState } from "@/primitives";

function inviteName(invite: CircuitLeagueInvite) {
  if (invite.kind === "USER_TARGETED") return invite.username ?? "Player";
  return invite.label ?? "Invite link";
}

function inviteMeta(invite: CircuitLeagueInvite) {
  return invite.kind === "USER_TARGETED" ? "Sent to their invites" : "Single-use link";
}

/** The commissioner invites players by username or by link, and revokes pending invites. */
export function CircuitInvitesModal(props: {
  opened: boolean;
  onClose: () => void;
  invites: CircuitLeagueInvite[];
  loading: boolean;
  loadError: ApiResult | null;
  working: boolean;
  status: ApiResult | null;
  username: string;
  searching: boolean;
  matches: Array<{ id: number; username: string }>;
  onChangeUsername: (next: string) => void;
  onPickUser: (id: number, username: string) => void;
  onInviteUser: () => void;
  label: string;
  onChangeLabel: (next: string) => void;
  onCreateLink: () => void;
  newLink: string | null;
  onCopyNewLink: () => void;
  onRevoke: (inviteId: number) => void;
}) {
  const { invites, working } = props;
  return (
    <Modal opened={props.opened} onClose={props.onClose} title="Invite players" centered>
      <Stack gap="md">
        <Stack gap="xs" component="section" aria-labelledby="full-season-invite-user">
          <Title order={4} variant="section" id="full-season-invite-user">
            By username
          </Title>
          <Text variant="helper">
            The invite appears in their invites. Accepting adds them to the league and
            this season.
          </Text>
          <Group className="inline-form" wrap="wrap" align="flex-end">
            <UserSearchCombobox
              label="Username"
              value={props.username}
              disabled={working}
              searching={props.searching}
              options={props.matches}
              onChange={props.onChangeUsername}
              onPick={props.onPickUser}
            />
            <Button type="button" onClick={props.onInviteUser} disabled={working}>
              Send invite
            </Button>
          </Group>
        </Stack>

        <Stack gap="xs" component="section" aria-labelledby="full-season-invite-link">
          <Title order={4} variant="section" id="full-season-invite-link">
            By link
          </Title>
          <Text variant="helper">
            Each link lets one person join. It is shown only once, so copy it now.
          </Text>
          <Group className="inline-form" wrap="wrap" align="flex-end">
            <TextInput
              label="Label (optional)"
              description="Who the link is for, so you can tell links apart."
              value={props.label}
              onChange={(e) => props.onChangeLabel(e.currentTarget.value)}
              disabled={working}
            />
            <Button type="button" onClick={props.onCreateLink} disabled={working}>
              Create link
            </Button>
          </Group>
          {props.newLink ? (
            <Group wrap="nowrap" align="flex-end">
              <TextInput
                label="New invite link"
                value={props.newLink}
                readOnly
                onFocus={(e) => e.currentTarget.select()}
                flex={1}
              />
              <Button type="button" variant="outline" onClick={props.onCopyNewLink}>
                Copy
              </Button>
            </Group>
          ) : null}
        </Stack>

        <FormStatus loading={false} result={props.status} />

        <Divider label="Pending invites" labelPosition="left" />

        {props.loading ? (
          <Stack gap="sm" role="status" aria-label="Loading invites">
            <Skeleton height="var(--fo-font-size-sm)" width="60%" />
            <Skeleton height="var(--fo-font-size-sm)" width="45%" />
          </Stack>
        ) : props.loadError ? (
          <FormStatus loading={false} result={props.loadError} />
        ) : invites.length === 0 ? (
          <EmptyState>No pending invites.</EmptyState>
        ) : (
          <Stack component="ul" gap="var(--fo-space-0)" className="fo-listReset">
            {invites.map((invite, idx) => (
              <Box key={invite.id} component="li">
                <Group justify="space-between" wrap="nowrap" py="var(--fo-space-dense-2)">
                  <Stack gap="var(--fo-space-0)" miw="var(--fo-space-0)">
                    <Text className="baseline-textBody baseline-wrapAnywhere">
                      {inviteName(invite)}
                    </Text>
                    <Text variant="meta">{inviteMeta(invite)}</Text>
                  </Stack>
                  <Tooltip label="Revoke invite" withArrow>
                    <ActionIcon
                      variant="danger"
                      size="sm"
                      onClick={() => props.onRevoke(invite.id)}
                      disabled={working}
                      aria-label={`Revoke invite: ${inviteName(invite)}`}
                    >
                      <Text component="span" className="gicon" aria-hidden="true">
                        block
                      </Text>
                    </ActionIcon>
                  </Tooltip>
                </Group>
                {idx === invites.length - 1 ? null : <Divider />}
              </Box>
            ))}
          </Stack>
        )}
      </Stack>
    </Modal>
  );
}
