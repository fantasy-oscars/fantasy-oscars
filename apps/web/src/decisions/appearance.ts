import {
  BRAND_CATALOG,
  BRAND_COLLECTIONS,
  BRAND_IDS,
  BRAND_LABELS,
  ENABLED_BRAND_IDS,
  STARTING_BRAND,
  isBrandId,
  type BrandCatalogEntry,
  type BrandCollection,
  type BrandId,
  type ThemeMode
} from "@fantasy-oscars/shared/brands";
import {
  emptyPoolFilters,
  filteredEntries,
  fixedInEffect,
  hasRandomSelection,
  resolveAppearance,
  resolveMode,
  type AppearanceSettings,
  type DailyDraw,
  type ParsedAppearance,
  type PoolFilter
} from "@fantasy-oscars/shared/appearance";

/**
 * What a signed-in boot sends on top of the account's own values: discoveries
 * kept in this browser that the account does not have yet.
 */
export function pendingAccountDiscoveries(input: {
  account: Pick<ParsedAppearance, "discovered">;
  queue: readonly unknown[];
}): BrandId[] {
  const have = new Set<BrandId>(input.account.discovered);
  return [
    ...new Set(
      input.queue.filter(
        (id): id is BrandId => isBrandId(id) && id !== STARTING_BRAND && !have.has(id)
      )
    )
  ];
}

/* ---------------------------------------------------------------------------
 * The Appearance section (prescription 05, 4.8)
 * ------------------------------------------------------------------------- */

/** Value of the "Undiscovered themes" option in the Random list. */
export const UNDISCOVERED_VALUE = "undiscovered";

export type AppearanceSelection = "random" | "fixed";

/** The saved or optimistic values the section is built from. */
export type AppearanceState = Pick<
  ParsedAppearance,
  "settings" | "discovered" | "draw" | "fixedUnavailable"
>;

/** A partial body for PATCH /auth/me/preferences; only provided fields are written. */
export type AppearancePatch = {
  brand_preference?: string | null;
  mode_preference?: PoolFilter;
  random_excluded_brands?: BrandId[];
  undiscovered_enabled?: boolean;
  add_discovered_brands?: BrandId[];
  daily_draw?: DailyDraw;
};

export type AppearanceOption = { value: string; label: string; disabled?: boolean };
export type AppearanceOptionGroup = { group: string; items: AppearanceOption[] };

export type AppearanceView = {
  /** The pool filter; an option that would leave nothing to show is disabled. */
  filter: {
    value: PoolFilter;
    options: AppearanceOption[];
    /** Shown while an option is unavailable. */
    helper: string | null;
  };
  selection: {
    value: AppearanceSelection;
    options: AppearanceOption[];
    helper: string;
    /** Shown when a stored Fixed theme is not released. */
    note: string | null;
  };
  /** Present under Fixed. */
  fixed: { value: BrandId; data: AppearanceOptionGroup[] } | null;
  /** Present under Random. */
  random: {
    value: string[];
    data: (AppearanceOption | AppearanceOptionGroup)[];
    /** One option is selected, so it cannot be removed. */
    atFloor: boolean;
    helper: string | null;
  } | null;
};

export const APPEARANCE_COPY = {
  unavailableHelper: "An option is unavailable when it would leave no themes.",
  randomHelper:
    "A new theme each day, picked from the themes below. Changes here apply from your next daily theme.",
  fixedHelper: "The same theme every day.",
  fixedUnavailable: "Your fixed theme isn't available right now, so we're using Random.",
  discoveryHelper: "Themes appear here once you've seen them.",
  floorHelper: "At least one option stays selected.",
  saveFailed: "Couldn't save your appearance settings. Your previous settings are back."
} as const;

const COLLECTION_HEADINGS: Record<BrandCollection, string> = {
  ceremony: "Ceremony",
  cinema: "Cinema"
};

const FILTER_OPTIONS: { value: PoolFilter; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "either", label: "Either" }
];

const SELECTION_OPTIONS: AppearanceOption[] = [
  { value: "random", label: "Random" },
  { value: "fixed", label: "Fixed" }
];

type CatalogContext = {
  catalog?: readonly BrandCatalogEntry[];
  enabled?: readonly BrandId[];
  labels?: Readonly<Record<string, string>>;
};

function resolveContext(context: CatalogContext) {
  const enabled = context.enabled ?? ENABLED_BRAND_IDS;
  const entries = (context.catalog ?? BRAND_CATALOG).filter((entry) =>
    enabled.includes(entry.id)
  );
  const labels: Readonly<Record<string, string>> = context.labels ?? BRAND_LABELS;
  return {
    catalog: context.catalog ?? BRAND_CATALOG,
    enabled,
    entries,
    label: (id: string) => labels[id] ?? id
  };
}

