// @vitest-environment jsdom
/* S5 — hex head bolts in the panel.
 *
 * ✅ THE INCH PATH NOW RESTS ON A VERBATIM LIVE CAPTURE (`HEX_92240A539`, 2026-08-07, session 12).
 * The `describe` block at the bottom of this file is the one that counts: it opens McMaster's real
 * 30-row spec table and asserts against the numbers the page itself prints.
 *
 * ⭐ AND THE PREDICTION IN THIS HEADER'S PREVIOUS VERSION CAME TRUE, WORD FOR WORD. It said:
 * "expect the detection to be wrong." It was. McMaster titles the part a "Hex Head **Screw**" —
 * neither ASME product name — so both title rules missed by one word and `detectHeadStyle()`
 * returned null on the real page while all 48 tests here passed. That is session 8's failure
 * (§0a-10) reproduced exactly, on the family whose own code comment predicted it.
 *
 * ⏳ THE METRIC FIXTURES ARE STILL **SYNTHETIC** and are still named `SYNTH_*`. No metric hex page
 * (ISO 4014 / DIN 931) has ever been loaded, so everything the metric block below asserts about
 * DETECTION remains a hypothesis. Read them the way the old header said to read all of these:
 *   ✅ they prove the ENGINE→TABLE→SKETCH plumbing works and that the two traps are honoured;
 *   ⛔ they prove NOTHING about whether detection fires on a real metric McMaster page.
 * ⇒ The first metric hex page is a DEBUGGING session, and the inch page is the reason to expect it.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache, detectHeadStyle, detectHeadHeightInch } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode, panelNominalMm } from "../src/ui/panel";
import {
  renderPage, type SpecRow, HEX_92240A539, HEX_92240A539_TITLE,
} from "./fixtures/specTable";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = ""; });

function open(rows: SpecRow[], title: string, path = "/synthetic/"): string {
  renderPage(path, title, rows);
  resetSpecCache();
  buildPanel();
  return document.getElementById("mtol-out")!.innerHTML;
}

/** SYNTHETIC metric hex bolt, ISO 4014 cited. */
const SYNTH_METRIC_ISO = (size: string, len: string, spec = "ISO 4014"): SpecRow[] => [
  ["Thread", "", ],
  ["Size", size, true],
  ["Length", len],
  ["Specifications Met", spec],
  ["Fastener Head Type", "Hex"],
];

/** SYNTHETIC inch hex, product named in the title (which is where ASME's distinction lives). */
const SYNTH_INCH: SpecRow[] = [
  ["Thread", ""],
  ["Size", "1/2\"-13", true],
  ["Screw Size Decimal Equivalent", "0.5"],
  ["Length", "2\""],
  ["Specifications Met", "ASME B18.2.1"],
];

describe("metric ISO 4014 hex bolt (SYNTHETIC page)", () => {
  it("renders across-flats, head height and body diameter from the ISO table", () => {
    const html = open(SYNTH_METRIC_ISO("M10 x 1.5", "50 mm"), "Class 8.8 Steel Hex Head Screw");
    expect(html).toContain('data-dim-key="across-flats"');
    expect(html).toContain('data-dim-key="head-height"');
    expect(html).toContain('data-dim-key="body-dia"');
    expect(html).toContain("15.73");   // s min, ISO 4014:2022
    expect(html).toContain("6.58");    // k max
  });

  /* ⚠⚠ TRAP 2, the whole reason this family needed care: at M10 the ISO wrench size is 16 and the
   * DIN one is 17. A page citing ISO gets the ISO number. */
  it("shows the ISO wrench size on an ISO-cited page, and says why it could be contentious", () => {
    const html = open(SYNTH_METRIC_ISO("M10 x 1.5", "50 mm", "ISO 4014"), "Hex Head Screw");
    expect(html).toContain("16.00");
    expect(html).toMatch(/M10, M12, M14, M22/);
  });

  it("⚠ WITHHOLDS the wrench size on a DIN-only page at a divergent size, naming both", () => {
    const html = open(SYNTH_METRIC_ISO("M10 x 1.5", "50 mm", "DIN 931"), "Hex Head Screw");
    // The row is present and visibly withheld, not silently dropped (the N2 rule).
    expect(html).toContain('data-dim-key="across-flats"');
    expect(html).toContain("mtol-dim-withheld");
    expect(html).toContain("mtol-nospec");
    // Both candidate numbers must be on screen so the buyer can resolve it from the part.
    expect(html).toContain("17");
    expect(html).toContain("16");
  });

  it("a DIN-only page at a NON-divergent size shows the number normally", () => {
    const html = open(SYNTH_METRIC_ISO("M8 x 1.25", "40 mm", "DIN 931"), "Hex Head Screw");
    expect(html).toContain("12.73");                 // M8 s min — identical in DIN and ISO
    /* ⚠ Must target the across-flats ROW specifically. A bare "no withheld markup anywhere" check
     * fails on the LENGTH row, which is always withheld for this family — the assertion would then
     * be testing the wrong thing while looking right. Same trap as the `[data-dim-key]` selector
     * that matched the SVG mark in §0a-15. */
    const row = /<tr data-dim-key="across-flats"[^>]*>/.exec(html)![0];
    expect(row).not.toContain("mtol-dim-withheld");
  });

  /* ⚠ The grade gate. ISO 4014 grade A is TIGHTER, so guessing it would understate the variation. */
  it("shows NO numbers when the length is missing, because the grade is then unknown", () => {
    const rows: SpecRow[] = [
      ["Thread", ""], ["Size", "M10 x 1.5", true],
      ["Specifications Met", "ISO 4014"], ["Fastener Head Type", "Hex"],
    ];
    const html = open(rows, "Class 8.8 Steel Hex Head Screw");
    expect(html).toMatch(/product grade/i);
    expect(html).not.toContain("15.73");
    expect(html).not.toContain('data-dim-key="across-flats"');
  });

  it("a long screw drops to grade B, which is looser", () => {
    const html = open(SYNTH_METRIC_ISO("M20 x 2.5", "300 mm"), "Hex Head Screw");
    expect(html).toContain("29.16");     // grade B s min
    expect(html).not.toContain("29.67"); // grade A s min
  });
});

