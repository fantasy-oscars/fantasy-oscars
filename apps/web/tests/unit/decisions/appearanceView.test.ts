import { describe, expect, it } from "vitest";
import {
  BRAND_CATALOG,
  BRAND_IDS,
  DARK_MODE,
  LIGHT_MODE,
  type BrandCatalogEntry,
  type BrandId
} from "@fantasy-oscars/shared/brands";
import { DEFAULT_APPEARANCE_SETTINGS } from "@fantasy-oscars/shared/appearance";
import {
  APPEARANCE_COPY,
  UNDISCOVERED_VALUE,
  applyAppearancePatch,
  applyRandomListChange,
  deriveAppearanceView,
  mergeAppearancePatches,
  pageForValues,
  planAppearanceChange,
  saveStatusText,
  type AppearanceOption,
  type AppearanceOptionGroup,
  type AppearanceState
} from "@/decisions/appearance";

const id = (slug: string) => slug as BrandId;
const cinemaA = id("cinema-a");
const cinemaB = id("cinema-b");
const FIXTURE: readonly BrandCatalogEntry[] = [
  ...BRAND_CATALOG,
  { id: cinemaA, collection: "cinema", modes: [LIGHT_MODE, DARK_MODE] },
  { id: cinemaB, collection: "cinema", modes: [{ id: "sepia", base: "dark" }] }
];
const FIXTURE_ENABLED: readonly BrandId[] = [...BRAND_IDS, cinemaA, cinemaB];
const FIXTURE_LABELS = { "cinema-a": "Cinema A", "cinema-b": "Cinema B" };

const ALL = BRAND_IDS;
const ONE: readonly BrandId[] = ["refined-gold"];

function state(
  patch: {
    discovered?: BrandId[];
    settings?: Partial<AppearanceState["settings"]>;
    fixedUnavailable?: boolean;
  } = {}
): AppearanceState {
  return {
    discovered: patch.discovered ?? [],
    draw: null,
    fixedUnavailable: patch.fixedUnavailable ?? false,
    settings: { ...DEFAULT_APPEARANCE_SETTINGS, ...patch.settings }
  };
}

function groups(data: (AppearanceOption | AppearanceOptionGroup)[] | undefined) {
  return (data ?? []).filter((d): d is AppearanceOptionGroup => "group" in d);
}

function optionValues(data: (AppearanceOption | AppearanceOptionGroup)[] | undefined) {
  return (data ?? []).flatMap((d) => ("group" in d ? d.items : [d])).map((o) => o.value);
}

