// @vitest-environment jsdom
/*
 * 🔴 CLASSES E & F — `SCREENSHOT_AUDIT_v0.9.30.md`, from Niv's 13-shot pass on 2026-09-05.
 *
 *   E. The ECHO HEADLINE must not deny a standard the page cites. On `5429N112`
 *      (`Specs. Met: ISO 8744`) the panel's why-line named ISO 8744 correctly while the sentence
 *      ABOVE it said *"cites no standard for the rest"* — a false statement about the page, in the
 *      position the eye reads first. Same shape as the `Mil. Spec.` bug.
 *   F. A `no spec` BADGE MUST HAVE A VISIBLE SENTENCE BESIDE IT. On `97355A571` / `98432A286` the
 *      length row read `40.00 · — · no spec` and the reason lived only in the row's `title`, i.e.
 *      on hover. Niv read the panel as *"missing length tolerance"* — which is exactly what a badge
 *      with no words says.
 *
 * ⚠⚠ THE ASSERTIONS HERE READ `textContent` ONLY, NEVER A `title`. That is the whole point of the
 * file: `citedLengthStandard.dom.test.ts` uses a `withTitles()` helper that concatenates the
 * attributes, and every Class-B/D assertion passed all along *through the tooltip* while the screen
 * showed nothing. **A helper that reads what the user cannot see cannot test what the user sees.**
 * Do not add titles to the readers below.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";
import { calloutLetters } from "../src/ui/sketch";
import { renderDimensions } from "../src/ui/dimensions";
import type { DimensionSpec } from "../src/types";
import {
  DOWEL_GROOVED_5429N113, DOWEL_GROOVED_98400A722,
  DOWEL_PULLOUT_97355A571, DOWEL_PULLOUT_98432A286,
  DOWEL_KNURLED_FULL_98388A219,
} from "./fixtures/specTable";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = ""; });

/** VISIBLE text of the panel — `textContent`, and deliberately nothing else. See the header. */
function visible(rows: SpecRow[], title = "Dowel Pin", path = "/x/"): string {
  renderPage(path, title, rows);
  resetSpecCache();
  buildPanel();
  const out = document.getElementById("mtol-out")!;
  return (out.textContent ?? "").replace(/\s+/g, " ").trim();
}

/** The row `title`s alone — used only to prove the tooltip SURVIVES, never to satisfy a why. */
function titlesOnly(): string {
  const out = document.getElementById("mtol-out")!;
  return [...out.querySelectorAll("[title]")].map((el) => el.getAttribute("title") || "").join(" ");
}

/* Swap one row's value on a REAL capture rather than inventing a page.
 * ⛔ The one thing this file must not do is write a product page from a listing row: that is the
 * v0.9.28 trap (`98108A210`'s fixture invented a `Diameter` McMaster doesn't print, so every SERVE
 * test passed while every real page failed). `5429N112` and `5429N113` are siblings in one table —
 * same columns, same grouped `Nominal >` / `Maximum >` shape — differing in `Specs. Met`, groove
 * type and length. Overriding the ONE cited-standard cell of a faithful capture proves the sentence
 * tracks the string the page actually carries, and claims nothing else about A112's page. */
function withStandard(rows: SpecRow[], std: string): SpecRow[] {
  return rows.map((r) => (r[0] === "Specifications Met" ? [r[0], std, ...r.slice(2)] as SpecRow : r));
}

