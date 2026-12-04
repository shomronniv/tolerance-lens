// @vitest-environment jsdom
/* P0 REGRESSION — the v0.6.1 dowel/shaft bug (MEMORY.md §0b, VALIDATION_REPORT_v0.6.1.md).
 *
 * The panel rendered a computed ISO 286 fit from a dropdown hardcoded to m6, with no check that
 * the page gave any evidence for that class. On 98105A077 — a pin McMaster explicitly rates
 * undersized/clearance — it displayed an interference fit.
 *
 * The rule these tests pin down: when the fit class is a guess AND McMaster already prints its
 * own tolerance, show McMaster's number and compute nothing. */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache, detectDowelClass, detectShownTolerance } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import {
  renderPage, DOWEL_98381A374, DOWEL_98105A077, DOWEL_91595A951, SCREW_91253A312,
} from "./fixtures/specTable";

// jsdom doesn't implement innerText; shim it to textContent.
Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = ""; });

function open(path: string, title: string, rows: Parameters<typeof renderPage>[2]): string {
  renderPage(path, title, rows);
  resetSpecCache();
  buildPanel();
  return document.getElementById("mtol-out")!.innerHTML;
}

describe("detectDowelClass — only real fit classes, never a standard designation", () => {
  it("reads the class out of a hyphenated standard (DIN 6325-m6)", () => {
    renderPage("/91595A951/", "Dowel Pin, 1 mm", DOWEL_91595A951);
    resetSpecCache();
    expect(detectDowelClass()).toBe("m6");
  });

  it("reads h8 (ISO 2338), not the m6 default", () => {
    renderPage("/1/", "Dowel Pin", [["Pin Type", "Dowel"], ["Diameter", "6 mm"], ["Specifications Met", "ISO 2338-h8"]]);
    resetSpecCache();
    expect(detectDowelClass()).toBe("h8");
  });

  it("returns null when the standard carries no class suffix", () => {
    renderPage("/2/", "Dowel Pin", [["Pin Type", "Dowel"], ["Diameter", "6 mm"], ["Specifications Met", "ISO 2338"]]);
    resetSpecCache();
    expect(detectDowelClass()).toBeNull();
  });

  it("returns null when no standard is cited at all", () => {
    renderPage("/98381A374/", "Dowel Pin", DOWEL_98381A374);
    resetSpecCache();
    expect(detectDowelClass()).toBeNull();
  });

  it("does NOT misread ASTM/SAE designations as fit classes", () => {
    // F835 and J429 both look class-shaped; neither is one.
    renderPage("/91253A312/", "Flat Head Screw", SCREW_91253A312);
    resetSpecCache();
    expect(detectDowelClass()).toBeNull();

    resetSpecCache();
    renderPage("/3/", "Hex Bolt", [["Specifications Met", "ASME B18.2.1, SAE J429, ASTM A574"]]);
    resetSpecCache();
    expect(detectDowelClass()).toBeNull();
  });

  it("rejects an out-of-range IT grade", () => {
    renderPage("/4/", "Pin", [["Specifications Met", "DIN 71"]]);
    resetSpecCache();
    expect(detectDowelClass()).toBeNull();
  });
});