describe("deriveAppearanceView: Random list", () => {
  it("one theme released: the only option is selected, disabled and explained", () => {
    const view = deriveAppearanceView(state(), { enabled: ONE });
    expect(view.random?.value).toEqual(["refined-gold"]);
    expect(view.random?.atFloor).toBe(true);
    expect(view.random?.helper).toBe(APPEARANCE_COPY.floorHelper);
    expect(optionValues(view.random?.data)).toEqual(["refined-gold"]);
    expect(groups(view.random?.data)[0]?.items[0]?.disabled).toBe(true);
  });

  it("nothing discovered but Refined Gold: Undiscovered themes first, both selected, no floor", () => {
    const view = deriveAppearanceView(state(), { enabled: ALL });
    expect(view.random?.data[0]).toEqual({
      value: UNDISCOVERED_VALUE,
      label: "Undiscovered themes"
    });
    expect(view.random?.value).toEqual([UNDISCOVERED_VALUE, "refined-gold"]);
    expect(view.random?.atFloor).toBe(false);
    expect(view.random?.helper).toBe(APPEARANCE_COPY.discoveryHelper);
    expect(groups(view.random?.data).map((g) => g.group)).toEqual(["Ceremony"]);
  });

  it("lists only discovered themes, in catalog order, and selects those not excluded", () => {
    const view = deriveAppearanceView(
      state({ discovered: ["noir", "ballot"], settings: { excluded: ["noir"] } }),
      { enabled: ALL }
    );
    expect(optionValues(view.random?.data)).toEqual([
      UNDISCOVERED_VALUE,
      "refined-gold",
      "ballot",
      "noir"
    ]);
    expect(view.random?.value).toEqual([UNDISCOVERED_VALUE, "refined-gold", "ballot"]);
  });

  it("Undiscovered themes off is unselected but still offered", () => {
    const view = deriveAppearanceView(
      state({ settings: { undiscoveredEnabled: false } }),
      { enabled: ALL }
    );
    expect(optionValues(view.random?.data)).toContain(UNDISCOVERED_VALUE);
    expect(view.random?.value).toEqual(["refined-gold"]);
    expect(view.random?.atFloor).toBe(true);
  });

  it("all discovered: no Undiscovered option and no discovery helper", () => {
    const view = deriveAppearanceView(state({ discovered: [...ALL] }), { enabled: ALL });
    expect(optionValues(view.random?.data)).not.toContain(UNDISCOVERED_VALUE);
    expect(view.random?.helper).toBeNull();
    expect(view.random?.value).toEqual([...ALL]);
    expect(view.random?.atFloor).toBe(false);
  });

  it("shows the Cinema heading only when a Cinema theme is discovered", () => {
    const context = {
      enabled: FIXTURE_ENABLED,
      catalog: FIXTURE,
      labels: FIXTURE_LABELS
    };
    const before = deriveAppearanceView(state(), context);
    expect(groups(before.random?.data).map((g) => g.group)).toEqual(["Ceremony"]);
    const after = deriveAppearanceView(state({ discovered: [cinemaA] }), context);
    expect(groups(after.random?.data).map((g) => g.group)).toEqual([
      "Ceremony",
      "Cinema"
    ]);
    expect(groups(after.random?.data)[1]?.items).toEqual([
      { value: "cinema-a", label: "Cinema A" }
    ]);
  });

  it("an emptied selection falls back to everything discovered, selected", () => {
    const view = deriveAppearanceView(
      state({
        discovered: ["ballot"],
        settings: { excluded: ["refined-gold", "ballot"], undiscoveredEnabled: false }
      }),
      { enabled: ALL }
    );
    expect(view.random?.value).toEqual(["refined-gold", "ballot"]);
    expect(view.random?.atFloor).toBe(false);
  });

  it("the last selected theme is the disabled one when Undiscovered is off", () => {
    const view = deriveAppearanceView(
      state({
        discovered: ["ballot"],
        settings: { excluded: ["refined-gold"], undiscoveredEnabled: false }
      }),
      { enabled: ALL }
    );
    expect(view.random?.value).toEqual(["ballot"]);
    const items = groups(view.random?.data).flatMap((g) => g.items);
    expect(items.filter((o) => o.disabled).map((o) => o.value)).toEqual(["ballot"]);
  });
});

describe("deriveAppearanceView: Fixed and Random", () => {
  it("Random: Theme control reads Random, with the Random helper and no Select", () => {
    const view = deriveAppearanceView(state(), { enabled: ALL });
    expect(view.selection.value).toBe("random");
    expect(view.selection.helper).toBe(APPEARANCE_COPY.randomHelper);
    expect(view.fixed).toBeNull();
    expect(view.random).not.toBeNull();
  });

  it("Fixed: a grouped Select of discovered themes and the Fixed helper", () => {
    const view = deriveAppearanceView(
      state({ discovered: ["noir"], settings: { fixed: "noir" } }),
      { enabled: ALL }
    );
    expect(view.selection.value).toBe("fixed");
    expect(view.selection.helper).toBe(APPEARANCE_COPY.fixedHelper);
    expect(view.random).toBeNull();
    expect(view.fixed?.value).toBe("noir");
    expect(view.fixed?.data).toEqual([
      {
        group: "Ceremony",
        items: [
          { value: "refined-gold", label: "Refined Gold" },
          { value: "noir", label: "Noir" }
        ]
      }
    ]);
  });

  it("Fixed on one theme released: one option", () => {
    const view = deriveAppearanceView(state({ settings: { fixed: "refined-gold" } }), {
      enabled: ONE
    });
    expect(view.fixed?.data.flatMap((g) => g.items)).toHaveLength(1);
  });

  it("a stored Fixed theme that is not released shows Random and says why", () => {
    const view = deriveAppearanceView(state({ fixedUnavailable: true }), {
      enabled: ONE
    });
    expect(view.selection.value).toBe("random");
    expect(view.selection.note).toBe(APPEARANCE_COPY.fixedUnavailable);
  });

  it("a stored Fixed theme the person has not met still appears in the list", () => {
    const view = deriveAppearanceView(state({ settings: { fixed: "lightbox" } }), {
      enabled: ALL
    });
    expect(view.fixed?.data.flatMap((g) => g.items.map((o) => o.value))).toEqual([
      "refined-gold",
      "lightbox"
    ]);
  });

  it("the filter offers Light, Dark and Either, with Either the default", () => {
    const view = deriveAppearanceView(state(), { enabled: ALL });
    expect(view.filter.value).toBe("either");
    expect(view.filter.options).toEqual([
      { value: "light", label: "Light" },
      { value: "dark", label: "Dark" },
      { value: "either", label: "Either" }
    ]);
    expect(view.filter.helper).toBeNull();
  });
});

