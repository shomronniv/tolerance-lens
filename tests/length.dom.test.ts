// @vitest-environment jsdom
/* S2b — dowel-pin LENGTH tolerance.
 *
 * The dimension McMaster omits on EVERY pin, including the ones where it prints a Diameter
 * Tolerance (verified on the real 98381A374 capture: `Diameter Tolerance` is present, `Length` is
 * followed straight by Double Shear Breaking Strength).
 *
 * Two rules are pinned down here, and they are the same two the dowel bug taught us:
 *   1. Compute only where the data is double-sourced — DIN 6325 (js14, an ISO 286 class) and
 *      ISO 8734 (a banded ±). ⭐ These are DIFFERENT rules giving different numbers; see
 *      src/engines/pinLength.ts. Asserting they agree is what the old version of this file did,
 *      and it was wrong.
 *   2. Everywhere else, NAME the missing standard and show no number. ISO 2338 / DIN 7 bands and
 *      ASME B18.8.2's flat ±0.010" are still single-sourced.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache, detectLengthMm, detectDowelLengthStandard } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, DOWEL_91595A951 } from "./fixtures/specTable";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = ""; });

type Rows = Parameters<typeof renderPage>[2];
function page(rows: Rows, path = "/x/"): void {
  renderPage(path, "Dowel Pin", rows);
  resetSpecCache();
}
function open(rows: Rows): string {
  page(rows);
  buildPanel();
  return document.getElementById("mtol-out")!.innerHTML;
}
const dowel = (extra: Rows): Rows =>
  ([["Pin Type", "Dowel"], ["Diameter", "6 mm"]] as Rows).concat(extra);

describe("detectLengthMm", () => {
  it("reads a metric length", () => {
    page(dowel([["Length", "30 mm"]]));
    expect(detectLengthMm()).toBe(30);
  });

  it('reads a MIXED fraction — `1 1/8"` is 1.125", not 1/8"', () => {
    // The 8x error this guards against: McMaster prints screw/pin lengths in mixed form
    // (real 91253A312 capture), and a bare fraction regex silently reads 0.125".
    page(dowel([["Length", '1 1/8"']]));
    expect(detectLengthMm()).toBeCloseTo(1.125 * 25.4, 4);
  });

  it('reads a bare fraction (`3/8"`)', () => {
    page(dowel([["Length", '3/8"']]));
    expect(detectLengthMm()).toBeCloseTo(0.375 * 25.4, 4);
  });

  it("returns null when the page prints no length", () => {
    page(dowel([["Specifications Met", "DIN 6325-m6"]]));
    expect(detectLengthMm()).toBeNull();
  });
});

describe("detectDowelLengthStandard", () => {
  it("prefers DIN 6325 when a page cites both it and ISO 8734 (91595A951 does)", () => {
    page(dowel([["Specifications Met", "DIN 6325-m6, ISO 8734"]]));
    expect(detectDowelLengthStandard()).toBe("din6325");
  });

  it("does not mistake DIN 7979 or DIN 7346 for DIN 7", () => {
    page(dowel([["Specifications Met", "DIN 7979D"]]));
    expect(detectDowelLengthStandard()).not.toBe("din7");
    page(dowel([["Specifications Met", "DIN 7346"]]), "/y/");
    expect(detectDowelLengthStandard()).not.toBe("din7");
  });

  it("returns null when no pin standard is cited", () => {
    page(dowel([["Specifications Met", "ASTM F835"]]));
    expect(detectDowelLengthStandard()).toBeNull();
  });
});

describe("length renders only where it is double-sourced", () => {
  it("DIN 6325: computes js14 and becomes a two-dimension part", () => {
    const out = open(dowel([["Length", "30 mm"], ["Specifications Met", "DIN 6325-m6"]]));
    expect(out).toContain("js14");
    expect(out).toContain("mtol-dims");          // the callout table, not the max/min pair
    expect(out).toContain('data-dim-key="length"');
    // js14 @ 30 mm -> IT14 = 520 µm -> ±0.26 mm
    expect(out).toContain("29.74");
    expect(out).toContain("30.26");
  });

  /* 🔶→✅ RESOLVED session 11 (§0a-19). Was withheld as CONFLICTED since §0a; settled from ISO
   * 2338:1997's own Table 1 in two official language editions. l=30 falls in the ±0,5 band. */
  it("ISO 2338: shows the banded ± from the standard's own Table 1", () => {
    const out = open(dowel([["Length", "30 mm"], ["Specifications Met", "ISO 2338-h8"]]));
    expect(out).toContain("ISO 2338");
    expect(out).toContain('data-dim-key="length"');
    expect(out).toContain("29.50");
    expect(out).toContain("30.50");
    expect(out).not.toContain("js14");                 // DIN 6325's rule, not this one
    expect(out).not.toContain("second source");        // the old withhold copy is gone
  });

  /* ⚠ THE DOMAIN DIFFERENCE IS THE POINT. ISO 8734 stops at 100 mm; ISO 2338 tabulates to 200.
   * If this ever routes through iso8734Length() it will withhold here, and this test will say so. */
  it("ISO 2338 at l=150: still shows a number where ISO 8734 would have stopped", () => {
    const out = open(dowel([["Length", "150 mm"], ["Specifications Met", "ISO 2338-h8"]]));
    expect(out).toContain('data-dim-key="length"');
    expect(out).toContain("149.25");
    expect(out).toContain("150.75");
  });

  /* ⚠ CHANGED 2026-08-08 (closure gate C3): the withhold is now a visible ROW rather than a
   * floating sentence, so every branch of this family answers in one shape. The INTENT is
   * unchanged and is asserted more precisely — no extrapolated number appears. */
  it("ISO 2338 above 200 mm: withholds rather than extrapolating the top band", () => {
    const out = open(dowel([["Length", "220 mm"], ["Specifications Met", "ISO 2338-h8"]]));
    expect(out).toContain("2–200 mm");
    expect(out).toContain('data-dim-key="length"');
    expect(out).toContain("mtol-dim-withheld");
    expect(out).toContain("mtol-nospec");
    expect(out).not.toContain("219.25");   // the +/-0.75 band, extrapolated
  });

  /* ⭐⭐ THIS TEST WAS PASSING FOR THE WRONG REASON, and the C3 sweep caught it (2026-08-08).
   *
   * Its name says "withholds — the flat ±0.010\" is single-sourced", i.e. it claims to exercise the
   * DOWEL length withhold. It never did. `detectPartType()` matched `ASME B18.8.2` against its
   * spring-pin rule and routed the page to `inchSpringGuard()`, so the assertions passed against
   * the SPRING guard text: "ASME B18.8.2" appeared in it, and it has no length row.
   * ⚠ Both assertions were satisfied by a code path the test was not about — the §0a-15 shape
   * ("a test can assert the wrong property"), and a reminder that a green test proves only what it
   * actually reached.
   * ✅ `Pin Type: Dowel` now outranks the citation (B18.8.2 covers five pin families), so this page
   * routes to the dowel engine and the length withhold it was always meant to check finally runs. */
  /* ⭐⭐⭐ AND NOW IT SHIPS — v0.9.6, 2026-08-09. The withhold this test was written to pin is gone,
   * because the number is double-sourced at last (`pinLength.ts`: amesweb's prose clause + the
   * purchasepartners Fastener Reference Guide's table footnote, "± 0.010 in. (all sizes and
   * lengths)"). ⚠ The test was DELIBERATELY left asserting the withhold so that closing the gap
   * would force a deliberate rewrite rather than silently passing — that mechanism worked: this is
   * the only test in the suite that broke when the branch started shipping. */
  it("ASME B18.8.2 inch DOWEL: ships the flat ±0.010\" length, in inches", () => {
    const out = open(dowel([["Length", '3/8"'], ["Specifications Met", "ASME B18.8.2"]]));
    // NOT the spring guard — that sentence is about a different pin family entirely.
    expect(out).not.toMatch(/Inch spring pin/i);
    // The diameter still computes: it comes from the fit class, not from the pin standard.
    expect(out).toContain('data-dim-key="diameter"');
    // A real length row now, not a withheld one.
    expect(out).toContain('data-dim-key="length"');
    expect(out).not.toContain("mtol-dim-withheld");
    expect(out).toContain("ASME B18.8.2");
    /* 3/8" = 0.3750 ⇒ 0.3650 / 0.3850, rendered at inch precision. ⚠ The unit matters as much as
     * the number here: the same pin through a millimetre path would read 9.5250 ± 0.254. */
    expect(out).toContain("0.3650");
    expect(out).toContain("0.3850");
    expect(out).not.toContain("9.52");
  });

  /* ⭐⭐ REVERSED 2026-08-08 — closure gate C3, and the reversal IS the fix.
   *
   * This test used to be named "says nothing about length at all" and asserted exactly that. It
   * was describing a BUG and calling it behaviour: `detectDowelLengthStandard()` returns null on
   * any page without a `Specifications Met` row — two of the five dowel fixtures — so the panel
   * had a length it could not rule on and rendered NOTHING. No row, no sentence.
   * ⚠ Silence is indistinguishable from a broken extension, and because a passing test asserted
   * it, the gap stayed invisible to us for six sessions. **That is why "no silence" is a closure
   * gate: it is the one defect class that hides from both the user and the test suite.** */
  it("no standard cited: shows a VISIBLE withheld row naming the competing rules", () => {
    const out = open(dowel([["Length", "30 mm"]]));
    expect(out).toContain('data-dim-key="length"');
    expect(out).toContain("mtol-dim-withheld");
    // The buyer is told WHY, and the three candidate rules are named rather than one being picked.
    expect(out).toMatch(/DIN 6325/);
    expect(out).toMatch(/ISO 8734/);
    expect(out).toMatch(/ISO 2338/);
    // ...and no number is invented for it.
    expect(out).toContain("mtol-nospec");
    expect(out).not.toContain("29.74");   // js14 at l=30, the value a guess would have produced
  });

  it("standard cited but no length on the page: stays a one-dimension part", () => {
    const out = open(dowel([["Specifications Met", "DIN 6325-m6"]]));
    expect(out).toContain("Max Ø");              // back to the max/min pair
    expect(out).not.toContain('data-dim-key="length"');
  });

  /* ⚠ The two dimensions must be gated INDEPENDENTLY.
   * ISO 8734 defines both a type A (m6) and a type B (h8) pin, so a page citing bare "ISO 8734"
   * genuinely does not pin down the DIAMETER class — withholding the diameter is right. But its
   * LENGTH tolerance depends only on the length, never on the diameter class, so the length is
   * still derivable and must survive the diameter being withheld. */
  it("withholding the diameter must not swallow a derivable length", () => {
    const out = open(dowel([
      ["Diameter Tolerance", "0.002 mm to 0.008 mm"],   // McMaster prints its own -> diameter OUT
      ["Length", "30 mm"],
      ["Specifications Met", "ISO 8734"],                // no class suffix -> class is a guess
    ]));
    expect(out).toContain('data-dim-key="length"');
    expect(out).toContain("29.5");
    expect(out).toContain("30.5");
  });

  /* ⭐ THE REGRESSION THIS FILE NOW EXISTS FOR (2026-08-02).
   * ISO 8734 shipped with js14 applied to it — the WITHDRAWN DIN 6325 value — on an assumed
   * equivalence between the two standards that Ganter's datasheet explicitly denies. js14 is
   * TIGHTER than the real ISO band at every tabulated length, so the panel was showing a
   * tolerance the standard does not require and would reject conforming stock. */
  it("ISO 8734 uses the BAND, never js14 — the standards genuinely differ on length", () => {
    const out = open(dowel([["Length", "30 mm"], ["Specifications Met", "ISO 8734"]]));
    expect(out).toContain("ISO 8734");
    expect(out).not.toContain("js14");          // js14 is DIN 6325's value, not this one
    expect(out).not.toContain("29.74");         // what the js14 bug rendered
    expect(out).toContain("29.5");              // ±0.5 band (12–50 mm)
    expect(out).toContain("30.5");
  });

  it("ISO 8734 band steps at the tabulated boundaries", () => {
    // l = 10 is the last ±0.25 row; l = 12 is the first ±0.5 row.
    let out = open(dowel([["Length", "10 mm"], ["Specifications Met", "ISO 8734"]]));
    expect(out).toContain("9.75");
    expect(out).toContain("10.25");

    removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = "";
    out = open(dowel([["Length", "12 mm"], ["Specifications Met", "ISO 8734"]]));
    expect(out).toContain("11.5");
    expect(out).toContain("12.5");
  });

  it("ISO 8734 above the tabulated 100 mm range: withholds instead of extrapolating", () => {
    // The standard stops tabulating at 100 mm and only says lengths above it step by 20 mm —
    // it does NOT say the ±0.75 band continues, so assuming it would be fresh inference.
    const out = open(dowel([["Length", "150 mm"], ["Specifications Met", "ISO 8734"]]));
    expect(out).toContain("ISO 8734");
    /* ⚠ CHANGED 2026-08-08 (closure gate C3): a visible ROW rather than a floating sentence.
     * Intent unchanged, and now asserted on the thing that matters — no extrapolated number. */
    expect(out).toContain('data-dim-key="length"');
    expect(out).toContain("mtol-dim-withheld");
    expect(out).toContain("mtol-nospec");
    expect(out).not.toContain("149.25");   // the ±0.75 band, extrapolated past 100 mm
  });

  it("a page citing BOTH takes DIN 6325's tighter js14 (91595A951's case)", () => {
    // A pin claiming both standards must satisfy the intersection = the tighter of the two.
    // js14 @ 30 mm is ±0.26; the ISO band is ±0.5. The DIN number wins.
    const out = open(dowel([
      ["Length", "30 mm"], ["Specifications Met", "DIN 6325-m6, ISO 8734"],
    ]));
    expect(out).toContain("js14");
    expect(out).toContain("29.74");
    expect(out).toContain("30.26");
  });

  it("91595A951 (real capture) gains callout B on the sketch", () => {
    renderPage("/91595A951/", "Dowel Pin, 1 mm", DOWEL_91595A951);
    resetSpecCache();
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).toContain('class="mtol-sk-mark" data-dim-key="length"');
    expect(out).toContain(">B<");
  });
});