describe("E — the echo headline names the standard instead of denying it", () => {
  it("names ISO 8740 on the grooved capture", () => {
    const t = visible(DOWEL_GROOVED_5429N113, "Fully Grooved Dowel Pin");
    expect(t).toMatch(/This page cites ISO 8740/);
  });

  /* ⚠ RE-POINTED 2026-09-16, and the reason matters more than the change. This originally used
   * ISO 8744 — the standard Niv flagged on `5429N112`. ISO 8744's length is now SOURCED and SERVED,
   * so such a page is no longer an echo page at all and has no echo headline to assert. The test's
   * PURPOSE was never ISO 8744 specifically: it is that the sentence tracks whatever string the
   * page carries instead of hardcoding ISO 8740. ISO 8745 is another grooved standard we do NOT
   * hold, so it exercises the same path and keeps the purpose intact. */
  it("tracks the cited string — a grooved standard other than the capture's own", () => {
    const t = visible(withStandard(DOWEL_GROOVED_5429N113, "ISO 8745"), "Fully Grooved Dowel Pin");
    expect(t).toMatch(/This page cites ISO 8745/);
  });

  /* ⭐ THE ASSERTION THE OLD SUITE WAS MISSING, and its absence is why the defect shipped: 1062
   * tests were green with this sentence on screen. Nothing anywhere denied the denial. */
  it("never claims no standard is cited on a page that cites one", () => {
    for (const rows of [DOWEL_GROOVED_5429N113, DOWEL_GROOVED_98400A722]) {
      const t = visible(rows, "Grooved Dowel Pin");
      expect(t, "denied a standard the page names").not.toMatch(/cites no standard for the rest/i);
      expect(t, "denied a standard the page names").not.toMatch(/cites no governing standard/i);
      removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = "";
    }
  });

  /* ⛔ THE OTHER HALF OF THE FIX — the new branch must not swallow the v0.9.29 one. A page that
   * genuinely cites nothing keeps the sentence Niv approved for it. */
  it("still says 'cites no governing standard' where the page really cites none", () => {
    const t = visible(DOWEL_KNURLED_FULL_98388A219, "Fully Knurled Dowel Pins");
    expect(t).toMatch(/cites no governing standard/i);
    expect(t).not.toMatch(/This page cites <?b?>?ISO/);
  });
});