describe("deriveAppearanceView: pool filter", () => {
  const disabled = (view: ReturnType<typeof deriveAppearanceView>) =>
    view.filter.options.filter((o) => o.disabled).map((o) => o.value);

  it("marks a filter that would leave no themes as unavailable", () => {
    const view = deriveAppearanceView(
      state({ settings: { undiscoveredEnabled: false } }),
      { enabled: ALL }
    );
    expect(disabled(view)).toEqual(["dark"]);
    expect(view.filter.helper).toBe(APPEARANCE_COPY.unavailableHelper);
  });

  it("the Random list holds only themes inside the filter", () => {
    const view = deriveAppearanceView(
      state({ discovered: ["noir", "ballot"], settings: { filter: "dark" } }),
      { enabled: ALL }
    );
    expect(optionValues(view.random?.data)).toEqual([UNDISCOVERED_VALUE, "noir"]);
    expect(view.random?.value).toEqual([UNDISCOVERED_VALUE, "noir"]);
  });

  it("Fixed offers only themes inside the filter", () => {
    const view = deriveAppearanceView(
      state({
        discovered: ["noir", "ballot"],
        settings: { fixed: "noir", filter: "dark" }
      }),
      { enabled: ALL }
    );
    expect(view.fixed?.data.flatMap((g) => g.items.map((o) => o.value))).toEqual([
      "noir"
    ]);
  });

  it("a Fixed theme outside the filter shows the unavailable fallback", () => {
    const view = deriveAppearanceView(
      state({ discovered: ["ballot"], settings: { fixed: "ballot", filter: "dark" } }),
      { enabled: ALL }
    );
    expect(view.selection.value).toBe("random");
    expect(view.selection.note).toBe(APPEARANCE_COPY.fixedUnavailable);
    expect(view.fixed).toBeNull();
    // Nothing seen is dark, so there is nothing for Fixed to offer.
    expect(view.selection.options[1]?.disabled).toBe(true);
  });

  it("a stored filter with nothing seen inside it draws its undiscovered themes", () => {
    const view = deriveAppearanceView(
      state({ settings: { filter: "dark", undiscoveredEnabled: false } }),
      { enabled: ALL }
    );
    expect(view.random?.value).toEqual([UNDISCOVERED_VALUE]);
  });
});

describe("planAppearanceChange: pool filter", () => {
  const context = {
    enabled: ALL,
    currentBrand: "ballot" as BrandId,
    identity: "user:42",
    day: 20766
  };

  it("under Random writes the filter and leaves the page for the next draw", () => {
    expect(
      planAppearanceChange({ kind: "filter", filter: "dark" }, state(), context)
    ).toEqual({
      patch: { mode_preference: "dark" },
      page: null,
      clearShuffle: false
    });
  });

  it("refuses a filter that would leave an empty pool", () => {
    expect(
      planAppearanceChange(
        { kind: "filter", filter: "dark" },
        state({ settings: { undiscoveredEnabled: false } }),
        context
      )
    ).toBeNull();
  });

  it("falls back to Random when the Fixed theme leaves the filter, and draws", () => {
    const plan = planAppearanceChange(
      { kind: "filter", filter: "dark" },
      state({ settings: { fixed: "ballot" } }),
      context
    );
    expect(plan?.patch.mode_preference).toBe("dark");
    expect(plan?.patch.brand_preference).toBeUndefined();
    expect(["red-carpet", "noir"]).toContain(plan?.patch.daily_draw?.brand);
    expect(plan?.patch.add_discovered_brands).toEqual([plan?.patch.daily_draw?.brand]);
    expect(plan?.page?.mode).toEqual(DARK_MODE);
    expect(plan?.clearShuffle).toBe(true);
  });

  it("restores the Fixed theme when it comes back inside the filter", () => {
    const plan = planAppearanceChange(
      { kind: "filter", filter: "either" },
      state({ settings: { fixed: "ballot", filter: "dark" } }),
      context
    );
    expect(plan?.page).toEqual({ brand: "ballot", mode: LIGHT_MODE });
    expect(plan?.patch).toEqual({ mode_preference: "either" });
  });

  it("will not fix a theme outside the filter", () => {
    const dark = state({ discovered: ["noir"], settings: { filter: "dark" } });
    expect(
      planAppearanceChange({ kind: "fixed", brand: "ballot" }, dark, context)
    ).toBeNull();
    // The theme on screen is light, so Fixed pins a dark one instead.
    expect(
      planAppearanceChange({ kind: "selection", selection: "fixed" }, dark, context)
        ?.patch
    ).toEqual({ brand_preference: "noir" });
  });
});

