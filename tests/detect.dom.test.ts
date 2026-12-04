// @vitest-environment jsdom
/* Detection-layer tests against REAL McMaster spec-table DOM (captured 2026-07-25).
 * Regression target: the nested-group parser bug that shifted every label/value pair
 * after a headerless group row (live symptom: ASTM F835 missing on 91253A312). */
import { describe, it, expect, beforeEach } from "vitest";
import {
  getSpecs, getSpecEntries, resetSpecCache, specValue, topLevelValue,
  detectStandard, detectPartType, detectUnits, detectNominalMm, detectThreadClass, detect,
  detectCoiledStandard, detectSpringStandard, detectDutyRating,
} from "../src/detection/detect";
import {
  renderPage, SCREW_91253A312, PIN_91612A221, PIN_92373A219,
  PIN_95755A481, PIN_95755A481_TITLE,
} from "./fixtures/specTable";
import { buildPanel, removeUI } from "../src/ui/panel";

// jsdom doesn't implement innerText; shim it to textContent.
Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

beforeEach(() => { resetSpecCache(); document.body.innerHTML = ""; });

describe("spec-table parser — nested groups (91253A312)", () => {
  beforeEach(() => {
    renderPage("/91253A312/", 'Black-Oxide Alloy Steel Hex-Drive Flat Head Screw, 1/4"-28 Thread Size', SCREW_91253A312);
    resetSpecCache();
  });

  it("THE BUG: fields after a headerless group row are no longer shifted", () => {
    const s = getSpecs();
    expect(s["Specifications Met"]).toBe("ASTM F835");
    expect(s["Thread Fit"]).toBe("Unified Standard Class 3A");
    expect(s["Thread Type"]).toBe("UNF");
    expect(s["System of Measurement"]).toBe("Inch");
    expect(s["Drive Size"]).toBe('5/32"');
  });

  it("fields BEFORE the group row still parse", () => {
    const s = getSpecs();
    expect(s["Thread Size"]).toBe('1/4"-28');
    expect(s["Thread Direction"]).toBe("Right Hand");
    expect(s["Countersink Angle"]).toBe("82°");
  });

  it("grouped dimensions are exposed under a qualified key", () => {
    const s = getSpecs();
    expect(s["Head Diameter"]).toBe('0.531"');
    expect(s["Head Height"]).toBe('0.161"');
  });

  it("the group header itself is not emitted as a spec", () => {
    const entries = getSpecEntries();
    expect(entries.find((e) => e.label === "Head" && e.group === null)).toBeUndefined();
    expect(entries.filter((e) => e.group === "Head").map((e) => e.label)).toEqual(["Diameter", "Height"]);
  });

  it("every row is accounted for (no drift): 30 rows - 1 header = 29 entries", () => {
    expect(getSpecEntries()).toHaveLength(29);
  });

  it("a screw's Head>Diameter is NOT read as the part's nominal diameter", () => {
    expect(topLevelValue("Diameter")).toBe("");
    expect(detectNominalMm()).toBeNull();   // no ISO 286 fit can be computed from a head dia
  });

  it("routes to the thread engine with the standard and class detected", () => {
    expect(detectPartType()).toBe("thread");
    expect(detectStandard()).toBe("ASTM F835");
    expect(detectThreadClass()).toBe("3A");
    expect(detectUnits()).toBe("inch");
  });

  it("detect() surfaces threadClass end-to-end", () => {
    const d = detect();
    expect(d.partType).toBe("thread");
    expect(d.threadClass).toBe("3A");
    expect(d.units).toBe("in");
    expect(d.hasShownTolerance).toBe(false);
  });
});

describe("thread engine rendered through the panel (real DOM)", () => {
  beforeEach(() => { removeUI(); });

  it("91253A312: class 3A read from the page produces the published limits", () => {
    renderPage("/91253A312/", 'Hex-Drive Flat Head Screw, 1/4"-28 Thread Size', SCREW_91253A312);
    resetSpecCache();
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).toContain("0.2268");
    expect(out).toContain("0.2243");
    expect(out).toContain("Class on page");      // not an assumption
    expect(out).toContain("3A");
    expect(out).not.toContain("Max Ø");
  });

  it("nut: routes to the internal class and shows 2B limits", () => {
    renderPage("/94804A029/", "Steel Hex Nut, 1/4\"-20", [
      ["Thread Size", '1/4"-20'],
      ["Thread Fit", "Class 2B"],
      ["Specifications Met", "ASME B18.2.2"],
      ["System of Measurement", "Inch"],
    ]);
    resetSpecCache();
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).toContain("0.2175");     // 2B min = basic
    expect(out).toContain("0.2224");     // 2B max
    expect(out).toContain("internal");
  });

  it("metric screw with no class cited: assumes 6g and says it is assuming", () => {
    renderPage("/91290A115/", "Alloy Steel Socket Head Screw, M6 x 1 mm", [
      ["Thread Size", "M6 x 1"],
      ["Specifications Met", "ISO 4762"],
      ["System of Measurement", "Metric"],
    ]);
    resetSpecCache();
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).toContain("5.324");
    expect(out).toContain("5.212");
    expect(out).toContain("assuming");
  });

  it("size outside the shipped tables: no numbers, states the coverage", () => {
    renderPage("/99999A1/", "Giant Screw", [
      ["Thread Size", "M64 x 6"],
      ["Specifications Met", "ISO 965"],
    ]);
    resetSpecCache();
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).not.toContain("Pitch Ø ");
    expect(out).toContain("M1.6 through M39");
  });
});

