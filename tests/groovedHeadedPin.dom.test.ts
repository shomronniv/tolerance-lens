// @vitest-environment jsdom
/*
 * 🔴 CLASS C — a grooved, ROUNDED-HEAD pin must not be drawn as a plain cylinder, and must never
 * quote a mis-parsed shaft diameter. `SCREENSHOT_AUDIT_v0.9.24.md` §C, from Niv's annotated
 * screenshot of 98108A210 (v0.9.24): "wrong diagram of the part, this is a pin with rounded Head —
 * where is the head dimensions and tolerances?"
 *
 * Before v0.9.26 the panel took the `assumed && shown` printed-dimension path: it drew the
 * plain-cylinder archetype, dropped the head, and showed Ø0.23622" (= 6 mm) — a value on NEITHER the
 * printed nominal (0.144") nor the maximum (0.153"). The fix routes a headed pin out of that path:
 *   - it draws NO plain cylinder and quotes NO single shaft diameter;
 *   - it NAMES the head's own printed dimensions instead of dropping them;
 *   - the cited length standard (ASME B18.8.2) is still named/withheld as before;
 *   - and a grooved-but-PLAIN-head pin (98400A722), whose diameter deferral is correct, is UNTOUCHED.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache, detectHeadedPin } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";
import { DOWEL_GROOVED_HEADED_98108A210, DOWEL_GROOVED_HEADED_98108A130, DOWEL_GROOVED_98400A722, DOWEL_98381A374 } from "./fixtures/specTable";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = ""; });

function open(rows: SpecRow[], title = "Dowel Pin", path = "/x/"): string {
  renderPage(path, title, rows);
  resetSpecCache();
  buildPanel();
  return document.getElementById("mtol-out")!.innerHTML;
}
const text = (html: string): string => {
  const d = document.createElement("div");
  d.innerHTML = html;
  return (d.textContent ?? "").replace(/\s+/g, " ").trim();
};

describe("detectHeadedPin reads McMaster's Fastener Head Type", () => {
  it("98108A210 (Rounded head) → returns the head and its printed dimensions", () => {
    renderPage("/x/", "Grooved Rounded-Head Dowel Pin", DOWEL_GROOVED_HEADED_98108A210);
    resetSpecCache();
    const h = detectHeadedPin();
    expect(h, "a rounded-head pin was not recognised as headed").not.toBeNull();
    expect(h!.dia, "the head diameter from the Head group was dropped").toBe('0.298"');
    expect(h!.height, "the head height from the Head group was dropped").toBe('0.113"');
  });

  it("98400A722 (Plain fastener head) → null: a grooved-but-plain pin is not a headed pin", () => {
    renderPage("/x/", "Grooved Dowel Pin", DOWEL_GROOVED_98400A722);
    resetSpecCache();
    expect(detectHeadedPin(), "the plain-head grooved pin was misread as headed").toBeNull();
  });

  it("98381A374 (plain dowel) → null", () => {
    renderPage("/x/", "Dowel Pin", DOWEL_98381A374);
    resetSpecCache();
    expect(detectHeadedPin()).toBeNull();
  });
});

describe("Class C SERVE: a grooved round-head stud gets its ASME head tolerances", () => {
  const title = "Round-Head Grooved Drive Stud";

  it("98108A210: shows the head DIAMETER limits ASME B18.8.2 gives (0.287\"–0.309\")", () => {
    const t = text(open(DOWEL_GROOVED_HEADED_98108A210, title));
    expect(t, "the head-diameter min limit is missing").toContain("0.2870");
    expect(t, "the head-diameter max limit is missing").toContain("0.3090");
  });

  it("98108A210: shows the head HEIGHT limits ASME B18.8.2 gives (0.107\"–0.119\")", () => {
    const t = text(open(DOWEL_GROOVED_HEADED_98108A210, title));
    expect(t, "the head-height min limit is missing").toContain("0.1070");
    expect(t, "the head-height max limit is missing").toContain("0.1190");
  });

  it("98108A210: identifies it as an ASME B18.8.2 round-head grooved drive stud, Stud No. 8", () => {
    const t = text(open(DOWEL_GROOVED_HEADED_98108A210, title));
    expect(t).toMatch(/ASME\s?B18\.8\.2/);
    expect(t).toMatch(/Stud No\.\s?8/);
  });

  it("98108A210: draws the grooved-head-pin sketch, not the plain dowel-pin archetype", () => {
    const html = open(DOWEL_GROOVED_HEADED_98108A210, title);
    expect(html, "the new archetype was not drawn").toContain("Schematic grooved head pin");
    expect(html, "the plain dowel-pin archetype is still being drawn")
      .not.toContain("Schematic dowel pin");
  });

  it("98108A210: NEVER shows the mis-parsed Ø0.236\" / 6 mm nominal", () => {
    const t = text(open(DOWEL_GROOVED_HEADED_98108A210, title));
    expect(t, "the mis-parsed nominal is back").not.toMatch(/0\.236|0\.23622|6\s*mm/i);
  });

  /* 🔴🔴 THIS TEST USED TO ASSERT THE OPPOSITE, AND THE OLD NAME IS KEPT BELOW AS THE RECORD.
   * It read *"withholds length honestly — never borrows the dowel ±0.010″ for a grooved stud"* and
   * required the panel to print `no length tolerance`. The premise was false: ASME B18.8.2 §8.5.2
   * states ±0.01 in. for grooved pins AND grooved drive studs, in the document this repo has held
   * since session 16. The panel was asserting something untrue about a standard, and a green test
   * was holding it in place — the most expensive shape a test can have.
   *
   * ⚠⚠ AND NOTE WHY THE OLD ASSERTION LOOKED SO REASONABLE: §8.5.2's figure is NUMERICALLY IDENTICAL
   * to the §4–6 dowel figure, so `0.7400 / 0.7600` is both "the dowel band borrowed" and "the grooved
   * band served." The digits cannot tell the two apart. ⇒ **The only evidence that distinguishes a
   * sourced number from a borrowed one is the CREDIT**, which is why `asmeB1882GroovedLength()` is a
   * separate function with its own standard string rather than a reuse of `asmeB1882Length()`, and
   * why this test checks the citation and not just the numbers. */
  it("98108A210: SERVES the length from §8.5.2 — the right band, credited to the grooved clause", () => {
    const t = text(open(DOWEL_GROOVED_HEADED_98108A210, title));
    // 3/4" ±0.01 per §8.5.2.
    expect(t, "the §8.5.2 length band is not shown").toContain("0.7400");
    expect(t, "the §8.5.2 length band is not shown").toContain("0.7600");
    /* ⚠ This checks the PROSE credit only, and deliberately says so. `groovedStudSection()` does
     * not call `sourceLine()`, so a row's `source` string never reaches the DOM here — meaning no
     * assertion in this file can tell a §8.5.2 band from a borrowed §4–6 one. The identity guard
     * lives in `pinLength.test.ts` ("credits §8.5.2, never the plain-dowel clause"), which fails
     * under exactly that mutation. Division of labour: engine tests guard WHERE a number came
     * from, DOM tests guard WHAT the user is told. */
    expect(t, "the panel does not tell the reader which clause this band comes from")
      .toMatch(/8\.5\.2/);
    // The retired false claim must not come back in any wording.
    expect(t, "the false 'no length tolerance for grooved products' claim is back")
      .not.toMatch(/no length tolerance/i);
  });

  /* The measurement convention is part of the number: §8.5.1(b) measures a drive stud's length from
   * the end of the shank to the head's BEARING SURFACE, not over the dome. Same class of trap as
   * ISO 2338-vs-DIN 7 on crowns, which this project already states in the panel copy. */
  it("98108A210: states the shank-to-bearing-surface measurement convention with the length", () => {
    const t = text(open(DOWEL_GROOVED_HEADED_98108A210, title));
    expect(t, "did not tell the reader where the length is measured from/to")
      .toMatch(/bearing surface/i);
  });

  /* 🔴 THE N1 RULE — ONE LETTER SYSTEM, NOT TWO. Niv, on the v0.9.33 screenshot (2026-09-15):
   * *"the letters are not suited for the dimensions… length should be L…, same for diameter D for
   * large d for small."* The archetype had shipped with positional `A/B/C/D` badges over rows that
   * are two diameters, a height and a length.
   *
   * ⚠⚠ THIS IS THE THIRD TIME THIS DEFECT HAS SHIPPED (socket-head v0.7.3, spring-pin 2026-08-05,
   * here) AND ALL THREE WERE CAUGHT BY A HUMAN LOOKING AT A LIVE PAGE — never by a test. The reason
   * is exact and worth keeping: every existing sketch test asserts the key↔callout INVARIANT (the
   * drawing and the table use the same letter for the same row), and a positional "A" satisfies
   * that perfectly. **Agreement is not correctness.** Which letter is RIGHT is a fact about the
   * standard, so it has to be asserted against the standard — that is what this test does, and it
   * is the test that was missing all three times. */
  it("uses the standard's SYMBOLS as callouts (D/k/d/L), not positional letters", () => {
    const html = open(DOWEL_GROOVED_HEADED_98108A130, title);
    // On the drawing: the badge text is the symbol.
    for (const sym of ["D", "k", "d", "L"]) {
      expect(html, `sketch badge for ${sym} is missing`).toContain(">" + sym + "</text>");
    }
    // In the table: the callout cell carries the same symbol, so drawing and table stay one system.
    for (const sym of ["D", "k", "d", "L"]) {
      expect(html, `table callout for ${sym} is missing`)
        .toContain('<td class="mtol-callout">' + sym + "</td>");
    }
    // ⛔ And the positional scheme must be gone: "B" and "C" were head height and shank diameter.
    for (const pos of ["B", "C"]) {
      expect(html, `positional callout ${pos} survived`)
        .not.toContain('<td class="mtol-callout">' + pos + "</td>");
    }
  });

  /* ⭐ The symbol IS the callout, so it must NOT also appear beside the label — showing one
   * dimension under two letters is the confusion the N1 rule was written to remove. */
  it("drops the symbol from the label once it is the callout", () => {
    const html = open(DOWEL_GROOVED_HEADED_98108A130, title);
    expect(html, "the label still carries a duplicate symbol span")
      .not.toContain('<span class="mtol-sym">');
  });

  it("98108A130: SERVES its own length too (1/2\" → 0.4900–0.5100)", () => {
    const t = text(open(DOWEL_GROOVED_HEADED_98108A130, title));
    expect(t, "the sibling SKU's length band is missing").toContain("0.4900");
    expect(t, "the sibling SKU's length band is missing").toContain("0.5100");
  });

  /* 🔴 REGRESSION — Niv's `98108A130` screenshot (2026-09-02). The shank Ø (0.086") is under the
   * `Nominal` group and there is NO top-level `Diameter`, so `detectNominalInch` returned null and the
   * SERVE silently fell through to the generic head-withhold ("Not a plain dowel"). It must now SERVE:
   * nominal 0.086" → ASME B18.8.2 Stud No. 2, head Ø 0.1460"–0.1620", head height 0.0590"–0.0700". */
  it("98108A130: a Nominal-grouped shank Ø still resolves and SERVES (Stud No. 2)", () => {
    const html = open(DOWEL_GROOVED_HEADED_98108A130, title);
    const t = text(html);
    expect(t, "fell through to the generic head-withhold instead of serving")
      .not.toMatch(/not a plain dowel/i);
    expect(t, "wrong ASME stud size resolved").toMatch(/Stud No\.\s?2\b/);
    expect(t, "head-diameter limits missing").toContain("0.1460");
    expect(t, "head-diameter limits missing").toContain("0.1620");
    expect(t, "head-height limits missing").toContain("0.0590");
    expect(t, "head-height limits missing").toContain("0.0700");
    expect(html, "the grooved-head-pin sketch was not drawn").toContain("Schematic grooved head pin");
  });
});

