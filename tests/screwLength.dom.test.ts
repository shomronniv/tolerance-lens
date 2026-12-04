// @vitest-environment jsdom
/* Screw length tolerance in the panel (ASME B18.3 inch).
 *
 * The engine is covered in screwLength.test.ts. What is pinned HERE is the wiring, which is where
 * every length bug this project has had actually lived:
 *   1. the inch path shows a length and the METRIC path withholds one (ISO 4759-1, single-sourced);
 *   2. ⭐ the sign convention survives rendering — unilateral negative, never a ±;
 *   3. ⭐ withholding the head dims must not swallow the length (the session-5 coupling bug,
 *      MEMORY §0a: "the diameter gate swallowed the length"). #12 is the reachable case.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache, detectLengthInch } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage } from "./fixtures/specTable";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = ""; });

type Rows = Parameters<typeof renderPage>[2];
function open(rows: Rows, title = "Socket Head Cap Screw", path = "/x/"): string {
  renderPage(path, title, rows);
  resetSpecCache();
  buildPanel();
  return document.getElementById("mtol-out")!.innerHTML;
}

/** The inch verification SKU from MEMORY's Gate G-S3/4 checklist: #10, 1/2" long, ASME B18.3. */
const INCH_10_HALF: Rows = [
  ["System of Measurement", "Inch"],
  ["Thread Size", "#10-32"],
  ["Length", '1/2"'],
  ["Specifications Met", "ASME B18.3"],
];

describe("detectLengthInch", () => {
  it("reads a simple fraction", () => {
    renderPage("/a/", "Screw", [["Length", '1/2"']]);
    resetSpecCache();
    expect(detectLengthInch()).toBeCloseTo(0.5, 9);
  });

  /* ⚠ The 8x error class. A bare-fraction regex reads "1 1/2" as 1/2 — this is the same trap
   * detectLengthMm() documents, and McMaster prints BOTH separators. */
  it("reads a mixed fraction with a space, not just the fraction part", () => {
    renderPage("/b/", "Screw", [["Length", '1 1/2"']]);
    resetSpecCache();
    expect(detectLengthInch()).toBeCloseTo(1.5, 9);
  });

  it("reads a mixed fraction with a HYPHEN", () => {
    renderPage("/c/", "Screw", [["Length", '1-1/2"']]);
    resetSpecCache();
    expect(detectLengthInch()).toBeCloseTo(1.5, 9);
  });

  it("reads a decimal", () => {
    renderPage("/d/", "Screw", [["Length", '2.25"']]);
    resetSpecCache();
    expect(detectLengthInch()).toBeCloseTo(2.25, 9);
  });

  /* ⭐ The exactness that motivated this function existing at all: 2 1/2" must compare equal to
   * the 2.5" band edge. Round-tripping through millimetres is what could put it on the wrong
   * side, so assert the exact value rather than a tolerance. */
  it("returns EXACTLY 2.5 for a 2 1/2 inch screw, so the band edge compares cleanly", () => {
    renderPage("/e/", "Screw", [["Length", '2-1/2"']]);
    resetSpecCache();
    expect(detectLengthInch()).toBe(2.5);
  });

  it("refuses a millimetre length — this feeds the inch table only", () => {
    renderPage("/f/", "Screw", [["Length", "30 mm"]]);
    resetSpecCache();
    expect(detectLengthInch()).toBeNull();
  });

  it("returns null when the page prints no length", () => {
    renderPage("/g/", "Screw", [["Thread Size", "#10-32"]]);
    resetSpecCache();
    expect(detectLengthInch()).toBeNull();
  });
});