/** Released themes the person has seen, in catalog order. */
function knownEntries(
  entries: readonly BrandCatalogEntry[],
  discovered: readonly BrandId[]
) {
  return entries.filter((e) => e.id === STARTING_BRAND || discovered.includes(e.id));
}

function groupItems(
  entries: readonly BrandCatalogEntry[],
  label: (id: string) => string,
  disabled?: (id: BrandId) => boolean
): AppearanceOptionGroup[] {
  return BRAND_COLLECTIONS.flatMap((collection) => {
    const items = entries
      .filter((e) => e.collection === collection)
      .map((e) => ({
        value: e.id,
        label: label(e.id),
        ...(disabled?.(e.id) ? { disabled: true } : {})
      }));
    return items.length > 0 ? [{ group: COLLECTION_HEADINGS[collection], items }] : [];
  });
}

/**
 * Everything the Appearance section shows: options, headings, the floor and the
 * notes under each control. The theme lists hold only themes inside the filter.
 */
export function deriveAppearanceView(
  state: AppearanceState,
  context: CatalogContext = {}
): AppearanceView {
  const { catalog, enabled, label } = resolveContext(context);
  const { settings } = state;
  const entries = filteredEntries({ catalog, enabled, filter: settings.filter });
  const known = knownEntries(entries, state.discovered);
  const fixedId = fixedInEffect({ catalog, enabled, settings });
  const fixedEntry = entries.find((e) => e.id === fixedId) ?? null;
  const selection: AppearanceSelection = fixedEntry ? "fixed" : "random";
  // A stored Fixed theme that is unreleased or outside the filter.
  const fixedUnavailable =
    state.fixedUnavailable || (settings.fixed !== null && !fixedEntry);
  const empty = emptyPoolFilters({
    catalog,
    enabled,
    discovered: state.discovered,
    settings
  });
  const filterOptions = FILTER_OPTIONS.map((option) =>
    option.value !== settings.filter && empty.includes(option.value)
      ? { ...option, disabled: true }
      : option
  );

  let fixed: AppearanceView["fixed"] = null;
  let random: AppearanceView["random"] = null;

  if (fixedEntry) {
    // A stored Fixed theme the person has not met still appears in the list.
    const listed = known.some((e) => e.id === fixedEntry.id)
      ? known
      : entries.filter((e) => e.id === fixedEntry.id || known.includes(e));
    fixed = { value: fixedEntry.id, data: groupItems(listed, label) };
  } else {
    const showUndiscovered = entries.some((e) => !known.includes(e));
    // With nothing seen inside the filter, the draw takes its undiscovered themes.
    const undiscoveredOn =
      showUndiscovered && (settings.undiscoveredEnabled || known.length === 0);
    let selectedKnown = known.filter((e) => !settings.excluded.includes(e.id));
    // The floor at read time: a release change emptied every option.
    if (selectedKnown.length === 0 && !undiscoveredOn) selectedKnown = known;

    const value = [
      ...(undiscoveredOn ? [UNDISCOVERED_VALUE] : []),
      ...selectedKnown.map((e) => e.id as string)
    ];
    const atFloor = value.length === 1;
    const isLast = (id: string) => atFloor && value[0] === id;
    random = {
      value,
      atFloor,
      data: [
        ...(showUndiscovered
          ? [
              {
                value: UNDISCOVERED_VALUE,
                label: "Undiscovered themes",
                ...(isLast(UNDISCOVERED_VALUE) ? { disabled: true } : {})
              }
            ]
          : []),
        ...groupItems(known, label, (id) => isLast(id))
      ],
      helper: atFloor
        ? APPEARANCE_COPY.floorHelper
        : showUndiscovered
          ? APPEARANCE_COPY.discoveryHelper
          : null
    };
  }

  return {
    filter: {
      value: settings.filter,
      options: filterOptions,
      helper: filterOptions.some((o) => "disabled" in o)
        ? APPEARANCE_COPY.unavailableHelper
        : null
    },
    selection: {
      value: selection,
      // Fixed offers only themes inside the filter, so it needs one to offer.
      options: SELECTION_OPTIONS.map((option) =>
        option.value === "fixed" && selection === "random" && known.length === 0
          ? { ...option, disabled: true }
          : option
      ),
      helper:
        selection === "fixed"
          ? APPEARANCE_COPY.fixedHelper
          : APPEARANCE_COPY.randomHelper,
      note: fixedUnavailable ? APPEARANCE_COPY.fixedUnavailable : null
    },
    fixed,
    random
  };
}

