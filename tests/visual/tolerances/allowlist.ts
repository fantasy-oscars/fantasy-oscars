import type { FailureKey } from "./judge";

/**
 * Findings the tolerance tier reports on today's look that are not fixed in the change
 * that introduced the tier. One entry per finding: the component, property, the exact
 * measured value pinned per brand, a reason and the named follow-up that removes it. No
 * wildcards: a brand, mode, viewport or value is listed or it is not covered, so a
 * different value (a mutation, a further regression) still fails. An entry that no longer matches any finding
 * fails the run (see results.ts), so the fix and the deletion land together. Do not add
 * an entry for a failure a change introduced; fix the change.
 */
export type ToleranceAllowance = {
  /**
   * The measured value(s) this entry tolerates, per brand, as the failure message prints
   * them (a number, or `border|fill` for a boundary, `big/small` for a type step). A
   * brand not listed, or a value not listed for it, is not covered.
   */
  pins: Readonly<Record<string, readonly string[]>>;
  modes: readonly ("light" | "dark")[];
  viewports: readonly ("desktop" | "mobile")[];
  hook: string;
  /** Omit to cover every state of the hook that shows the finding. */
  states?: readonly string[];
  /** A value property, a check kind (`boundary`, `touch`, ...), `relation:<prop>`, `axe`. */
  prop: string;
  reason: string;
  /** The named piece of work that removes the finding. */
  followUp: string;
  /** ISO date the entry was recorded. */
  date: string;
};

export const TOLERANCE_ALLOWLIST: readonly ToleranceAllowance[] = [];

export function allowanceMatches(a: ToleranceAllowance, key: FailureKey): boolean {
  return (
    (a.pins[key.brand]?.includes(key.value) ?? false) &&
    a.modes.includes(key.mode as "light" | "dark") &&
    a.viewports.includes(key.viewport) &&
    a.hook === key.hook &&
    (!a.states || a.states.includes(key.state)) &&
    a.prop === key.prop
  );
}