describe("inch socket head cap screw — length renders", () => {
  it("shows the length row with its ASME B18.3 limits", () => {
    const html = open(INCH_10_HALF);
    expect(html).toContain('data-dim-key="length"');
    // #10 (0.19") x 1/2" long -> band 1, up to 1 inch -> 0 to -0.03 => 0.4700-0.5000
    expect(html).toContain("0.4700");
    expect(html).toContain("0.5000");
  });

  /* ⭐ Callouts are the STANDARD's symbols, not positional letters (Niv's call, 2026-08-04) — so
   * the inch side reads A/H/J/D/L, ASME B18.3's own vocabulary, and the metric side reads
   * dk/k/s/ds/l. One letter system per page, and it is the one the standard uses. */
  it("gets callout L — ASME B18.3's own symbol, not a positional letter", () => {
    const html = open(INCH_10_HALF);
    const row = html.match(/<tr data-dim-key="length"[\s\S]*?<\/tr>/)![0];
    expect(row).toContain(">L<");
  });

  it("the head row's callout is ASME's A, and the symbol is not ALSO printed beside the label", () => {
    const html = open(INCH_10_HALF);
    const row = html.match(/<tr data-dim-key="head-dia"[\s\S]*?<\/tr>/)![0];
    expect(row).toContain('<td class="mtol-callout">A</td>');
    /* The old double-lettering: callout "A" AND a separate symbol span "A" beside the label.
     * ⚠ UPDATED 2026-08-15 (v0.9.22): the symbol span moved from `class="sub"` to
     * `class="mtol-sym"` so it could be italicised without tipping the panel's prose over.
     * ⛔ Pinned against BOTH class names on purpose. A negative assertion that names the old class
     * would keep passing after the rename — **for the wrong reason** — and this project's own rule
     * is that a test which passes because it no longer matches anything is worse than no test. */
    expect(row).not.toMatch(/<span class="sub">A<\/span>/);
    expect(row).not.toMatch(/<span class="mtol-sym">A<\/span>/);

    /* ⚠⚠ AND BOTH OF THOSE ARE VACUOUS ON THIS PANEL — established 2026-08-15 by adding a positive
     * control and watching it fail. **This screw's table emits no symbol span at all**, for any
     * dimension: the inch socket-cap path uses ASME B18.3's letters as CALLOUTS (A/H/J/D/L) and
     * never as symbols, which is the "one letter system per page" rule three comments above,
     * working exactly as intended.
     * ⇒ So these two lines do not prove the double-lettering is suppressed here; they prove only
     * that it is absent, and it would be absent even if the suppression were deleted.
     * ⭐ Kept anyway, and labelled: the rule they guard is real, and a reader who does not know they
     * are vacuous is the person who would later "confirm" the fix with them.
     * ⇒ **The mechanism itself is pinned where it actually runs** — `dimensions.test.ts`, on a spec
     * that carries a symbol. */
    expect(html).not.toMatch(/<span class="mtol-sym">/);
  });

  it("draws the length on the sketch too, not only in the table", () => {
    const html = open(INCH_10_HALF);
    const svg = html.match(/<svg[\s\S]*?<\/svg>/)![0];
    expect(svg).toContain('data-dim-key="length"');
  });

  /* Session 39 (Niv: "the tolerance is on the table, why do we need to explain it also below in
   * words?"): the unilateral sign is in the Tol cell and the measurement convention in the sketch's
   * L mark (screwLengthMark: "Length under head"), so neither is repeated in prose. */
  it("states the convention on the sketch, and no prose repeats the row", () => {
    const html = open(INCH_10_HALF);
    expect(html).toContain('aria-label="Length under head');
    expect(html).not.toMatch(/Length tolerance is/);
  });
});

describe("⭐ the sign convention survives rendering", () => {
  /* If this fails, the panel is telling a buyer a screw may run LONG. It may not. This is the
   * single most consequential property of the whole module. */
  it("renders a negative-only deviation: +0 upper, negative lower", () => {
    const html = open(INCH_10_HALF);
    const row = html.match(/<tr data-dim-key="length"[\s\S]*?<\/tr>/)![0];
    /* ⚠⚠ UPDATED v0.9.8 — this is an INCH screw, and the Tol column now states inches (Niv's unit
     * rule). The PROPERTY under test is unchanged and is what matters: the upper deviation is ZERO
     * and the lower is NEGATIVE. 0.03" = 762 µm was the old millimetre-derived rendering.
     * ⭐ The zero still renders BARE, never `+0.0000` — a `+` in front of it reads as "may run
     * long", which is precisely the claim this test exists to prevent. */
    expect(row).toContain("0.0000 / -0.0300");
    expect(row).not.toMatch(/\+0\.0300/);
    expect(row).not.toMatch(/\+0\.0000/);
  });

  it("the upper limit equals the nominal exactly", () => {
    const html = open(INCH_10_HALF);
    const row = html.match(/<tr data-dim-key="length"[\s\S]*?<\/tr>/)![0];
    // nominal cell and the top of the limits range are both 0.5000
    expect(row.match(/0\.5000/g)!.length).toBeGreaterThanOrEqual(2);
  });
});