/**
 * A change to the Random list. Rejected (null) when it would leave no option
 * selected; otherwise only the fields that changed. Exclusions for themes the
 * person has not met are kept as they are.
 */
export function applyRandomListChange(
  state: AppearanceState,
  next: readonly string[],
  context: CatalogContext = {}
): Pick<AppearancePatch, "random_excluded_brands" | "undiscovered_enabled"> | null {
  const { catalog, enabled } = resolveContext(context);
  const { settings } = state;
  const entries = filteredEntries({ catalog, enabled, filter: settings.filter });
  const known = knownEntries(entries, state.discovered);
  const showUndiscovered = entries.some((e) => !known.includes(e));

  const keptStale = settings.excluded.filter((id) => !known.some((e) => e.id === id));
  const dropped = known.filter((e) => !next.includes(e.id)).map((e) => e.id);
  const excluded = BRAND_IDS.filter((id) => [...keptStale, ...dropped].includes(id));
  const undiscoveredEnabled = showUndiscovered
    ? next.includes(UNDISCOVERED_VALUE)
    : settings.undiscoveredEnabled;

  if (
    !hasRandomSelection({
      catalog,
      enabled,
      discovered: state.discovered,
      excluded,
      undiscoveredEnabled,
      filter: settings.filter
    })
  ) {
    return null;
  }

  const patch: Pick<AppearancePatch, "random_excluded_brands" | "undiscovered_enabled"> =
    {};
  const before = BRAND_IDS.filter((id) => settings.excluded.includes(id));
  if (before.join("|") !== excluded.join("|")) patch.random_excluded_brands = excluded;
  if (undiscoveredEnabled !== settings.undiscoveredEnabled) {
    patch.undiscovered_enabled = undiscoveredEnabled;
  }
  return patch;
}

export type AppearanceChange =
  | { kind: "filter"; filter: PoolFilter }
  | { kind: "selection"; selection: AppearanceSelection }
  | { kind: "fixed"; brand: BrandId }
  | { kind: "random-list"; value: readonly string[] };

export type AppearancePlan = {
  patch: AppearancePatch;
  /** The theme and mode to show now; null when the page does not change. */
  page: { brand: BrandId; mode: ThemeMode } | null;
  /** Fixed and Selection changes end a wordmark shuffle. */
  clearShuffle: boolean;
};

/**
 * What one change writes and what it does to the page (the table in 4.8). Pure:
 * the caller sends the patch, repaints and clears the shuffle.
 */
export function planAppearanceChange(
  change: AppearanceChange,
  state: AppearanceState,
  context: CatalogContext & {
    /** The theme on screen. */
    currentBrand: BrandId | null;
    identity: string;
    day: number;
  }
): AppearancePlan | null {
  const { catalog, enabled } = resolveContext(context);
  const { settings } = state;
  const entryFor = (brand: BrandId) => catalog.find((e) => e.id === brand);
  const onPage = (brand: BrandId) => {
    const entry = entryFor(brand);
    return entry ? { brand, mode: resolveMode(entry) } : null;
  };
  const shown = context.currentBrand ?? STARTING_BRAND;
  const inFilter = filteredEntries({ catalog, enabled, filter: settings.filter });
  const fixed = fixedInEffect({ catalog, enabled, settings });

  /** Random applies from now: today's record, or a draw to save with its discovery. */
  const toRandom = (next: AppearanceSettings) => {
    const resolved = resolveAppearance({
      identity: context.identity,
      day: context.day,
      catalog,
      enabled,
      discovered: state.discovered,
      settings: { ...next, fixed: null },
      record: state.draw
    });
    const known = new Set<BrandId>([STARTING_BRAND, ...state.discovered]);
    const patch: AppearancePatch = {};
    if (resolved.drewNow && resolved.draw) {
      patch.daily_draw = resolved.draw;
      if (!known.has(resolved.brand)) patch.add_discovered_brands = [resolved.brand];
    }
    return { patch, page: { brand: resolved.brand, mode: resolved.mode } };
  };

  switch (change.kind) {
    case "filter": {
      if (change.filter === settings.filter) return null;
      const empty = emptyPoolFilters({
        catalog,
        enabled,
        discovered: state.discovered,
        settings
      });
      if (empty.includes(change.filter)) return null;
      const next = { ...settings, filter: change.filter };
      const patch: AppearancePatch = { mode_preference: change.filter };
      const nextFixed = fixedInEffect({ catalog, enabled, settings: next });
      // Under Random the new pool applies from the next draw.
      if (nextFixed === fixed) return { patch, page: null, clearShuffle: false };
      if (nextFixed) return { patch, page: onPage(nextFixed), clearShuffle: true };
      const back = toRandom(next);
      return {
        patch: { ...patch, ...back.patch },
        page: back.page,
        clearShuffle: true
      };
    }
    case "random-list": {
      const patch = applyRandomListChange(state, change.value, context);
      if (!patch || Object.keys(patch).length === 0) return null;
      return { patch, page: null, clearShuffle: false };
    }
    case "fixed":
      if (
        !inFilter.some((e) => e.id === change.brand) ||
        change.brand === settings.fixed
      ) {
        return null;
      }
      return {
        patch: { brand_preference: change.brand },
        page: onPage(change.brand),
        clearShuffle: true
      };
    case "selection": {
      if (change.selection === "fixed") {
        if (fixed) return null;
        // The theme on screen, unless the filter leaves it out.
        const pin = inFilter.some((e) => e.id === shown)
          ? shown
          : knownEntries(inFilter, state.discovered)[0]?.id;
        if (!pin) return null;
        return {
          patch: { brand_preference: pin },
          page: onPage(pin),
          clearShuffle: true
        };
      }
      if (!settings.fixed && !state.fixedUnavailable) return null;
      const back = toRandom(settings);
      return {
        patch: { brand_preference: "random", ...back.patch },
        page: back.page,
        clearShuffle: true
      };
    }
  }
}