/* ⭐ SESSION 34 — DIN 931-1:1987 is in hand, so a page that cites DIN 931 AND prints DIN's wrench
 * size gets DIN's band instead of a withheld row — where DIN tabulates one. Four states. */
const SYNTH_DIN_PRINTED = (size: string, len: string, width: string, spec = "DIN 931, ISO 4014"): SpecRow[] => [
  ...SYNTH_METRIC_ISO(size, len, spec),
  ["Head", ""],
  ["Width", width, true],
];
const flatsRow = (html: string): string => /<tr data-dim-key="across-flats"[\s\S]*?<\/tr>/.exec(html)![0];

describe("DIN 931 wrench size, served where the page prints it (SYNTHETIC page)", () => {
  it("M10×50 grade A printing 17 mm ⇒ DIN 931's 16.73–17.00 and e ≥ 18.9; dw left out", () => {
    const html = open(SYNTH_DIN_PRINTED("M10 x 1.5", "50 mm", "17 mm"), "Hex Head Screw");
    const row = flatsRow(html);
    expect(row).not.toContain("mtol-dim-withheld");
    expect(row).toContain("16.73");
    expect(row).toContain("17.00");
    expect(html).toContain("e ≥ 18.9 mm");
    expect(html).not.toMatch(/d<sub>w<\/sub> ≥/);
    expect(html).toContain("DIN 931-1:1987");
  });

  it("M22×200 grade B ⇒ DIN 931's grade B row, 31.00–32.00 and e ≥ 35.03", () => {
    const html = open(SYNTH_DIN_PRINTED("M22 x 2.5", "200 mm", "32 mm"), "Hex Head Screw");
    const row = flatsRow(html);
    expect(row).not.toContain("mtol-dim-withheld");
    expect(row).toContain("31.00");
    expect(html).toContain("e ≥ 35.03 mm");
  });

  it("M10×120 grade B ⇒ still withheld: DIN 931 prints dashes for grade B below M16", () => {
    const html = open(SYNTH_DIN_PRINTED("M10 x 1.5", "120 mm", "17 mm"), "Hex Head Screw");
    expect(flatsRow(html)).toContain("mtol-dim-withheld");
    expect(html).toMatch(/no grade B row/);
    expect(html).not.toContain("I don't hold DIN 931");
  });

  it("⛔ DIN 933 printing 17 mm ⇒ withheld: DIN 933's own table is not in hand", () => {
    const html = open(SYNTH_DIN_PRINTED("M10 x 1.5", "50 mm", "17 mm", "DIN 933, ISO 4017"), "Hex Head Screw");
    expect(flatsRow(html)).toContain("mtol-dim-withheld");
    expect(html).toMatch(/DIN 933/);
    expect(html).not.toContain("16.73");
  });
});

describe("inch ASME B18.2.1 (SYNTHETIC page)", () => {
  /* ⚠⚠ TRAP 1. Same size, same standard, different product, different head height. */
  it("a hex CAP SCREW gets the cap-screw head height", () => {
    const html = open(SYNTH_INCH, "Grade 5 Steel Hex Head Cap Screw");
    expect(detectHeadStyle()).toBe("hex-cap-screw");
    expect(html).toContain("0.3230");    // H max, Table 6
    expect(html).not.toContain("0.3640");
  });

  it("a hex BOLT gets the bolt head height and the oversize-body warning", () => {
    const html = open(SYNTH_INCH, "Grade 5 Steel Hex Head Bolt");
    expect(detectHeadStyle()).toBe("hex-bolt");
    expect(html).toContain("0.3640");    // H max, Table 2
    expect(html).not.toContain("0.3230");
    expect(html).toMatch(/may run <b>over<\/b> nominal/);
  });

  /* ⭐ The most important negative in the file. If the page does not say which product it is,
   * ASME B18.2.1 does not determine the head height — so we show nothing rather than pick. */
  it("shows NOTHING when the page does not say bolt or cap screw", () => {
    const html = open(SYNTH_INCH, "Grade 5 Steel Fastener");
    expect(detectHeadStyle()).toBeNull();
    expect(html).not.toContain('data-dim-key="across-flats"');
  });

  /* 🔶→✅ §0a-18. A 1 1/4 cap screw used to render NOTHING — the row was single-sourced outright.
   * Brighton-Best confirmed E/F/G/H/LT, so the four dimensions now ship and only J is withheld.
   * ⚠ THIS PATH HAD NO PANEL TEST AT ALL before the change, in either direction: neither the old
   * whole-row suppression nor the new cell-level withhold. That is the §0a-13 scoped-guard trap —
   * a branch nobody renders is a branch nobody checks — so BOTH halves are asserted here. */
  const SYNTH_INCH_1_1_4: SpecRow[] = [
    ["Thread", ""],
    ["Size", "1 1/4\"-7", true],
    ["Screw Size Decimal Equivalent", "1.25"],
    ["Length", "4\""],
    ["Specifications Met", "ASME B18.2.1"],
  ];

  it("a 1 1/4 cap screw now SHOWS its four double-sourced dimensions", () => {
    const html = open(SYNTH_INCH_1_1_4, "Grade 5 Steel Hex Head Cap Screw");
    expect(detectHeadStyle()).toBe("hex-cap-screw");
    expect(html).toContain('data-dim-key="across-flats"');
    expect(html).toContain("1.8750");   // F max, confirmed by Boltport AND Brighton-Best
    expect(html).toContain("0.8130");   // H max, likewise
    // ...and the old whole-row suppression copy is gone.
    expect(html).not.toContain("only one of my two sources");
  });

  it("⛔ but WITHHOLDS J there, and never prints a null into the panel", () => {
    const html = open(SYNTH_INCH_1_1_4, "Grade 5 Steel Hex Head Cap Screw");
    expect(html).toMatch(/Minimum wrenching height <b>J<\/b> is not shown/);
    expect(html).not.toContain("J = ");
    expect(html).not.toContain("null");
  });

  it("a size J IS sourced for still prints it", () => {
    const html = open(SYNTH_INCH, "Grade 5 Steel Hex Head Cap Screw");
    expect(html).toContain("J = 0.215");   // 1/2", carried by both sources
    expect(html).not.toContain("is not shown");
  });
});