describe("F — the DIN 7979D length is SERVED, not withheld (2026-09-06)", () => {
  /* 🔴 Niv, on the v0.9.31 shots: *"not happy about the results, in most of the SKU's we dont show
   * the length, even though we have a reference to a standard."* §F made the refusal LEGIBLE; it
   * did not remove it. v0.9.32 removed it by shipping js15 on three vendor datasheets.
   *
   * 🔴🔴 AND v0.9.36 CORRECTED THE VALUE: ISO 8735's own Table 1 gives a BAND, not js15. The band
   * is what ships now. See `pinLength.ts`.
   * ⚠⚠ THESE TWO TESTS COULD NOT HAVE CAUGHT THAT, AND THAT IS THE POINT WORTH KEEPING. Both pins
   * are 40 mm, which lands in the ONE window where the two rules give the same answer — js15 at
   * 40 mm is ±0.50 (IT15 = 1000 µm over the 30–50 step) and the ISO 8735 band is ±0.50 too. So
   * `39.50–40.50` was green before the correction and is green after it. A test that passes under
   * both the right rule and the wrong one is not testing the rule. ⭐ It is also exactly why the
   * live screenshot of `97355A571` looked correct while 22 of 27 lengths were wrong.
   * ⇒ The divergence is pinned separately, below, at lengths where the two rules disagree. */
  for (const [sku, rows] of [
    ["97355A571", DOWEL_PULLOUT_97355A571],
    ["98432A286", DOWEL_PULLOUT_98432A286],
  ] as const) {
    it(sku + " — quotes the band instead of a badge", () => {
      const t = visible(rows, "Pull-Out Dowel Pin");
      expect(t, "still refusing the length").not.toMatch(/no spec/);
      expect(t, "the band is not on screen").toMatch(/39\.50–40\.50/);
      expect(t, "the length is not credited").toMatch(/DIN 7979D \(length js15\)/);
    });
  }

  /* ⭐⭐⭐ THE TEST THE 40 mm PAIR COULD NOT BE — AND IT HAS NOW CAUGHT A REAL REGRESSION, MINE.
   *
   * Written for v0.9.36 asserting ISO 8735's BAND at lengths where js15 differs. v0.9.37 inverted
   * every expectation, because Niv produced DIN 7979 itself and its Table 1 row header reads
   * `l  js15`. DIN 7979 and ISO 8735 genuinely differ on length, and McMaster's pages cite the DIN.
   * ⇒ The VALUES below are now js15, computed off the ISO 286 engine, and each case still fails
   * under the ISO 8735 band — so this pins the divergence in both directions and would catch the
   * same mistake being made again from either side.
   * ⚠ Keep this block even if it ever looks redundant: the 40 mm pair above agrees under BOTH rules,
   * so without these four cases nothing in the suite can tell the two standards apart. */
  for (const [lengthMm, expected, bandWas] of [
    [16, "15.65–16.35", "ISO 8735 would say ±0.50"],
    [20, "19.58–20.42", "ISO 8735 would say ±0.50"],
    [60, "59.40–60.60", "ISO 8735 would say ±0.75"],
    [200, "199.07–200.93", "ISO 8735 would say ±0.75 — the other direction"],
  ] as const) {
    it(`DIN 7979D at l=${lengthMm} mm follows DIN 7979's js15, not ISO 8735's band (${bandWas})`, () => {
      const rows = DOWEL_PULLOUT_97355A571.map(
        (r): SpecRow => (r[0] === "Length" ? [r[0], `${lengthMm} mm`] : r));
      const t = visible(rows, "Pull-Out Dowel Pin");
      expect(t).toMatch(new RegExp(expected.replace(/[.]/g, "\.")));
    });
  }

  /* ⛔ The credit names ONE document — the one the page cites — and the rule it actually states.
   * For four versions it read "DIN 7979D / ISO 8735 (length js15)", which hid behind a slash the
   * fact that those two standards disagree. */
  it("credits DIN 7979 alone, not a slash-list with ISO 8735", () => {
    const t = visible(DOWEL_PULLOUT_97355A571, "Pull-Out Dowel Pin");
    expect(t).toMatch(/DIN 7979D \(length js15\)/);
    /* ⚠ SCOPED TO THE CREDIT LINE, not the whole panel — narrowed 2026-09-16 when the bore block
     * landed. The panel now names ISO 8735 legitimately, in the tapped-hole note, precisely to say
     * that it DISAGREES with the DIN and is not what we quoted. Asserting the string is absent from
     * the entire panel would forbid that sentence, which is one of the more useful ones here.
     * What must never come back is the SLASH-LIST in the length attribution, which for four
     * versions credited two standards that disagree as if they were one. */
    const credit = t.slice(t.indexOf("Length:"), t.indexOf("Length:") + 60);
    expect(credit).toMatch(/DIN 7979D/);
    expect(credit).not.toMatch(/ISO 8735/);
  });

  /* ⭐ THE DIAMETER IS THE ORACLE FOR THE WHOLE PAIRING, and it is why this ships on vendor sources.
   * Both new sources give `d1 m6` in the same breath as `l1 js15`. McMaster independently prints
   * 0.007–0.018 mm at Ø16 and 0.006–0.015 mm at Ø8 — and our engine computes exactly those from m6.
   * The half of each source we CAN check against data we did not write is right on every page. */
  it("the m6 half of the same sources still matches McMaster's own printed band", () => {
    expect(visible(DOWEL_PULLOUT_97355A571, "Pull-Out Dowel Pin")).toMatch(/16\.007–16\.018/);
    removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = "";
    expect(visible(DOWEL_PULLOUT_98432A286, "Pull-Out Dowel Pin")).toMatch(/8\.006–8\.015/);
  });
});