/* ⚠⚠ BEHAVIOUR CHANGED 2026-08-05 (v0.7.8) — flagged, in the same spirit as the session-5 and
 * session-6 inverted assertions. This block used to assert that the metric length was NAMED AND
 * WITHHELD, which was correct while the rule was single-sourced to Unbrako. It is now sourced and
 * SHIPS, gated on the standard the part is sold to (SOURCING_ISO4759.md §4):
 *   ISO 4762 / DIN 912 → ISO 4759-1 grade A → js15, computed by the ISO 286 engine
 *   ASME B18.3.1M      → the double-sourced diameter x length table
 *   neither named      → still withheld, and that is what preserves the original intent
 * ⭐ The old block's real intent — "never invent a metric limit" — is UNCHANGED and is now
 * asserted more sharply: the withhold is tested on the ungated page, where inventing a number
 * would actually be the bug. Two assertions here previously described the old behaviour. */
describe("metric socket head cap screw — length is GATED ON THE STANDARD", () => {
  const base = (specsMet: string | null): Rows => {
    const rows: Rows = [
      ["System of Measurement", "Metric"],
      ["Thread Size", "M5 x 0.8 mm"],
      ["Length", "30 mm"],
    ];
    return specsMet ? [...rows, ["Specifications Met", specsMet]] : rows;
  };

  /* js15 at l=30 is ±0.42 (IT15 = 840 µm on the 18–30 step). Taken from SOURCING_ISO4759.md §3,
   * which derived it from this project's own shipped IT_TABLE — so this is an oracle on the
   * wiring, not a restatement of the engine. */
  it("ISO 4762 page: ships js15, computed by the ISO 286 engine", () => {
    const html = open(base("ISO 4762"));
    expect(html).toContain("Head diameter");
    const row = html.match(/<tr data-dim-key="length"[\s\S]*?<\/tr>/)![0];
    expect(row).not.toContain("mtol-dim-withheld");
    expect(row).toContain("29.58");          // 30 − 0.42
    expect(row).toContain("30.42");          // 30 + 0.42
  });

  it("DIN 912 alone also resolves to the ISO rule", () => {
    const html = open(base("DIN 912"));
    expect(html).toContain("29.58");
  });

  /* ASME B18.3.1M, M5 x 30 → diameter band M1.6–M10, length band "over 16 to 50" → ±0.4.
   * ⚠ DIFFERENT from the ISO answer for the same screw (±0.42 vs ±0.4) — which is the entire
   * reason the gate exists. If these two ever produce the same number, the gate is not working. */
  it("ASME B18.3.1M page: ships the ASME number, NOT the ISO one", () => {
    const html = open(base("ASME B18.3.1M"));
    const row = html.match(/<tr data-dim-key="length"[\s\S]*?<\/tr>/)![0];
    expect(row).not.toContain("mtol-dim-withheld");
    expect(row).toContain("29.60");          // 30 − 0.4
    expect(row).toContain("30.40");          // 30 + 0.4
    expect(row).not.toContain("29.58");      // the ISO answer must NOT appear
  });

  /* ⭐ THE ORIGINAL INTENT, PRESERVED AND SHARPENED: with no standard named, inventing a number
   * would be the bug. Guiding Principle 1 applied to the CHOICE OF STANDARD, not just the digits. */
  it("neither standard named: withheld row, and NO invented limit", () => {
    const html = open(base(null));
    const row = html.match(/<tr data-dim-key="length"[\s\S]*?<\/tr>/)![0];
    expect(row).toContain("mtol-dim-withheld");
    expect(row).toContain("30.00");                   // the nominal IS known
    expect(row).not.toMatch(/\d+\.\d+–\d+\.\d+/);     // no range of any kind
    expect(html).toMatch(/doesn’t say whether|doesn't say whether/);   // the withheld row's reason, printed once
  });

  it("names BOTH candidate standards when it withholds, rather than going silent", () => {
    const html = open(base(null));
    expect(html).toContain("4762");
    expect(html).toContain("B18.3.1M");
  });

  it("shows no length row at all when the page prints no length", () => {
    const html = open([
      ["System of Measurement", "Metric"],
      ["Thread Size", "M5 x 0.8 mm"],
      ["Specifications Met", "ISO 4762"],
    ]);
    expect(html).not.toContain('data-dim-key="length"');
  });
});

describe("⭐ withholding the head dims must not swallow the length", () => {
  /* #12's head row is single-sourced (Boltport only) and withheld. Its LENGTH tolerance is not —
   * that table is double-sourced and keyed only on nominal diameter and length, both known. This
   * is the session-5 coupling bug caught in advance on a different pair of dimensions. */
  const TWELVE: Rows = [
    ["System of Measurement", "Inch"],
    ["Thread Size", "#12-24"],
    ["Length", '3/4"'],
    ["Specifications Met", "ASME B18.3"],
  ];

  it("still withholds the single-sourced head numbers", () => {
    const html = open(TWELVE);
    expect(html).toMatch(/only one of my two sources/i);
    expect(html).not.toContain("Head diameter");
  });

  it("but STILL shows the length, which rests on a different, double-sourced table", () => {
    const html = open(TWELVE);
    expect(html).toContain('data-dim-key="length"');
    // #12 = 0.216" -> band 1; 3/4" -> up to 1 inch -> 0 to -0.03 => 0.7200-0.7500
    expect(html).toContain("0.7200");
    expect(html).toContain("0.7500");
  });

  it("the lone length dimension is still called L, on both the table and the sketch", () => {
    /* Under positional lettering this row would have become "A" purely because it was alone on
     * screen — the drift that removed a hardcoded callout from dowelLength() in session 5.
     * With the standard's symbols the callout no longer depends on what else is rendered, which
     * is strictly better: `L` means the same thing on every page. */
    const html = open(TWELVE);
    const svg = html.match(/<svg[\s\S]*?<\/svg>/)![0];
    expect(svg).toContain('data-dim-key="length"');
    expect(svg).toContain(">L<");
    expect(svg).not.toContain(">A<");
  });
});

describe("⭐ the numbered-size / whole-inch collision (§0a-8, at the detection layer)", () => {
  /* "2-56" strips to "2", and INCH_TABLE["2"] exists as TWO INCHES. Resolving by size string
   * alone would give a #2 screw the head of a 2" screw — confidently, silently, and wrong by a
   * factor of ~23. McMaster's decimal equivalent is what disambiguates it. */
  it("a #2 screw takes the #2 row, not the 2-INCH row", () => {
    const html = open([
      ["System of Measurement", "Inch"],
      ["Socket Head Profile", "Standard"],
      ["Fastener Head Type", "Socket"],
      ["Thread", ""], ["Size", "2-56", true],
      ["Screw Size Decimal Equivalent", '0.086"'],
      ["Length", '1/2"'],
      ["Specifications Met", "ASTM A574"],
    ]);
    expect(html).toContain("0.1400");    // #2 head Ø max = 0.140"
    expect(html).not.toContain("3.0000"); // 2" head Ø max = 3.000" — the wrong answer
  });

  it("a genuine 2-inch screw still takes the 2-inch row", () => {
    const html = open([
      ["System of Measurement", "Inch"],
      ["Socket Head Profile", "Standard"],
      ["Fastener Head Type", "Socket"],
      ["Thread", ""], ["Size", "2-4 1/2", true],
      ["Screw Size Decimal Equivalent", '2.000"'],
      ["Length", '4"'],
      ["Specifications Met", "ASTM A574"],
    ]);
    expect(html).toContain("3.0000");    // 2" head Ø max
  });
});

describe("the untabulated cell is withheld in the UI too", () => {
  /* Over 1 1/2" diameter and 1" or shorter is blank in both sources. The panel must say so
   * rather than borrowing the neighbouring cell. */
  const STUBBY: Rows = [
    ["System of Measurement", "Inch"],
    ["Thread Size", "1 3/4"],
    ["Length", '1"'],
    ["Specifications Met", "ASME B18.3"],
  ];

  it("shows no length number", () => {
    const html = open(STUBBY);
    expect(html).not.toContain('data-dim-key="length"');
  });

  it("explains why instead of going silent", () => {
    const html = open(STUBBY);
    expect(html).toMatch(/doesn't tabulate|not inferring/i);
  });
});