describe("ISO 13337 light-duty pins now render numbers (97161A132)", () => {
  beforeEach(() => { removeUI(); });

  it("3 mm DIN 7346 / ISO 13337: shows free Ø 3.30–3.50, no longer withheld", () => {
    renderPage("/97161A132/", "Slotted Spring Pin, 3 mm Diameter", [
      ["Pin Type", "Spring"],
      ["Shaft Type", "Slotted"],
      ["Diameter", "3 mm"],
      ["Specifications Met", "DIN 7346, ISO 13337"],
      ["System of Measurement", "Metric"],
    ]);
    resetSpecCache();
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).toContain("3.30");
    expect(out).toContain("3.50");
    expect(out).toContain("ISO 13337");
    expect(out).toContain("H12");
    expect(out).not.toContain("Not showing numbers");
  });

  it("heavy-duty pins are unaffected and still cite ISO 8752", () => {
    renderPage("/98089A420/", "Slotted Spring Pin, 6 mm Diameter", [
      ["Pin Type", "Spring"],
      ["Shaft Type", "Slotted"],
      ["Diameter", "6 mm"],
      ["Specifications Met", "ISO 8752, DIN 1481"],
      ["System of Measurement", "Metric"],
    ]);
    resetSpecCache();
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).toContain("6.40");
    expect(out).toContain("6.70");
  });
});

describe("flat spec tables still parse (no regression)", () => {
  it("coiled metric pin", () => {
    renderPage("/91612A221/", "Coiled Spring Pin, 3 mm Diameter", PIN_91612A221);
    resetSpecCache();
    const s = getSpecs();
    expect(s["Specifications Met"]).toBe("ISO 8750");
    expect(s["Shaft Type"]).toBe("Coiled");
    expect(detectPartType()).toBe("spring-coiled");
    expect(detectNominalMm()).toBe(3);
    expect(detectUnits()).toBe("metric");
  });

  it("inch slotted pin: fractional size + inch units", () => {
    renderPage("/92373A219/", '18-8 Stainless Steel Slotted Spring Pin, 5/32" Diameter', PIN_92373A219);
    resetSpecCache();
    expect(detectPartType()).toBe("spring-slotted");
    expect(detectUnits()).toBe("inch");
    expect(detectNominalMm()).toBeCloseTo(3.969, 3);   // 5/32" in mm
  });
});

describe("parser edge cases", () => {
  it("indented rows with no preceding group header keep their bare label", () => {
    renderPage("/1234A5/", "Odd Part", [["Diameter", "6 mm", true], ["Specifications Met", "ISO 2338"]]);
    resetSpecCache();
    expect(getSpecs()["Diameter"]).toBe("6 mm");
    expect(getSpecs()["Specifications Met"]).toBe("ISO 2338");
  });

  it("a top-level label wins over a grouped one with the same name, whatever the order", () => {
    renderPage("/1234A6/", "Pin With Head", [
      ["Head", ""], ["Diameter", '0.531"', true], ["Diameter", "6 mm"],
    ]);
    resetSpecCache();
    expect(getSpecs()["Diameter"]).toBe("6 mm");
    expect(getSpecs()["Head Diameter"]).toBe('0.531"');
    expect(topLevelValue("Diameter")).toBe("6 mm");
  });

  it("a group's scope ends at the next top-level row", () => {
    renderPage("/1234A7/", "Grouped", [
      ["Head", ""], ["Diameter", "10 mm", true], ["Material", "Steel"], ["Length", "20 mm"],
    ]);
    resetSpecCache();
    const e = getSpecEntries();
    expect(e.find((x) => x.label === "Material")!.group).toBeNull();
    expect(e.find((x) => x.label === "Length")!.group).toBeNull();
    expect(e.find((x) => x.label === "Diameter")!.group).toBe("Head");
  });

  it("multiple groups don't bleed into each other", () => {
    renderPage("/1234A8/", "Two Groups", [
      ["Head", ""], ["Diameter", "10 mm", true],
      ["Socket", ""], ["Diameter", "5 mm", true], ["Depth", "3 mm", true],
    ]);
    resetSpecCache();
    const s = getSpecs();
    expect(s["Head Diameter"]).toBe("10 mm");
    expect(s["Socket Diameter"]).toBe("5 mm");
    expect(s["Socket Depth"]).toBe("3 mm");
  });

  it("specValue() falls back across candidate labels", () => {
    renderPage("/1234A9/", "Pin", [["Pin Diameter", "4 mm"]]);
    resetSpecCache();
    expect(specValue("Diameter", "Pin Diameter")).toBe("4 mm");
    expect(specValue("Nope", "Nada")).toBe("");
  });

  it("no spec table: empty map, no throw", () => {
    document.body.innerHTML = "<h1>Nothing here</h1>";
    resetSpecCache();
    expect(getSpecs()).toEqual({});
    expect(detectPartType()).toBe("unknown");
  });

  it("cache invalidates when the SPA renders the table late", () => {
    history.pushState({}, "", "/91612A221/");
    document.body.innerHTML = "";
    resetSpecCache();
    expect(getSpecs()).toEqual({});          // first read: table not there yet
    renderPage("/91612A221/", "Coiled Spring Pin, 3 mm Diameter", PIN_91612A221);
    expect(getSpecs()["Specifications Met"]).toBe("ISO 8750");   // no manual reset
  });
});