/* ⭐ THE NEGATIVE CONTROLS — the serve is surgical and value-agnostic in the safe direction. */
describe("Class C serve does not overreach", () => {
  it("98400A722 (grooved, PLAIN head): still takes the Class B grooved 'nothing to add' path", () => {
    const t = text(open(DOWEL_GROOVED_98400A722, "Grooved Dowel Pin"));
    expect(t, "a plain-head grooved pin was wrongly served as a stud").not.toMatch(/round-head grooved drive stud|not a plain/i);
    expect(t, "the grooved standard is no longer named").toMatch(/ISO 8745/);
    expect(t, "no longer identified as grooved").toMatch(/grooved/i);
  });

  it("a grooved ROUND-HEAD pin that does NOT cite ASME B18.8.2 gets the honest withhold, not fabricated stud numbers", () => {
    // e.g. a metric ISO 8746 round-head grooved pin — a table we do not hold.
    const rows: SpecRow[] = [
      ["Tolerance Rating", "Standard"],
      ["Fastener Head Type", "Rounded"],
      ["Material", "Steel"],
      ["Diameter", "3 mm"],
      ["Length", "10 mm"],
      ["Specifications Met", "ISO 8746"],
      ["Pin Type", "Dowel"],
      ["Shaft Type", "Grooved"],
      ["System of Measurement", "Metric"],
    ];
    const t = text(open(rows, "Grooved Round-Head Pin"));
    expect(t, "fabricated an ASME stud number for a metric pin whose table we don't hold")
      .not.toMatch(/Stud No\.|ASME\s?B18\.8\.2/);
    expect(t, "did not withhold honestly on the unheld metric round-head pin").toMatch(/not a plain|rounded-head/i);
  });
});