/* ════════════════════════════════════════════════════════════════════════════════════════════
 * ⭐⭐⭐ THE REAL PAGE. `92240A539`, captured verbatim 2026-08-07 — 30 rows, indent flags and all.
 *
 * Everything above this line is synthetic. This block is the only one that proves the feature
 * works on a page McMaster actually serves, and it is the direct answer to the header's warning.
 * ════════════════════════════════════════════════════════════════════════════════════════════ */
describe("⭐ LIVE CAPTURE — 92240A539, 18-8 stainless hex head screw, 1/4\"-20 x 5/8\"", () => {
  const openLive = (rows: SpecRow[] = HEX_92240A539) =>
    open(rows, HEX_92240A539_TITLE, "/92240A539/");

  /* ⭐ THE REGRESSION THAT DEFINES THIS SESSION. Before the fix this returned NULL: the page says
   * "Hex Head Screw", so `/hex (head )?cap screw/` and `/hex (head )?bolt/` both miss. */
  it("detects the head style McMaster's OWN fields declare, not the one its title implies", () => {
    openLive();
    expect(detectHeadStyle()).toBe("hex-external");
  });

  /* ⚠ The title genuinely contains none of the product vocabulary — pinning this stops anyone
   * "simplifying" the fix back into a title match. */
  it("and the title alone would still identify nothing", () => {
    expect(HEX_92240A539_TITLE).not.toMatch(/cap screw|bolt/i);
    expect(HEX_92240A539_TITLE).toMatch(/hex head screw/i);
  });

  /* ⭐⭐ TRAP 1 RESOLVED FROM THE PAGE. The page names neither ASME product; the printed
   * Head > Height 5/32" is the CAP SCREW's basic at 1/4" (the bolt's is 11/64). */
  it("reads the printed head height out of the Head GROUP", () => {
    openLive();
    expect(detectHeadHeightInch()).toBeCloseTo(5 / 32, 6);
  });

  /* ⚠⚠ THE TEST ABOVE PASSES TRIVIALLY ON ITS OWN, and noticing that is the point. On this page
   * `Height` sits inside the `Head` group, and `toMap()` deliberately exposes grouped labels bare
   * as a last resort — so `specValue("Height")` returns the very same 5/32 and the assertion goes
   * green whether the lookup is group-scoped or not. It proves the VALUE, never the SCOPING.
   * 📌 §0a-11's lesson exactly: a test can assert the wrong property and pass forever. This is the
   * one that discriminates — a Height that is NOT a head height must not be read as one, because
   * feeding it to the resolver would pick an ASME product from an unrelated number. */
  it("⛔ and REFUSES a top-level Height that isn't part of a Head group", () => {
    const ungrouped: SpecRow[] = HEX_92240A539
      .filter((r) => r[0] !== "Head" && !(r[2] === true))
      .concat([["Height", '5/32"']]);
    openLive(ungrouped);
    expect(detectHeadHeightInch()).toBeNull();
    // ...and with no head height, the product is undecidable, so nothing is shown.
    expect(document.getElementById("mtol-out")!.innerHTML).toMatch(/which ASME product/i);
  });

  it("resolves to a hex CAP SCREW and shows the cap-screw numbers", () => {
    const html = openLive();
    expect(html).toContain('data-dim-key="across-flats"');
    expect(html).toContain('data-dim-key="across-corners"');
    expect(html).toContain('data-dim-key="head-height"');
    expect(html).toContain('data-dim-key="body-dia"');
    expect(html).toContain("0.1630");           // H max, cap screw (Table 6)
    expect(html).toContain("0.2500");           // E max, cap screw
    expect(html).toMatch(/hex cap screw/i);
  });

  /* ⭐ The discriminating negative. A 1/4" hex BOLT would print 0.1880 / 0.2600 here — the exact
   * wrong numbers Trap 1 exists to prevent, and the ones a buyer would size clearance from. */
  it("⛔ and shows NONE of the hex BOLT's numbers for the same size", () => {
    const html = openLive();
    expect(html).not.toContain("0.1880");       // H max, bolt
    expect(html).not.toContain("0.2600");       // E max, bolt
    expect(html).not.toMatch(/may run <b>over<\/b> nominal/);
  });

  /* ⭐⭐ THE ORACLE, on the page itself — the same class of evidence as 91251A242 in §0a-10.
   * McMaster PRINTS Head > Width 7/16" (0.4375). Our cap-screw F max is 0.438. They agree to the
   * printed precision, which means the TABLE is right, independently of our plumbing. */
  it("⭐ ORACLE: the printed across-flats width matches our F max to printed precision", () => {
    const html = openLive();
    expect(html).toContain("0.4380");                    // F max, ours
    expect(Math.abs(7 / 16 - 0.438)).toBeLessThan(0.0006); // what the page prints, vs ours
  });

  /* N2 — a withheld thing is NAMED, never silent. Strip the head height and the product becomes
   * undecidable; the panel must say so rather than render nothing or pick one. */
  it("⚠ WITHHOLDS everything, and says why, when the head height is missing", () => {
    const noHeight = HEX_92240A539.filter((r) => !(r[0] === "Height" && r[2] === true));
    const html = openLive(noHeight);
    expect(detectHeadStyle()).toBe("hex-external");
    expect(html).toMatch(/which ASME product/i);
    expect(html).toMatch(/bolt/i);
    expect(html).toMatch(/cap screw/i);
    expect(html).not.toContain('data-dim-key="head-height"');
    expect(html).not.toContain("0.1630");
    expect(html).not.toContain("0.1880");
  });

  /* The core rule: identifying the head STYLE from McMaster's fields is not the page claiming the
   * STANDARD. Without the citation there is nothing to derive and the SKU is out of scope. */
  it("⛔ shows nothing at all when the page does not cite ASME B18.2.1", () => {
    const noSpec = HEX_92240A539.filter((r) => r[0] !== "Specifications Met");
    const html = openLive(noSpec);
    expect(detectHeadStyle()).toBe("hex-external");
    expect(html).not.toContain('data-dim-key="across-flats"');
    expect(html).not.toMatch(/which ASME product/i);
  });

  /* ⚠ The second guard on HEAVY hex, independent of the `heavy` word exclusion: McMaster's own
   * profile field. 🔴 Session 46 (live `94705A711`): a page tagged Heavy whose PRINTED width is the
   * regular table's F is a regular head and is served as one; any other width still falls through
   * here (real heavy heads are served by src/ui/heavyHex.ts from their own table). */
  it("⛔ a HEAVY hex profile falls through unless the printed head is the regular one", () => {
    const heavyRegular = HEX_92240A539.map((r): SpecRow =>
      r[0] === "Hex Head Profile" ? ["Hex Head Profile", "Heavy"] : r);
    const served = openLive(heavyRegular);
    expect(detectHeadStyle()).toBe("hex-external");
    expect(served).toContain('data-dim-key="across-flats"');
    expect(served).toContain("lists this as <b>heavy</b>");

    const heavyOddWidth = heavyRegular.map((r): SpecRow =>
      r[0] === "Width" ? ["Width", '1/2"', ...r.slice(2)] as SpecRow : r);
    const html = openLive(heavyOddWidth);
    expect(detectHeadStyle()).toBeNull();
    expect(html).not.toContain('data-dim-key="across-flats"');
  });

  /* 🐞 THE UNIT BUG, found on the live panel and by nothing else (2026-08-07).
   *
   * The withheld length row was built in MILLIMETRES on an INCH page, and the table labels its
   * columns from the first dimension's unit — so 7/16" rendered as `11.11` beneath a header
   * reading `Nominal"`. A buyer reads an 11-inch screw. ⚠ Note what hid it: the row is WITHHELD,
   * so no tolerance was claimed and nothing looked unsafe — but the NOMINAL is shown deliberately,
   * and a nominal in the wrong unit is a wrong number.
   * ⭐ 526 tests passed over this. It took looking at the rendered panel, exactly as in §0a-9. */
  it("🐞 renders the withheld LENGTH row in inches on an inch page, not millimetres", () => {
    const html = openLive();
    expect(html).toContain('data-dim-key="length"');
    expect(html).toContain("0.6250");        // 5/8" — the length, in the table's own unit
    expect(html).not.toContain("15.88");     // 5/8" in mm, the shape of the old bug
    expect(html).not.toContain("11.11");     // 7/16" in mm — what 92865A172 actually showed
  });

  /* ⭐⭐ THE BODY-DIAMETER GATE (§0a-22). `92240A539` is FULLY THREADED, so it has no plain body
   * and ASME B18.2.1's E band is the wrong rule for it — §4.6 sets the unthreaded length under the
   * head from the thread's MINIMUM pitch diameter (0.2127 at 1/4"-20) to nominal, not from E min
   * (0.2450). We were printing 0.2450, understating the permitted variation by 0.032". */
  it("⛔ WITHHOLDS body diameter on a FULLY THREADED screw, and says why", () => {
    const html = openLive();
    expect(html).toContain('data-dim-key="body-dia"');   // the row is present (N2), not dropped
    expect(html).toContain("mtol-dim-withheld");
    expect(html).toMatch(/FULLY THREADED/);
    /* ⚠ Assert on what is rendered as DATA, not on the raw row. `0.2450` still appears inside the
     * tooltip — naming the number we are declining to show is the point of a named withhold — so
     * a bare `not.toContain` here fails on the explanation rather than on a wrong number. */
    expect(html).not.toContain("0.2450–0.2500");        // the old, wrong limits pair
    const cells = /<tr data-dim-key="body-dia"[^>]*>([\s\S]*?)<\/tr>/.exec(html)![1]!;
    expect(cells).not.toContain("0.2450");
    expect(cells).toContain("mtol-nospec");
    // The other three head dims are unaffected — a gate that blanks the table is not a fix.
    expect(html).toContain("0.4380");
    expect(html).toContain("0.1630");
  });

  /* 🐞 THE PREFILL THAT BELONGED TO NO PART (2026-08-07, live, §0a-25). `detectNominalMm()` cannot
   * read McMaster's `Screw Size Decimal Equivalent`, so every INCH page fell through to a hardcoded
   * 6 mm and displayed it as `0.2362"` — under a heading naming ASME B18.2.1, on a 1/4" screw.
   *
   * ⚠⚠ REWRITTEN 2026-08-10 (v0.9.16) AND IT NEARLY LOST ITS SUBJECT. This asserted the `Nominal Ø`
   * INPUT, which the panel trim deleted — so the obvious move was to delete the test with it. That
   * would have been wrong: the input was only where the bug was VISIBLE. The bug itself is in the
   * size-resolution chain, which still exists and is now `panelNominalMm()`, still feeding the ISO
   * 286 path. ⇒ Asserted at the source instead of at the display.
   * 📌 This same chain broke again during the trim — `recompute()` had been re-deriving the size
   * and reproduced only its first step — so this test guards a fault that has now occurred twice. */
  it("🐞 resolves the REAL inch size (1/4\") — not the 6 mm fallback shown as 0.2362", () => {
    openLive();
    expect(panelNominalMm()).toBeCloseTo(6.35, 3);     // 1/4", not 6
    expect(panelNominalMm()).not.toBeCloseTo(6, 3);
  });

  /* ⭐ SESSION 13 (§0a-23) — the counterpart to the socket-head test. ASME B18.2.1 is the ONE
   * family of the four that REDEFINES the dimension rather than deleting it, so its own
   * min-pitch-Ø rule is exactly what belongs here — and must survive the per-family split. */
  it("⛔ explains the withheld body diameter using ASME B18.2.1's own min-pitch-Ø rule", () => {
    const row = /<tr data-dim-key="body-dia"[\s\S]*?<\/tr>/.exec(openLive())![0];
    expect(row).toContain("MINIMUM PITCH DIAMETER");
    expect(row).toContain("0.2127");
    // ...and NOT the socket standard's wording, which is the other half of the discrimination.
    expect(row).not.toContain("NOT THREADED TO THE HEAD");
  });

  /* ⭐ The other half — a PARTIALLY threaded screw genuinely has a body, so the gate must not
   * fire. `92941A551` (brass, 1/4"-20 × 2 1/4", Minimum Thread Length 3/4") is that case, live. */
  it("✅ but SHOWS body diameter on a partially threaded screw", () => {
    const partial = HEX_92240A539.map((r): SpecRow =>
      r[0] === "Threading" ? ["Threading", "Partially Threaded"] : r);
    const html = openLive(partial);
    const bodyRow = /<tr data-dim-key="body-dia"[\s\S]*?<\/tr>/.exec(html)![0];
    expect(bodyRow).toContain("0.2450");
    expect(bodyRow).not.toContain("mtol-dim-withheld");
  });

  /* 🐞 The escaping bug the gate exposed: the withheld reason quotes `1/4"`, and `title="..."` was
   * interpolated raw — the quote closed the attribute and the rest became junk attributes. */
  it("🐞 escapes inch marks in the withheld tooltip instead of breaking the attribute", () => {
    const html = openLive();
    expect(html).toContain("&quot;");
    expect(html).not.toMatch(/rather=""/);
    expect(html).not.toMatch(/0\.2127=""/);
  });

  /* 📌 The page's OTHER two families must be unaffected — this SKU carries a thread class, and
   * pitch Ø is what it was already (correctly) showing before the fix. D1: dimensions lead, pitch
   * Ø collapses to the advanced block rather than disappearing. */
  it("keeps the thread-fit block, demoted to 'advanced' beneath the dimensions", () => {
    const html = openLive();
    expect(html).toContain("mtol-adv");
    expect(html).toMatch(/Thread fit — advanced/);
  });
});