/* 🐞 THE PITCH TRAP — found by Niv from a panel screenshot, 2026-08-04.
 *
 * detectNominalMm falls back to scanning the page title for "<n> mm" when there is no top-level
 * Diameter row — which is EVERY screw, since screws carry "Thread > Size". A metric screw's title
 * leads with its PITCH, so the panel displayed "Nominal Ø 0.8 mm" for an M5 screw. The head
 * numbers were unaffected (they key off Thread Size), but the field is user-visible and switching
 * Part type to ISO 286 would have computed a fit for a 0.8 mm shaft.
 */
describe("detectNominalMm — metric screw titles must not yield the thread pitch", () => {
  beforeEach(() => { document.body.innerHTML = ""; resetSpecCache(); });

  function titled(t: string): void {
    renderPage("/x/", t, [["Thread", ""], ["Size", "M5 x 0.8 mm", true], ["Length", "30 mm"]]);
    document.title = t;
    resetSpecCache();
  }

  it("reads M5 as 5 mm, not 0.8", () => {
    titled("Class 12.9 Socket Head Screw, M5 x 0.8 mm Thread, 30 mm Long");
    expect(detectNominalMm()).toBe(5);
  });

  it("handles the × glyph and a decimal thread size", () => {
    titled("Socket Head Screw, M2.5 × 0.45 mm Thread, 12 mm Long");
    expect(detectNominalMm()).toBe(2.5);
  });

  it("still refuses to read a LENGTH as a diameter", () => {
    titled("Socket Head Screw, 30 mm Long");
    expect(detectNominalMm()).toBeNull();
  });

  it("an explicit mm Diameter in the title still wins", () => {
    titled("Dowel Pin, 4 mm Diameter, 20 mm Long");
    expect(detectNominalMm()).toBe(4);
  });
});

/* ════════════════════════════════════════════════════════════════════════════════════════════
 * 🐞🐞 THE INCH COILED PIN THAT SLIPPED THE GUARD (2026-08-07, live `95755A481`, §0a-26).
 *
 * `detectSpringStandard()` (slotted) tested `ASME B18.8.2`; `detectCoiledStandard()` (coiled)
 * tested only `ASME B18.8.4`. `inchSpringGuard`'s own comment said the guard covered BOTH — it
 * was written for both and implemented for one. A 5/16" heavy-duty coiled pin citing B18.8.2 was
 * therefore served ISO 8750 METRIC numbers for "nearest standard size Ø8 mm" on a Ø7.938 mm pin,
 * and the recommended hole (8.000–8.150) contradicted McMaster's printed 0.312"–0.319".
 *
 * ✅ **THE DEBT IS DISCHARGED.** These ran against synthetic rows for one turn; they now run
 * against `PIN_95755A481`, captured VERBATIM from the page's own `outerHTML` (§0a-27). The
 * synthetic version asserted the same two fields and would have passed on a page shape McMaster
 * never serves — the §0a-21 trap. Variant-specific cases below still build minimal rows on
 * purpose, to isolate ONE field at a time; the headline case uses the real page.
 * ════════════════════════════════════════════════════════════════════════════════════════════ */