/**
 * The theme and mode the page should show for these values without drawing: the
 * Fixed theme, else today's record, else the theme already on screen. Used to
 * paint saved values back after a failed save, and to paint a retried change.
 */
export function pageForValues(
  state: AppearanceState,
  context: CatalogContext & { currentBrand: BrandId | null; day: number }
): { brand: BrandId; mode: ThemeMode } | null {
  const { catalog, enabled } = resolveContext(context);
  const { settings, draw } = state;
  const brand =
    fixedInEffect({ catalog, enabled, settings }) ??
    (draw && draw.day >= context.day && enabled.includes(draw.brand)
      ? draw.brand
      : (context.currentBrand ?? STARTING_BRAND));
  const entry = catalog.find((e) => e.id === brand);
  return entry ? { brand, mode: resolveMode(entry) } : null;
}

/** Later fields replace earlier ones; discoveries add up. */
export function mergeAppearancePatches(
  first: AppearancePatch,
  second: AppearancePatch
): AppearancePatch {
  const merged: AppearancePatch = { ...first, ...second };
  const added = [
    ...new Set([
      ...(first.add_discovered_brands ?? []),
      ...(second.add_discovered_brands ?? [])
    ])
  ];
  if (added.length > 0) merged.add_discovered_brands = added;
  return merged;
}

/** The values as they will be once `patch` is saved (the optimistic view). */
export function applyAppearancePatch(
  state: AppearanceState,
  patch: AppearancePatch,
  enabled: readonly BrandId[] = ENABLED_BRAND_IDS
): AppearanceState {
  const settings = { ...state.settings };
  let fixedUnavailable = state.fixedUnavailable;
  if (patch.brand_preference !== undefined) {
    const next = patch.brand_preference;
    settings.fixed = isBrandId(next) && enabled.includes(next) ? next : null;
    fixedUnavailable = isBrandId(next) && !enabled.includes(next);
  }
  if (patch.mode_preference) settings.filter = patch.mode_preference;
  if (patch.random_excluded_brands) settings.excluded = patch.random_excluded_brands;
  if (patch.undiscovered_enabled !== undefined) {
    settings.undiscoveredEnabled = patch.undiscovered_enabled;
  }
  return {
    settings,
    fixedUnavailable,
    discovered: [
      ...new Set([...state.discovered, ...(patch.add_discovered_brands ?? [])])
    ],
    draw: patch.daily_draw ?? state.draw
  };
}

export type SaveStatus = "idle" | "saving" | "saved";

export function saveStatusText(status: SaveStatus): string {
  return status === "saving" ? "Saving…" : status === "saved" ? "Saved" : "";
}

/** The parts of a click the wordmark rule reads. */
export type WordmarkClick = {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  /** The path before navigation; a query string or hash is not part of it. */
  pathname: string;
};

/**
 * A plain primary click on the wordmark while already on Home shuffles the
 * theme. Every other click is an ordinary link click, so the click that arrives
 * at Home from another page never shuffles.
 */
export function decideWordmarkShuffle(click: WordmarkClick): boolean {
  return (
    click.button === 0 &&
    !click.metaKey &&
    !click.ctrlKey &&
    !click.shiftKey &&
    !click.altKey &&
    click.pathname === "/"
  );
}