describe("F(contract) — a withheld row's reason is on the SCREEN, not only in a tooltip", () => {
  /* The §F fix outlives the SKUs that prompted it: DIN 7 and ASME B18.8.2 (inch) are still
   * single-sourced and still withheld, and a grooved pin's length is not a table we hold at all.
   * ⚠ Asserted against the RENDERER directly rather than through an invented product page — the
   * contract is "a withheld row shows its reason", and that is renderer-level. `97355A571` used to
   * be the end-to-end case and no longer withholds anything, which is exactly why this moved. */
  const sourced: DimensionSpec = {
    key: "diameter", callout: "A", label: "Diameter", unit: "mm", dp: 3,
    nominal: 16, max: 16.018, min: 16.007, upperUm: 18, lowerUm: 7, source: "ISO 286-1",
  };
  const withheld: DimensionSpec = {
    key: "length", callout: "B", label: "Length", symbol: "l", unit: "mm", dp: 2,
    nominal: 40, max: 40, min: 40, upperUm: 0, lowerUm: 0, source: "",
    withheld: "I hold that table from only one source.",
  };
  const textOf = (html: string): string => {
    const d = document.createElement("div");
    d.innerHTML = html;
    return (d.textContent ?? "").replace(/\s+/g, " ").trim();
  };

  it("prints the reason under the table, not only in the row title", () => {
    const html = renderDimensions([sourced, withheld]);
    expect(html).toContain("no spec");
    expect(textOf(html), "the reason is hover-only again").toMatch(/only one source/);
  });

  it("prints it for a lone withheld dimension too", () => {
    expect(textOf(renderDimensions([withheld]))).toMatch(/only one source/);
  });

  /* ⛔ THE v0.9.16 TRIM STANDS WHERE IT WAS RIGHT — a fully sourced panel gains no new prose. */
  it("adds nothing when every row is sourced", () => {
    const html = renderDimensions([sourced, { ...sourced, key: "x", callout: "B" }]);
    expect(html).not.toContain("mtol-why");
  });
});

describe("G — a pull-out pin is drawn as a pull-out pin", () => {
  /* 🔴 Niv, 2026-09-05: *"sketch do not fit the product."* Both pull-out pages drew the plain
   * `dowel-pin` cylinder while the panel below them described the tapped hole in prose.
   * ⚠ Asserted through the SVG's accessible name, which is the archetype's own name — so this
   * cannot pass by finding a stray path that happens to look like a hole. */
  for (const [sku, rows] of [
    ["97355A571", DOWEL_PULLOUT_97355A571],
    ["98432A286", DOWEL_PULLOUT_98432A286],
  ] as const) {
    it(sku + " — draws the tapped archetype, not the plain cylinder", () => {
      visible(rows, "Pull-Out Dowel Pin");
      const html = document.getElementById("mtol-out")!.innerHTML;
      expect(html, "still the plain dowel drawing").toContain("Schematic pull out pin");
      expect(html, "drew the plain cylinder too").not.toContain("Schematic dowel pin");
    });
  }

  /* ⛔ THE OTHER DIRECTION, and it is the one that matters: `detectIsPullOutDowel()` reaches every
   * dowel page now, so a plain pin gaining a tapped hole in the drawing would be a silent
   * regression across every closed leaf. */
  it("leaves a plain dowel pin on the plain archetype", () => {
    const plain: SpecRow[] = [
      ["Tolerance Rating", "Standard"],
      ["Fastener Head Type", "Plain"],
      ["Material", "Alloy Steel"],
      ["Diameter", "6 mm"],
      ["Length", "30 mm"],
      ["Specifications Met", "ISO 8734-m6"],
      ["Pin Type", "Dowel"],
      ["Shaft Type", "Plain"],
      ["System of Measurement", "Metric"],
    ];
    visible(plain, "Dowel Pin");
    const html = document.getElementById("mtol-out")!.innerHTML;
    expect(html).toContain("Schematic dowel pin");
    expect(html).not.toContain("Schematic pull out pin");
  });

  /* The letters must not move: A is the diameter and B the length on both archetypes, so a reader
   * moving between a plain and a pull-out page reads the same drawing vocabulary. */
  it("keeps A = diameter and B = length", () => {
    expect(calloutLetters("pull-out-pin", ["diameter", "length"]))
      .toEqual(calloutLetters("dowel-pin", ["diameter", "length"]));
  });
});