/* ────────────────────────────────────────────────────────────────────────────────────────────
 * ⭐ THE EXCLUSION TRAPS. Every one of these contains the word "hex" and follows a DIFFERENT
 * standard with a different head table, so showing B18.2.1/ISO 4014 numbers would be the dowel
 * bug again: plausible, confident, wrong. `91253A312` proved this class of trap is real, not
 * hypothetical — a "Flat Head Socket Cap Screw" contains "socket" and "cap screw".
 * ──────────────────────────────────────────────────────────────────────────────────────────── */
describe("⭐ head styles that must NOT be treated as a plain hex head", () => {
  const TRAPS: Array<[string, string]> = [
    ["Heavy Hex Head Bolt", "B18.2.1 Tables 3/5 — a wider head we do not encode"],
    ["Hex Flange Head Screw", "integral flange, different head entirely"],
    ["Hex Washer Head Screw", "integral washer face"],
    ["Hex Head Machine Screw", "ASME B18.6.3, not B18.2.1"],
    ["Hex Lag Screw", "B18.2.1 Table 9, wood thread"],
    ["Hex Drive Flat Head Screw", "an internal drive, not an external hex head"],
    ["Hex Socket Head Cap Screw", "the socket-head path owns this"],
    ["Heavy Hex Structural Bolt", "F3125, a different product"],
  ];
  for (const [title, why] of TRAPS) {
    it(`"${title}" is excluded — ${why}`, () => {
      const html = open(SYNTH_INCH, title);
      expect(detectHeadStyle()).not.toBe("hex-bolt");
      expect(detectHeadStyle()).not.toBe("hex-cap-screw");
      expect(html).not.toContain('data-dim-key="across-flats"');
      expect(html).not.toContain('data-dim-key="across-corners"');
    });
  }
});