describe("applyRandomListChange", () => {
  it("removing a theme excludes it", () => {
    const patch = applyRandomListChange(
      state({ discovered: ["ballot", "noir"] }),
      [UNDISCOVERED_VALUE, "refined-gold", "ballot"],
      { enabled: ALL }
    );
    expect(patch).toEqual({ random_excluded_brands: ["noir"] });
  });

  it("adding a theme back drops its exclusion", () => {
    const patch = applyRandomListChange(
      state({ discovered: ["ballot", "noir"], settings: { excluded: ["noir"] } }),
      [UNDISCOVERED_VALUE, "refined-gold", "ballot", "noir"],
      { enabled: ALL }
    );
    expect(patch).toEqual({ random_excluded_brands: [] });
  });

  it("toggling Undiscovered themes writes only that field", () => {
    const patch = applyRandomListChange(state(), ["refined-gold"], { enabled: ALL });
    expect(patch).toEqual({ undiscovered_enabled: false });
  });

  it("rejects a change that leaves nothing selected", () => {
    expect(
      applyRandomListChange(state({ settings: { undiscoveredEnabled: false } }), [], {
        enabled: ALL
      })
    ).toBeNull();
    expect(applyRandomListChange(state(), [], { enabled: ONE })).toBeNull();
  });

  it("accepts removing the last theme while Undiscovered themes keeps an option", () => {
    const patch = applyRandomListChange(state(), [UNDISCOVERED_VALUE], { enabled: ALL });
    expect(patch).toEqual({ random_excluded_brands: ["refined-gold"] });
  });

  it("keeps exclusions for themes not yet discovered", () => {
    const patch = applyRandomListChange(
      state({ discovered: ["ballot"], settings: { excluded: ["noir"] } }),
      [UNDISCOVERED_VALUE, "refined-gold"],
      { enabled: ALL }
    );
    expect(patch).toEqual({ random_excluded_brands: ["ballot", "noir"] });
  });

  it("returns an empty patch when nothing changed", () => {
    expect(
      applyRandomListChange(state(), [UNDISCOVERED_VALUE, "refined-gold"], {
        enabled: ALL
      })
    ).toEqual({});
  });
});