describe("🐞 inch spring pins are guarded in BOTH families (95755A481)", () => {
  beforeEach(() => { document.body.innerHTML = ""; resetSpecCache(); });

  function pin(rows: [string, string][]): void {
    renderPage("/95755A481/", PIN_95755A481_TITLE, rows.map((r) => [r[0], r[1]] as [string, string]));
    resetSpecCache();
  }

  /** The real page, all 22 rows, in document order. */
  function livePin(): void {
    renderPage("/95755A481/", PIN_95755A481_TITLE, PIN_95755A481);
    resetSpecCache();
  }

  it("THE BUG, on the LIVE capture: a COILED pin citing ASME B18.8.2 is guarded", () => {
    livePin();
    expect(detectCoiledStandard()).toBe("asme-inch");
  });

  /* ⭐ The capture also proves the parser reads this page at all — 22 rows, no indented rows,
   * fractions marked up as `<span class="af">5/16</span>"`. If any of that were wrong the guard
   * would be moot, because nothing would resolve. */
  it("parses the live page: 22 rows, and the marked-up fractions come through", () => {
    livePin();
    expect(getSpecEntries()).toHaveLength(22);
    expect(specValue("Diameter")).toBe('5/16"');
    expect(specValue("Length")).toBe('2 1/2"');
    expect(specValue("For Hole Diameter")).toBe('0.312" to 0.319"');
    expect(detectUnits()).toBe("inch");
  });

  it("reads the live Duty Rating — the field the panel was ignoring", () => {
    livePin();
    expect(detectDutyRating()).toBe("heavy");
  });

  /* ⭐⭐ THE END-TO-END PROOF, and the reason the full-HTML capture was worth asking for.
   * This renders the ACTUAL panel on the ACTUAL page and asserts what a human would have had to
   * eyeball: the inch guard, and NO ISO 8750 metric numbers anywhere. Before §0a-26 this page
   * rendered `Free Ø 8.30–8.63 mm` for a 7.938 mm pin, and recommended a Ø8 H12 hole that
   * contradicts McMaster's own printed `0.312"–0.319"`.
   * 📌 This is the class of check that previously REQUIRED a page load and a screenshot. It now
   * runs on every build, for free — which is the whole point of capturing the DOM. */
  /* v0.9.50 — the guard became a SERVE: ASME B18.8.2 Table 9.4.4-2, HEAVY duty from the page's
   * own Duty Rating, 5/16" → A 0.322–0.334"; length 2 1/2" in the coiled 1/32–3/8 row, over 2 to 3
   * ⇒ ±0.015" (Table 9.4.2-1). The metric numbers below must still never appear. */
  it("⭐ END-TO-END: the live page is served from ASME B18.8.2 (heavy), and no ISO 8750 numbers", () => {
    removeUI();
    livePin();
    buildPanel();
    const html = document.getElementById("mtol-out")!.innerHTML;
    expect(html).toContain("0.322–0.334");   // row A limits (session 40: no "Free Ø" headline)
    expect(html).toContain("<b>heavy</b> duty");
    expect(html).toContain("±0.015");
    expect(html).toContain("2.485");
    expect(html).toContain("2.515");
    expect(html).toContain("0.312\" to 0.319\"");   // McMaster's own hole, quoted
    expect(html).toContain("B18.8.2");
    // ⚠ The numbers that used to be here, and must never come back on an inch page.
    expect(html).not.toContain("8.30");     // ISO 8750 Ø8 free-OD min
    expect(html).not.toContain("8.63");     // ...and max
    expect(html).not.toContain("8.150");    // the Ø8 H12 hole that contradicted McMaster's own
    expect(html).not.toMatch(/mm/);    // nothing metric on an inch page
  });

  it("...and B18.8.4 still is, so the fix WIDENED the guard rather than moving it", () => {
    pin([["Specifications Met", "ASME B18.8.4"]]);
    expect(detectCoiledStandard()).toBe("asme-inch");
  });

  it("the SLOTTED sibling now accepts both too", () => {
    pin([["Specifications Met", "ASME B18.8.2"]]);
    expect(detectSpringStandard()).toBe("asme-inch");
    pin([["Specifications Met", "ASME B18.8.4"]]);
    expect(detectSpringStandard()).toBe("asme-inch");
  });

  /* ⚠ A cited ISO standard must still win outright — the guard widened, it did not take over. */
  it("a cited ISO 8748 still reads as heavy duty", () => {
    pin([["Specifications Met", "ISO 8748"], ["Duty Rating", "Standard"]]);
    expect(detectCoiledStandard()).toBe("heavy");
  });

  /* ⭐ McMaster's own field, used ONLY where nothing is cited (§0a-10 lesson, third instance). */
  it("reads the Duty Rating field the page prints", () => {
    pin([["Specifications Met", "ASME B18.8.2"], ["Duty Rating", "Heavy"]]);
    expect(detectDutyRating()).toBe("heavy");
    pin([["Duty Rating", "Light"]]);
    expect(detectDutyRating()).toBe("light");
    pin([["Material", "Carbon Steel"]]);
    expect(detectDutyRating()).toBeNull();
  });
});