/* ⭐ v0.9.0 — THIS BLOCK REPLACED A WITHHELD-ROW GUARD. Until 0.8.9 the hex length row was the
 * family's last `not sourced` cell and the test here asserted the withhold. §0a-25 established
 * that both halves were already evidence-complete, so the row now ships and these tests assert
 * the NUMBERS instead. The withhold guard survives below, narrowed to the cells that really are
 * untabulated — deleting it entirely would have lost the N2 rule along with the stale claim. */
describe("length row — ASME B18.2.1 (inch)", () => {
  /* ⚠⚠ TRAP 1 IN THE LENGTH DIMENSION, and the single most important assertion in this file:
   * the same size and the same length must give DIFFERENT limits for the two products. A cap
   * screw is +0.00; a bolt of the same 1/2" x 2" may run +0.04 long. */
  it("a hex CAP SCREW is unilateral negative — 1/2 x 2 in. -> 1.9400-2.0000", () => {
    const html = open(SYNTH_INCH, "Grade 5 Steel Hex Head Cap Screw");
    expect(html).toContain('data-dim-key="length"');
    expect(html).toContain("1.9400–2.0000");
    expect(html).toContain("0.0000 / -0.0600");   // unilateral: the row itself says it
    expect(html).not.toContain("mtol-dim-withheld");
  });

  it("a hex BOLT is bilateral asymmetric — 1/2 x 2 in. -> 1.9400-2.0400", () => {
    const html = open(SYNTH_INCH, "Grade 5 Steel Hex Head Bolt");
    expect(html).toContain('data-dim-key="length"');
    expect(html).toContain("1.9400–2.0400");
    // The plus side a buyer sizing a blind hole needs — in the Tol cell, not in prose (session 39).
    expect(html).toContain("+0.0400 / -0.0600");
    expect(html).not.toMatch(/Length tolerance is/);
  });

  /* NEGATIVE CONTROL — if these two ever agree, the two tables have been merged and Trap 1 is
   * back in the dimension where it is hardest to notice. */
  it("negative control: bolt and cap screw do NOT render the same length limits", () => {
    const screw = open(SYNTH_INCH, "Grade 5 Steel Hex Head Cap Screw");
    const bolt = open(SYNTH_INCH, "Grade 5 Steel Hex Head Bolt");
    expect(screw).toContain("1.9400–2.0000");
    expect(bolt).not.toContain("1.9400–2.0000");
  });

  /* N2 SURVIVES, narrowed: the six cells ASME really does leave blank. At 7/8" and larger the
   * standard tabulates no length tolerance for fasteners 1" or shorter. */
  it("still withholds — VISIBLY — on the untabulated 1 in. x 1 in. cell", () => {
    const SHORT_1IN: SpecRow[] = [
      ["Thread", ""],
      ["Size", "1\"-8", true],
      ["Screw Size Decimal Equivalent", "1.0"],
      ["Length", "1\""],
      ["Specifications Met", "ASME B18.2.1"],
    ];
    const html = open(SHORT_1IN, "Grade 5 Steel Hex Head Cap Screw");
    expect(html).toContain('data-dim-key="length"');
    expect(html).toContain("mtol-dim-withheld");
    expect(html).toMatch(/leaves this cell blank/);
    // ...and says so rather than interpolating the neighbouring band.
    expect(html).not.toContain("0.9700–1.0000");
  });

  /* ⚠ THE §0a-21 BUG THIS FAMILY ALREADY SHIPPED ONCE: a millimetre number under an inch header.
   * The table carries ONE unit header taken from the first dimension, so the length row must be
   * in the same system as the head rows. Asserted per branch, not left to the generic guard. */
  it("renders the inch length in INCHES, under the inch header", () => {
    const html = open(SYNTH_INCH, "Grade 5 Steel Hex Head Cap Screw");
    expect(html).toContain("<th>Nominal<span class=\"u\">\"</span></th>");
    expect(html).toContain("<td>2.0000</td>");   // 2", not 50.8
    expect(html).not.toContain("<td>50.80</td>");
  });
});