describe("planAppearanceChange", () => {
  const context = {
    enabled: ALL,
    currentBrand: "ballot" as BrandId,
    identity: "user:42",
    day: 20766
  };
  const discovered: BrandId[] = ["ballot", "noir"];

  it("an unchanged value writes nothing", () => {
    expect(
      planAppearanceChange({ kind: "filter", filter: "either" }, state(), context)
    ).toBeNull();
  });

  it("Random to Fixed pins the theme on screen and ends a shuffle", () => {
    const plan = planAppearanceChange(
      { kind: "selection", selection: "fixed" },
      state({ discovered }),
      context
    );
    expect(plan?.patch).toEqual({ brand_preference: "ballot" });
    expect(plan?.page?.brand).toBe("ballot");
    expect(plan?.clearShuffle).toBe(true);
  });

  it("changing the Fixed theme repaints it at once", () => {
    const plan = planAppearanceChange(
      { kind: "fixed", brand: "noir" },
      state({ discovered, settings: { fixed: "ballot" } }),
      context
    );
    expect(plan?.patch).toEqual({ brand_preference: "noir" });
    expect(plan?.page).toEqual({ brand: "noir", mode: DARK_MODE });
    expect(plan?.clearShuffle).toBe(true);
  });

  it("Fixed to Random uses today's record when there is one", () => {
    const record = {
      day: 20766,
      brand: id("noir"),
      rounds: { ceremony: [id("noir")], cinema: [] }
    };
    const plan = planAppearanceChange(
      { kind: "selection", selection: "random" },
      { ...state({ discovered, settings: { fixed: "ballot" } }), draw: record },
      context
    );
    expect(plan?.patch).toEqual({ brand_preference: "random" });
    expect(plan?.page?.brand).toBe("noir");
  });

  it("Fixed to Random draws now without a record, and saves the draw and its discovery", () => {
    const plan = planAppearanceChange(
      { kind: "selection", selection: "random" },
      state({ settings: { fixed: "ballot" } }),
      context
    );
    expect(plan?.patch.brand_preference).toBe("random");
    expect(plan?.patch.daily_draw?.day).toBe(20766);
    expect(plan?.page?.brand).toBe(plan?.patch.daily_draw?.brand);
    const drawn = plan?.patch.daily_draw?.brand;
    if (drawn && drawn !== "refined-gold") {
      expect(plan?.patch.add_discovered_brands).toEqual([drawn]);
    }
  });

  it("Random-list changes do not touch the page", () => {
    const list = planAppearanceChange(
      { kind: "random-list", value: [UNDISCOVERED_VALUE, "refined-gold", "ballot"] },
      state({ discovered }),
      context
    );
    expect(list?.patch).toEqual({ random_excluded_brands: ["noir"] });
    expect(list?.page).toBeNull();
  });

  it("a rejected Random-list change plans nothing", () => {
    expect(
      planAppearanceChange({ kind: "random-list", value: [] }, state(), {
        ...context,
        enabled: ONE
      })
    ).toBeNull();
  });
});

describe("patches", () => {
  it("merges later fields over earlier ones and adds up discoveries", () => {
    expect(
      mergeAppearancePatches(
        { mode_preference: "light", add_discovered_brands: ["noir"] },
        { mode_preference: "dark", add_discovered_brands: ["noir", "ballot"] }
      )
    ).toEqual({ mode_preference: "dark", add_discovered_brands: ["noir", "ballot"] });
  });

  it("applies a patch to the saved values for the optimistic view", () => {
    const next = applyAppearancePatch(
      state({ discovered: ["ballot"] }),
      {
        brand_preference: "noir",
        mode_preference: "light",
        random_excluded_brands: ["ballot"],
        undiscovered_enabled: false,
        add_discovered_brands: ["noir"]
      },
      ALL
    );
    expect(next.settings).toEqual({
      fixed: "noir",
      filter: "light",
      excluded: ["ballot"],
      undiscoveredEnabled: false
    });
    expect(next.discovered).toEqual(["ballot", "noir"]);
    expect(
      applyAppearancePatch(
        state({ settings: { fixed: "noir" } }),
        { brand_preference: "random" },
        ALL
      ).settings.fixed
    ).toBeNull();
  });

  it("words the save status", () => {
    expect(saveStatusText("saving")).toBe("Saving…");
    expect(saveStatusText("saved")).toBe("Saved");
    expect(saveStatusText("idle")).toBe("");
  });
});

describe("pageForValues", () => {
  const context = { enabled: ALL, currentBrand: "ballot" as BrandId, day: 20766 };
  const record = {
    day: 20766,
    brand: id("noir"),
    rounds: { ceremony: [id("noir")], cinema: [] }
  };

  it("keeps the theme on screen when there is nothing to draw from", () => {
    expect(pageForValues(state({ settings: { filter: "dark" } }), context)).toEqual({
      brand: "ballot",
      mode: LIGHT_MODE
    });
  });

  it("prefers the Fixed theme, then today's record", () => {
    expect(pageForValues(state({ settings: { fixed: "noir" } }), context)?.brand).toBe(
      "noir"
    );
    expect(pageForValues({ ...state(), draw: record }, context)?.brand).toBe("noir");
  });

  it("ignores a record from an earlier day", () => {
    expect(
      pageForValues({ ...state(), draw: { ...record, day: 20765 } }, context)?.brand
    ).toBe("ballot");
  });
});