describe("THE BUG: no fabricated fit when McMaster already prints a tolerance", () => {
  /* ⚠ REWRITTEN 2026-08-10 (v0.9.16) — the BEHAVIOUR did not change, the SHAPE did. McMaster's
   * printed band used to be surfaced as a sentence with a length-only table beneath it; it is now a
   * DIMENSION ROW in the same table the computed path uses, because Niv found inch pages showing
   * only a length where metric showed both. Same number, same refusal to compute a class — so
   * these tests still assert exactly what they always did, against the row instead of the prose. */
  it("98381A374 (no standard, tolerance printed): shows McMaster's number, computes nothing", () => {
    const out = open("/98381A374/", "Steel Dowel Pin, 1/32\" Diameter", DOWEL_98381A374);
    /* 🐞 THIS EXPECTATION WAS WRONG UNTIL 2026-08-11, AND IT WAS PINNING THE BUG.
     * It read `0.0313–0.0316`, which is `1/32"` rounded to four decimals — but 1/32" is
     * **0.03125**, five decimals exactly, and McMaster's printed `0" to 0.0003"` puts the band at
     * `0.03125–0.03155`. The old display was half a micron low at both ends and stated a nominal
     * the part does not have.
     * ⚠ Two causes, both now fixed and both found on the Oversized leaf: `dp` was hardcoded to 4 for
     * inch (see `inchDp()` in `dimensions.ts`), and `panelNominalMm()` rounded the size to 3 decimals
     * **in millimetres** before converting back to inches.
     * 📌 A closed leaf carried this: the dowel record was signed at v0.9.10 with `98381A374` among
     * its C5 SKUs. **Being signed is not being correct** — it means the gates were passed with the
     * evidence available, and a test that asserts today's output cannot tell you today's output is
     * right. This is why the anti-drift rule exempts wrong numbers.
     *
     * ⚠⚠ SUPERSEDED THE SAME DAY by Niv's "nothing to add" rule: this page cites no standard, so
     * the panel no longer prints the band at all — it says there is nothing to add. The corrected
     * number is kept in this comment because it is the evidence that the OLD display was wrong, and
     * because `inchDp()` still has to produce it wherever a 1/32" dimension does reach a table. */
    expect(out).toContain("mtol-nothing");
    expect(out).not.toContain("0.0313–0.0316");   // the wrong number, gone
    expect(out).not.toContain("0.03125–0.03155"); // the right number, also not our job here
    expect(out).not.toContain("deviations");      // nothing computed from a class
    expect(out).not.toMatch(/\bm6\b/);
  });

  it("98105A077 (undersized pin): adds nothing, and never an interference fit", () => {
    const out = open("/98105A077/", "Undersized Steel Dowel Pin", DOWEL_98105A077);
    /* ⚠ The positive assertion comes first on purpose. `not.toMatch(/m6/)` passes on an empty
     * string, so after the "nothing to add" rule it can no longer carry this test by itself —
     * §0a-43, a green assertion is evidence about the assertion. */
    expect(out).toContain("mtol-nothing");
    // v0.9.29: this synthetic page cites nothing, so it gets the cites-nothing headline.
    expect(out).toMatch(/cites no governing standard/i);
    expect(out).not.toContain("0.0623–0.0625");   // McMaster's own band: the page already has it
    expect(out).not.toContain("0.0627");          // where an m6 band would start
    // The specific v0.6.1 symptom: an oversized m6 result on a clearance-rated pin.
    expect(out).not.toMatch(/\bm6\b/);
    expect(out).not.toContain("deviations");
  });

  /* ⚠⚠ REWRITTEN 2026-08-10 (v0.9.16). These asserted the "Class on page: m6" / "assuming m6"
   * BANNERS, which the panel trim removed along with the rest of the chrome. The banners are gone;
   * **the behaviour they described is not**, and it is now asserted where it is actually decided —
   * in the numbers. h8 and m6 at the same diameter give different bands, so the band IS the proof
   * of which class was used. That is a stronger assertion than the sentence ever was.
   * ⛔ What is genuinely no longer observable from the panel: whether the class was READ or
   * ASSUMED. Niv chose that deliberately (2026-08-10) when offered a qualifier in the source line. */
  it("91595A951 (DIN 6325-m6): computes m6 because the PAGE says m6", () => {
    const out = open("/91595A951/", "Dowel Pin, 1 mm", DOWEL_91595A951);
    expect(out).toContain("1.008");   // m6 @ Ø1 mm -> +8/+2 µm, and h8 would be 0.986–1.000
    expect(out).toContain("1.002");
    expect(out).toContain("mtol-dims");
    expect(out).toContain("js14");    // the DIN 6325 length rule, named in the source line
  });

  it("h8 on the page is honoured instead of the m6 default", () => {
    const out = open("/5/", "Dowel Pin, 6 mm",
      [["Pin Type", "Dowel"], ["Diameter", "6 mm"], ["Specifications Met", "ISO 2338-h8"]]);
    /* h8 @ Ø6 -> 0/-18 µm. The m6 default would be +4/+12.
     * ⚠ No Length on this page, so it renders as the SINGLE-dimension max/min pair, not the
     * range string a two-dimension table produces — assert the values, not the layout. */
    expect(out).toContain("5.982");
    expect(out).toContain("6.000");
    expect(out).not.toContain("6.004");
  });

  it("no class and no printed tolerance: still computes from the m6 default", () => {
    // Genuinely in the gap — a standard is cited and no number is given. We still compute.
    const out = open("/97395A455/", "Precision Dowel Pin, 6 mm",
      [["Pin Type", "Dowel"], ["Diameter", "6 mm"], ["Specifications Met", "ISO 2338"]]);
    expect(out).toContain("6.004");   // m6 @ Ø6 -> +4/+12
    expect(out).toContain("6.012");
  });
});

/* ⛔ DELETED 2026-08-10 (v0.9.16) — "class selection state", 3 tests, and the quick-reference
 * table test above them. They covered the **Fit class dropdown** and the "Common dowel-pin fits"
 * comparison table, both of which the panel trim removed on Niv's instruction (he confirmed the
 * dropdown's removal explicitly after being told the undersized guard's copy points at it).
 * ⚠ RECORDED RATHER THAN SILENTLY DROPPED, because the deleted tests covered real properties that
 * no longer have a home: a user-picked class overriding a withhold, a picked class NOT leaking
 * across an SPA navigation, and a page class outside the common list still being selectable.
 * ⇒ If the control ever returns, these are the three behaviours it needs tests for again.
 * 📌 `state.dowelClass` still exists and `effectiveDowelClass()` still honours it — only the UI
 * that wrote to it is gone, so restoring the control is a rendering change, not a logic one. */

describe("detectShownTolerance", () => {
  it("returns the printed tolerance row", () => {
    renderPage("/98105A077/", "Undersized Dowel Pin", DOWEL_98105A077);
    resetSpecCache();
    expect(detectShownTolerance()).toEqual({ label: "Diameter Tolerance", value: '-0.0002" to 0"' });
  });

  it("returns null when nothing is printed", () => {
    renderPage("/91612A221/", "Coiled Spring Pin", [["Pin Type", "Spring Pin"], ["Diameter", "3 mm"]]);
    resetSpecCache();
    expect(detectShownTolerance()).toBeNull();
  });
});