/* ⭐ THE LENGTH ROW ON THE VERBATIM LIVE CAPTURE, not on a synthetic page.
 * `92240A539` is 1/4"-20 x 5/8", head height 5/32" — which `resolveInchProductByHeadHeight()`
 * resolves to a hex CAP SCREW (Trap 1). 5/8" is in the "up to 1 in." band and 1/4" in the
 * "1/4 to 3/8" column, so Table 13 gives 0 / -0.03". This is the exact output to expect on the
 * real page, and it is what makes this SKU the one to eyeball first. */
describe("length row on the live capture 92240A539", () => {
  it("renders 0 / -0.03\" -> 0.5950-0.6250 as a hex CAP SCREW", () => {
    const html = open(HEX_92240A539, HEX_92240A539_TITLE, "/92240A539/");
    expect(html).toContain('data-dim-key="length"');
    expect(html).toContain("0.5950–0.6250");
    expect(html).toMatch(/hex cap.screw/i);
    /* ⚠ Scoped to the LENGTH row on purpose. A bare "no withheld markup anywhere" check fails
     * here — this screw is Fully Threaded, so the BODY DIAMETER row is correctly withheld by
     * `gateBodyDia`. Asserting on the whole panel would test the wrong row while looking right,
     * which is the same trap already flagged on the across-flats assertion above. */
    const lengthRow = /<tr data-dim-key="length"[^>]*>/.exec(html)![0];
    expect(lengthRow).not.toContain("mtol-dim-withheld");
    // ...and the fully-threaded body withhold really is still present, so the scoping is honest.
    expect(html).toContain("mtol-dim-withheld");
  });
});

describe("length row — ISO 4759-1 (metric)", () => {
  /* ISO 4014/4017 defer length to ISO 4759-1, which sets it from the product GRADE and the length
   * alone. M10 x 50 is grade A (l <= 10d and <= 150), so js15 -> +/-0.50 mm. */
  it("M10 x 50 mm, grade A -> js15, 49.50-50.50", () => {
    const html = open(SYNTH_METRIC_ISO("M10 x 1.5", "50 mm", "ISO 4014"), "Hex Head Screw");
    expect(html).toContain('data-dim-key="length"');
    expect(html).toContain("49.50–50.50");
    expect(html).not.toMatch(/Grade B/);          // grade A says nothing in prose
    expect(html).not.toContain("mtol-dim-withheld");
  });

  /* ⭐ THE GRADE GATE REACHES THE LENGTH ROW TOO, not just the head rows. The same M16 crosses
   * from grade A to grade B at 150 mm, and js17 is more than twice as wide as js15.
   * 📌 M16 rather than M10 on purpose: the grade-B head table only carries M16–M27, so a long M10
   * renders no head section at all and there would be no length row to inspect. See the
   * `grade-B coverage` test below — that hole is real, and it is NOT this feature's doing. */
  it("the SAME size at a grade-B length widens to js17", () => {
    const a = open(SYNTH_METRIC_ISO("M16 x 2", "100 mm", "ISO 4014"), "Hex Head Screw");
    const b = open(SYNTH_METRIC_ISO("M16 x 2", "160 mm", "ISO 4014"), "Hex Head Screw");
    expect(a).toContain("99.30–100.70");
    // Grade B keeps ONE sentence — the comparison the row can't show.
    expect(b).toMatch(/Grade B<\/b> length — a grade A part of this length would be held to ±0\.80 mm/);
    // js17 at l=160 is +/-2.00 mm, against js15's +/-0.80 at the same length.
    expect(b).toContain("158.00–162.00");
  });

  /* ✅✅ v0.9.40 — THE HEADS NOW SHIP. Third rewrite of this test, each one deliberate:
   *   v0.9.30  silence fixed — the length shipped, the head was "not held" (we had no rows);
   *   v0.9.39  ISO 4014:1988 read — dashes below M16 — so the panel said "outside ISO 4014";
   *   v0.9.40  ISO 4014:1999 read — it TABULATES those rows. They ship, from that edition.
   * ⭐ The v0.9.39 step is the lesson: an answer read from one edition is about that edition.
   * These values are the 1999 Table 1 grade B column for M10, and the length is ISO 4759-1 js17. */
  it("a long M10 now shows its GRADE B head dimensions, credited to ISO 4014:1999", () => {
    const html = open(SYNTH_METRIC_ISO("M10 x 1.5", "160 mm", "ISO 4014"), "Hex Head Screw");
    expect(html).toContain('data-dim-key="across-flats"');
    expect(html).toContain("15.57–16.00");   // s, h14
    expect(html).toContain("6.11–6.69");     // k, js15
    expect(html).toContain("9.64–10.00");    // ds, h14
    expect(html).toContain("158.00–162.00"); // l, js17
    expect(html).toContain("e ≥ 17.59");
    expect(html).toContain("grade B");
    expect(html).toContain("ISO 4014:1999");
    expect(html).not.toMatch(/no spec|outside ISO 4014/i);

    /* ⛔ AND GRADE A MUST NOT LEAK IN — its values are TIGHTER. (16.00 is s max in BOTH grades,
     * so it is no longer on this list; the grade-A-only minima are.) */
    for (const gradeA of ["15.73", "6.58", "6.22", "9.78", "17.77"]) {
      expect(html, `grade A value ${gradeA} leaked into a grade B page`).not.toContain(gradeA);
    }
  });

  /* ⚠ THE SWEEP. Every one of these was silent before v0.9.30 and head-less before v0.9.40. */
  it("...and the heads ship across the whole M1.6–M14 grade B range", () => {
    const cases: Array<[string, string, string]> = [
      ["M2 x 0.4", "30 mm", "3.70–4.00"], ["M4 x 0.7", "50 mm", "6.64–7.00"],
      ["M6 x 1", "70 mm", "9.64–10.00"], ["M8 x 1.25", "100 mm", "12.57–13.00"],
      ["M10 x 1.5", "120 mm", "15.57–16.00"], ["M12 x 1.75", "150 mm", "17.57–18.00"],
      ["M14 x 2", "200 mm", "20.16–21.00"],
    ];
    const bad: string[] = [];
    for (const [size, len, flats] of cases) {
      const html = open(SYNTH_METRIC_ISO(size, len, "ISO 4014"), "Hex Head Screw");
      if (!html.includes('data-dim-key="length"')) bad.push(`${size}×${len}: length dropped`);
      else if (!html.includes(flats)) bad.push(`${size}×${len}: grade B flats ${flats} missing`);
      else if (/no spec/i.test(html)) bad.push(`${size}×${len}: still says no spec`);
    }
    expect(bad).toEqual([]);
  });

  /* ⛔ dw is left out where ISO 4014:2022 changed it (M1.6–M4, M3.5) — and SAID to be left out. */
  it("a long M4 omits the bearing-face diameter and says why", () => {
    const html = open(SYNTH_METRIC_ISO("M4 x 0.7", "50 mm", "ISO 4014"), "Hex Head Screw");
    expect(html).toContain("e ≥ 7.5");
    expect(html).not.toMatch(/d<sub>w<\/sub> ≥/);
    expect(html).toMatch(/changed it at this size/);
    expect(html).not.toContain("NaN");
  });

  /* 🔄 v0.9.42 — FLIPPED ON PURPOSE. This was "a long M5 names the standard's misprint": 1999
   * printed k "3,26 / 2,35". ISO 4014:2011 corrects it to 3,74 / 3,26, so M5 ships from 2011. */
  it("a long M5 shows its grade B head from ISO 4014:2011, with the corrected head height", () => {
    const html = open(SYNTH_METRIC_ISO("M5 x 0.8", "80 mm", "ISO 4014"), "Hex Head Screw");
    expect(html).not.toMatch(/no spec/i);
    expect(html).toContain("7.64–8.00");     // s, h14
    expect(html).toContain("3.26–3.74");     // k, js15 — the 2011 band, not 1999's misprint
    expect(html).toContain("4.70–5.00");     // ds, h14
    expect(html).toContain("78.50–81.50");   // l, js17
    expect(html).toContain("e ≥ 8.63");
    expect(html).toContain("ISO 4014:2011");
    expect(html).not.toContain("2.35");      // the misprinted 1999 minimum
    expect(html).not.toContain("7.78");      // grade A s min
    expect(html).not.toMatch(/d<sub>w<\/sub> ≥/);   // dw withheld: 2022 changed it at M5
  });

  /* 🔄 v0.9.41 — FLIPPED ON PURPOSE. This was the "M30 not held" control: the gap above M27 was
   * ours. ISO 4014:1999 Table 1 (continued) is now in hand and second-sourced, so M30 ships. */
  it("an M30 now shows its grade B head, credited to ISO 4014:1999 above M27", () => {
    const html = open(SYNTH_METRIC_ISO("M30 x 3.5", "200 mm", "ISO 4014"), "Hex Head Screw");
    expect(html).not.toMatch(/no spec/i);
    expect(html).toContain("45.00–46.00");     // s, h15
    expect(html).toContain("18.28–19.12");     // k, js15
    expect(html).toContain("29.48–30.00");     // ds, h14
    expect(html).toContain("197.70–202.30");   // l, js17 — the 1999 table prints 197,7 / 202,3
    expect(html).toContain("e ≥ 50.85");
    expect(html).toMatch(/above M27 are from <b>ISO 4014:1999/);
  });

  /* ⛔ The gap that remains is the standard's: 1999 has no non-preferred row past M27. */
  it("an M33 (non-preferred, no row in ISO 4014:1999) is named, not filled from a neighbour", () => {
    const html = open(SYNTH_METRIC_ISO("M33 x 3.5", "200 mm", "ISO 4014"), "Hex Head Screw");
    expect(html).toMatch(/no spec/i);
    expect(html).toMatch(/has no grade B row for M33/);
    expect(html).not.toContain("45.00–46.00");   // M30's s
  });

  it("renders the metric length in MILLIMETRES, under the mm header", () => {
    const html = open(SYNTH_METRIC_ISO("M10 x 1.5", "50 mm", "ISO 4014"), "Hex Head Screw");
    expect(html).toContain("<td>50.00</td>");
    expect(html).not.toContain("<td>1.9685</td>");   // 50 mm mis-rendered as inches
  });
});

describe("the sketch", () => {
  it("draws a hex-bolt sketch whose callouts match the table rows", () => {
    const html = open(SYNTH_INCH, "Grade 5 Steel Hex Head Cap Screw");
    expect(html).toContain("mtol-sketch");
    expect(html).toContain("Schematic hex bolt");
    // The ASME symbols are the callouts (N1), not positional letters.
    for (const sym of ["F", "G", "H", "E"]) {
      expect(html).toContain(">" + sym + "</text>");
    }
  });
});
