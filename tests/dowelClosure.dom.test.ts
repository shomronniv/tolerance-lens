// @vitest-environment jsdom
/*
 * ⭐⭐⭐ THE C3 SWEEP FOR THE DOWEL PIN / SHAFT FAMILY — closure gate 3, "no silence".
 * Written 2026-08-08 while closing the family (see `FAMILY_CLOSURE.md` §5).
 *
 * ⚠⚠ WHY THIS FILE EXISTS AS A SWEEP RATHER THAN AS SCATTERED CASES.
 * Silence is the one defect class that hides from the user AND from the test suite at the same
 * time. It has no output to assert against, so nothing fails — it simply is not there. Two of the
 * five dowel fixtures rendered a page with a Length and NO length row for six sessions, and a
 * passing test named *"no standard cited: says nothing about length at all"* recorded that bug as
 * intended behaviour.
 *
 * ⇒ The only way to catch silence is to ENUMERATE the states the family can be in and assert that
 * each one says SOMETHING. That is what this file does. It is deliberately exhaustive over the
 * branch structure rather than over interesting values — the values are covered elsewhere.
 *
 * 📌 If a new branch is added to the dowel path, add its state here IN THE SAME CHANGE.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache, detectPartType, detectIsDowelPin } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = ""; });

function open(rows: SpecRow[], path = "/x/"): string {
  renderPage(path, "Dowel Pin", rows);
  resetSpecCache();
  buildPanel();
  return document.getElementById("mtol-out")!.innerHTML;
}
const dowel = (extra: SpecRow[], dia = "6 mm"): SpecRow[] =>
  ([["Pin Type", "Dowel"], ["Diameter", dia]] as SpecRow[]).concat(extra);

/** Text of the panel result, whitespace-collapsed — for "did it say anything at all" checks. */
function text(html: string): string {
  const d = document.createElement("div");
  d.innerHTML = html;
  return (d.textContent ?? "").replace(/\s+/g, " ").trim();
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * C3 — every reachable state renders a number or a VISIBLE withheld row. Never nothing.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */

/* [label, rows, must the LENGTH row be present?] — the length is the dimension that went silent,
 * so it is the one enumerated. A `false` here means the page genuinely carries no length at all,
 * which is the one honest reason for the row to be absent. */
const LENGTH_STATES: ReadonlyArray<readonly [string, SpecRow[], boolean]> = [
  ["DIN 6325 cited, length in band",
    dowel([["Length", "30 mm"], ["Specifications Met", "DIN 6325-m6"]]), true],
  ["ISO 8734 cited, length in band",
    dowel([["Length", "30 mm"], ["Specifications Met", "ISO 8734"]]), true],
  ["ISO 2338 cited, length in band",
    dowel([["Length", "30 mm"], ["Specifications Met", "ISO 2338-h8"]]), true],
  ["ISO 8734 cited, length ABOVE its 100 mm table",
    dowel([["Length", "150 mm"], ["Specifications Met", "ISO 8734"]]), true],
  ["ISO 2338 cited, length ABOVE its 200 mm table",
    dowel([["Length", "220 mm"], ["Specifications Met", "ISO 2338-h8"]]), true],
  ["ISO 2338 cited, length BELOW its 2 mm floor",
    dowel([["Length", "1 mm"], ["Specifications Met", "ISO 2338-h8"]]), true],
  ["DIN 7 cited — single-sourced, withheld by decision",
    dowel([["Length", "30 mm"], ["Specifications Met", "DIN 7"]]), true],
  ["ASME B18.8.2 inch dowel — single-sourced, withheld by decision",
    dowel([["Length", '3/8"'], ["Specifications Met", "ASME B18.8.2"]]), true],
  ["NO standard cited at all — the six-session silence bug",
    dowel([["Length", "30 mm"]]), true],
  ["a standard we do not route (ASTM F835)",
    dowel([["Length", "30 mm"], ["Specifications Met", "ASTM F835"]]), true],
  ["NO length on the page — the one honest absence",
    dowel([["Specifications Met", "DIN 6325-m6"]]), false],
];

describe("C3 — the dowel family never goes silent about length", () => {
  for (const [label, rows, expectRow] of LENGTH_STATES) {
    it(`${label}: ${expectRow ? "renders a length row" : "correctly has none"}`, () => {
      const html = open(rows);
      if (expectRow) {
        expect(html, "SILENT — a length is on the page but nothing renders for it")
          .toContain('data-dim-key="length"');
        // ...and it is never a bare row: either real limits or a stated reason.
        const withheld = html.includes("mtol-dim-withheld");
        if (withheld) {
          expect(html).toContain("mtol-nospec");
          expect(text(html).length).toBeGreaterThan(80);   // an actual explanation, not a stub
        }
      } else {
        expect(html).not.toContain('data-dim-key="length"');
        // The diameter must still be there — absence of length is not absence of the part.
        expect(html).toContain('data-dim-key="diameter"');
      }
    });
  }

  /* The diameter half of C3. A size outside ISO 286's 0–500 mm range must SAY so. */
  it("a diameter outside ISO 286's range reports an error rather than nothing", () => {
    const html = open(dowel([["Length", "30 mm"], ["Specifications Met", "DIN 6325-m6"]], "900 mm"));
    expect(text(html).length).toBeGreaterThan(20);
    expect(html).toMatch(/mtol-err|mtol-dim-withheld|out of range/i);
  });

  /* The "McMaster already prints it" branch (§0b): the class is a GUESS and the page shows its own
   * tolerance, so we defer — but the length must still be spoken for. */
  /* ⚠ Since v0.9.16 the deferral is a DIMENSION ROW built from McMaster's printed deviations, not
   * a sentence — so this asserts the band itself. Ø6 mm with 0.002–0.008 mm gives 6.002–6.008. */
  /* ⚠⚠ REWRITTEN 2026-08-11 for Niv's "nothing to add" rule. This page cites no standard, so the
   * diameter would be McMaster's own number and the length a withhold — nothing the page lacks.
   * The panel now says so instead of drawing the band. **C3 is still satisfied and that is what
   * this test is for:** the length is still accounted for, in words, with its sourced reason. */
  it("defers to McMaster's own tolerance, and STILL accounts for the length", () => {
    const html = open(dowel([
      ["Length", "30 mm"],
      ["Diameter Tolerance", "0.002 mm to 0.008 mm"],
    ]));
    expect(html).toContain("mtol-nothing");
    expect(html).not.toContain("6.002–6.008");     // McMaster's band, left where it already is
    expect(html).toMatch(/no spec/i);
    // ⭐ The length is spoken for: the withheld row's own reason survives into the block.
    expect(html).toMatch(/length/i);
  });
});

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * C1 — the dimension inventory, pinned as a test so it cannot silently grow.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */
describe("C1 — a dowel pin tolerances exactly TWO dimensions", () => {
  /* ⭐ SETTLED FROM THE STANDARD ITSELF, 2026-08-08. ISO 2338:1997 Table 1 has three rows:
   *   d  m6/h8   <- a fit class          => TOLERANCED
   *   c  ≈       <- "approximately"      => REFERENCE VALUE, not toleranced
   *   l  min/max <- explicit limits      => TOLERANCED
   * Confirmed in BOTH official language editions (E and F) of the iTeh preview; the `≈` heading on
   * `c` is identical in each. Clause 3 reads, in full, "See figure 1 and table 1", and Table 1's
   * only footnotes are "other tolerances as agreed" (on d) and the >200 mm length step (on l).
   * ISO 8734 uses the same `c ≈` convention.
   * ⇒ There is no third toleranced dimension for this family, and the chamfer is not a gap. */
  it("renders diameter and length, and no third dimension row", () => {
    const html = open(dowel([["Length", "30 mm"], ["Specifications Met", "DIN 6325-m6"]]));
    const keys = [...html.matchAll(/<tr data-dim-key="([^"]+)"/g)].map((m) => m[1]);
    expect(keys.sort()).toEqual(["diameter", "length"]);
  });
});

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * Routing — a standard that covers several product families cannot identify one.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */
describe("routing: ASME B18.8.2 covers five pin families, so it cannot classify by itself", () => {
  it("Pin Type: Dowel wins over the B18.8.2 spring-pin rule", () => {
    renderPage("/x/", "Dowel Pin",
      dowel([["Length", '3/8"'], ["Specifications Met", "ASME B18.8.2"]]));
    resetSpecCache();
    expect(detectPartType()).toBe("iso286");
  });

  /* NEGATIVE CONTROL — the fix must not swallow genuine inch SPRING pins, which cite the same
   * standard and are correctly guarded. `92373A219` is the real captured page for that case. */
  it("Pin Type: Spring still routes to the spring guard on the same citation", () => {
    renderPage("/y/", "Spring Pin", [
      ["Pin Type", "Spring"], ["Diameter", '5/32"'],
      ["Specifications Met", "ASME B18.8.2"],
    ]);
    resetSpecCache();
    expect(detectPartType()).toBe("spring-slotted");
  });
});

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * ⭐⭐⭐ SUB-FAMILY SCOPE — what "dowel pins" actually covers, and what it does NOT.
 *
 * Added 2026-08-08 after Niv asked *"in the dowel pins category there are sub-families — which one
 * is closed?"* The honest answer was narrower than the closure record first claimed, and the
 * question exposed two real defects (see `FAMILY_CLOSURE.md` §5).
 *
 * ⚠⚠ THE ISO 286 ENGINE IS A CALCULATOR, NOT A FAMILY. `detectPartType()` routes several distinct
 * products into it. These tests pin which ones, so the scope cannot be over-claimed again.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */
describe("sub-family scope: what routes into the ISO 286 engine", () => {
  /* OUT OF SCOPE and correctly so — each is a different standard with a different geometry, and
   * none must be given a parallel-pin answer. `unknown` is the right outcome, not a gap. */
  const OUT: ReadonlyArray<readonly [string, string, SpecRow[]]> = [
    ["taper pin", "Steel Taper Pin",
      [["Pin Type", "Taper"], ["Diameter", "6 mm"], ["Specifications Met", "ISO 2339"]]],
    ["grooved pin", "Steel Grooved Pin",
      [["Pin Type", "Grooved"], ["Diameter", "6 mm"], ["Specifications Met", "ISO 8740"]]],
    ["clevis pin", "Steel Clevis Pin",
      [["Pin Type", "Clevis"], ["Diameter", "6 mm"], ["Specifications Met", "ISO 2341"]]],
    ["cotter pin", "Steel Cotter Pin", [["Pin Type", "Cotter"], ["Diameter", "3 mm"]]],
  ];
  for (const [label, title, rows] of OUT) {
    it(`${label} is NOT served — no parallel-pin numbers are invented for it`, () => {
      renderPage("/x/", title, rows);
      resetSpecCache();
      expect(detectPartType()).toBe("unknown");
      buildPanel();
      const html = document.getElementById("mtol-out")!.innerHTML;
      expect(html).toMatch(/not identified|pin — not covered yet/i);   // cotter/clevis named since 2026-10-18
      expect(html).not.toContain('data-dim-key="diameter"');
    });
  }

  /* IN SCOPE — a pull-out dowel is a dowel pin (DIN 7979 is m6, like DIN 6325), so the default
   * legitimately applies and its length is withheld for want of a source. */
  it("DIN 7979 pull-out dowel IS a dowel pin — m6 applies, length withheld", () => {
    renderPage("/x/", "Steel Pull-Out Dowel Pin",
      dowel([["Length", "40 mm"], ["Specifications Met", "DIN 7979D"]]));
    resetSpecCache();
    expect(detectIsDowelPin()).toBe(true);
    buildPanel();
    const html = document.getElementById("mtol-out")!.innerHTML;
    expect(html).toContain("6.004–6.012");              // m6 at Ø6
    expect(html).toContain('data-dim-key="length"');
  });

  /* 🔴🔴 THE DEFECT NIV'S QUESTION FOUND. A LINEAR SHAFT reaches this engine through the `shaft`
   * name rule, and it is NOT a dowel pin: precision shafts are an `h` class — undersized, MINUS
   * deviation. The m6 default printed `+7 / +18 µm` at Ø12 where the truth is nearer `0 / -11`.
   * ⚠⚠ Wrong in DIRECTION, not magnitude — a clearance fit shown as interference. That is the
   * v0.6.1 §0b bug on the sub-family nobody had inventoried, and it slipped the original guard
   * because that guard only fires when McMaster prints its own tolerance. */
  it("a LINEAR SHAFT with no printed tolerance gets NO numbers, not the dowel default", () => {
    renderPage("/x/", "Hardened Precision Linear Motion Shaft",
      [["Diameter", "12 mm"], ["Length", "300 mm"]]);
    resetSpecCache();
    expect(detectPartType()).toBe("iso286");     // still served by the engine...
    expect(detectIsDowelPin()).toBe(false);      // ...but it is NOT a dowel pin
    buildPanel();
    const html = document.getElementById("mtol-out")!.innerHTML;
    expect(html).not.toContain("12.007–12.018"); // the WRONG m6 answer
    expect(html).toMatch(/Which fit class/i);
    expect(html).toMatch(/h<\/b> class|<b>h<\/b>/);
    // C3 still holds — the length is spoken for even here.
    expect(html).toContain('data-dim-key="length"');
  });

  /* And when McMaster DOES print the shaft's tolerance, the §0b deferral still wins. */
  it("a LINEAR SHAFT with a printed tolerance defers to McMaster", () => {
    renderPage("/x/", "Precision Linear Motion Shaft",
      [["Diameter", "12 mm"], ["Length", "300 mm"], ["Diameter Tolerance", "-0.011 mm to 0 mm"]]);
    resetSpecCache();
    buildPanel();
    const html = document.getElementById("mtol-out")!.innerHTML;
    /* ⚠ Since 2026-08-11 the deferral is expressed by showing NOTHING rather than by echoing
     * McMaster's band (11.989–12.000): a shaft page that prints its own tolerance and cites no
     * standard is precisely the case Niv ruled has no added value. The invariant this test exists
     * for is the second line — the m6 default must never be applied to a linear shaft — and it is
     * asserted as a NUMBER, so it cannot pass merely because the panel is quiet. */
    expect(html).toContain("mtol-nothing");
    expect(html).not.toContain("12.007–12.018");   // the m6 default we must never apply here
    expect(html).not.toContain("11.989–12.000");   // McMaster's own band, left on the page
  });

  /* 🐞 AND THE RENDERER BUG THE SAME PAGE EXPOSED: a LONE withheld dimension used to render as a
   * max/min pair — `l max 300.00 / l min 300.00` — which asserts a ZERO-WIDTH tolerance, the
   * strongest claim there is, on the exact row we are refusing to state. The table path had
   * guarded this since v0.7; the single-dimension path never did. */
  /* ⚠ Since v0.9.16 this page renders TWO dimensions (McMaster's diameter + the withheld length),
   * so the length is a table ROW rather than a lone `mtol-limits` block. The property is unchanged
   * and still the point: the withheld row must never state limits. */
  /* ⚠⚠ The ROW is gone on this page (see above), but the property it guarded is not, and it is the
   * important half: **we must never state a zero-width tolerance on a dimension we are refusing to
   * state.** `l max 300.00 / l min 300.00` reads as "this shaft is exactly 300.00 mm", the
   * strongest claim there is. Asserted against the whole panel now, which is strictly stronger
   * than asserting it against one row. */
  it("a withheld dimension never renders as a max/min pair, anywhere", () => {
    renderPage("/x/", "Precision Linear Motion Shaft",
      [["Diameter", "12 mm"], ["Length", "300 mm"], ["Diameter Tolerance", "-0.011 mm to 0 mm"]]);
    resetSpecCache();
    buildPanel();
    const html = document.getElementById("mtol-out")!.innerHTML;
    expect(html).toContain("mtol-nothing");
    expect(html).toContain("mtol-nospec");
    expect(html).not.toMatch(/max[\s\S]{0,40}300\.00[\s\S]{0,40}min/i);
    expect(html).not.toContain("300.00–300.00");
  });
});

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * ⭐⭐ THE PAGE CONTRADICTS ITSELF — found 2026-08-09 by the category-page oracle (session 16).
 *
 * `91595A391` / `A400` / `A407` cite `DIN 6325-m6` and print `Dia. Tolerance 0 mm to 0.012 mm`,
 * where m6 at Ø4 is +0.004/+0.012. Before this guard the panel read the class off the page, skipped
 * the §0b withhold (which only fires on an ASSUMED class) and printed `4.004–4.012` — contradicting
 * the page, confidently, in silence. See `tests/categoryOracle.dom.test.ts` for the evidence and
 * `printedClash()` for the rule.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */
describe("a cited class that disagrees with the page's own printed tolerance", () => {
  /* The real SKU, as the listing carries it. */
  const contradictory: SpecRow[] = [
    ["Pin Type", "Dowel"], ["Diameter", "4 mm"], ["Length", "80 mm"],
    ["Diameter Tolerance", "0 mm to 0.012 mm"],
    ["Specifications Met", "DIN 6325-m6, ISO 8734"], ["System of Measurement", "Metric"],
  ];

  it("defers to McMaster's number and says so, rather than printing the class's", () => {
    const t = text(open(contradictory, "/91595A407/"));
    expect(t).toContain("contradicts itself");
    expect(t).toContain("0 mm to 0.012 mm");        // McMaster's, quoted
    /* ⚠ THE LOAD-BEARING ASSERTION: the m6 limits must not appear as the answer. 4.004 is the
     * number the old code printed on a page that says the pin can be 4.000. */
    expect(t).not.toContain("4.004");
  });

  it("still answers about LENGTH — deferring on diameter is not a reason to go silent (C3)", () => {
    const t = text(open(contradictory, "/91595A407/"));
    expect(t).toMatch(/js14|DIN 6325/);
  });

  /* ⭐ NEGATIVE CONTROL for the comparison itself: the same page shape where the printed value and
   * the cited class AGREE must be untouched. Ø3 m6 = +2/+8 µm, which is what McMaster prints on the
   * real `91595A122` capture — so agreement is the normal case and must stay silent about clashes. */
  it("says nothing about a contradiction when the two agree", () => {
    const t = text(open([
      ["Pin Type", "Dowel"], ["Diameter", "3 mm"], ["Length", "20 mm"],
      ["Diameter Tolerance", "0.002 mm to 0.008 mm"],
      ["Specifications Met", "DIN 6325-m6, ISO 8734"], ["System of Measurement", "Metric"],
    ], "/91595A122/"));
    expect(t).not.toContain("contradicts itself");
    expect(t).toContain("3.002–3.008");     // m6 @ Ø3, which is also what the page prints
  });

  /* ⛔ DELETED with the Fit class dropdown (v0.9.16): "a user-selected class still computes, with
   * the disagreement flagged". The clash banner it checked (`clashBanner` in panel.ts) only renders
   * when a USER picks a class that disagrees with the page's printed value — and nothing can pick
   * one any more. ⚠ The banner code is still there and still reachable if the control returns;
   * what is gone is any way to trigger it, so the test could only have been made green by
   * asserting something it was not about. */
});

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * ⭐ A BLANK `Specifications Met` IS AN ANSWER, NOT A GAP — session 16.
 *
 * Niv asked what the `—` in the category listing's `Specs. Met` column actually means. It tracks
 * the SIZE being off the standard's series: 18 of the 19 unspec'd rows are inch pins at diameters
 * McMaster never cites ASME B18.8.2 for (1/64, 1/32, 3/64, 7/64, 7/32, 9/16, 11/16), and no inch
 * diameter appears both with and without a standard. See `categoryOracle.dom.test.ts`.
 *
 * 🔴 THE DEFECT IT EXPOSED: on those inch pages the panel named DIN 6325, ISO 8734 and ISO 2338 —
 * three METRIC standards, none of which could apply — and framed the withhold as caution
 * ("I'm not choosing one for you"), implying a number exists that we are holding back.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */
describe("no standard cited: the message must fit the page's unit system", () => {
  const inchNoSpec: SpecRow[] = [
    ["Pin Type", "Dowel"], ["Diameter", '9/16"'], ["Length", '2"'],
    ["Diameter Tolerance", '0.0001" to 0.0003"'], ["System of Measurement", "Inch"],
  ];

  /* ⚠⚠ THESE THREE NOW READ THE WITHHELD ROW'S `title`, not the panel's prose. The v0.9.16 trim
   * removed the sentences under the table; the REASON is still generated and is still per-branch —
   * it moved onto the row it explains. So the inch/metric distinction these tests exist to protect
   * is intact and still asserted; what changed is where it is written.
   * ⛔ It is no longer visible without hovering. That is a real reduction, chosen deliberately by
   * Niv, and it is recorded here rather than papered over. */
  /* ⚠ WHERE THE REASON LIVES MOVED ON 2026-08-11, and it has now moved twice — prose under the
   * table (pre-0.9.16) → the withheld row's `title` (0.9.16) → the "nothing to add" block, on the
   * pages where the table itself is gone. **The reason has to survive every one of those moves**:
   * it is the sentence that distinguishes "no standard exists" from "we hold one source and won't
   * ship it", and that distinction is the project's honesty. This helper looks in both places so
   * the tests below assert the CONTENT, not the container. */
  const lengthReason = (): string => {
    const row = document.querySelector('tr[data-dim-key="length"]');
    if (row) return row.getAttribute("title") ?? "";
    return document.querySelector(".mtol-nothing")?.textContent ?? "";
  };

  it("an inch pin is never told about DIN 6325, ISO 8734 or ISO 2338", () => {
    open(inchNoSpec, "/98381A040/");
    const r = lengthReason();
    expect(r).toMatch(/no standard/i);
    for (const std of ["DIN 6325", "ISO 8734", "ISO 2338"]) {
      expect(r, `named ${std} on an INCH page`).not.toContain(std);
    }
  });

  it("states the withhold as the answer, not as caution", () => {
    open(inchNoSpec, "/98381A040/");
    const r = lengthReason();
    expect(r).toMatch(/no published length tolerance|metric pin standards don't apply/i);
    expect(r).not.toContain("I'm not choosing one for you");
  });

  /* The length row itself must be in INCHES. A 2" pin previously rendered `50.80` — a converted
   * nominal on a page of fractions. Same family as §0a-21, caught by the same discipline.
   *
   * ⚠⚠ THIS TEST WAS WRONG ON ITS FIRST WRITING, and the negative control is what caught it: it
   * matched the first `data-dim-key="length"` in the HTML, which is the SVG SKETCH's callout mark,
   * not the dimension row — so it passed happily with the fix reverted. The §0a-15 shape, live:
   * a test satisfied by the wrong element proves nothing. It now anchors on `mtol-limits` and
   * asserts the inch nominal POSITIVELY rather than asserting the mm one is absent. */
  /* ⚠⚠ THE UNIT INVARIANT OUTLIVED THE ROW IT WAS WRITTEN AGAINST. On this page the length row is
   * gone — nothing to add — so there is no nominal to check the unit of. What must still hold, and
   * is the real defect class (§0a-21: `Length 11.11` mm under an inch header), is that **no
   * converted millimetre value leaks onto an inch page anywhere in the panel.**
   * ⛔ Asserted negatively AND with a positive anchor, so it cannot pass on an empty panel. */
  it("never leaks a converted millimetre value onto an inch page", () => {
    open(inchNoSpec, "/98381A040/");
    const panel = document.getElementById("mtol-out")!.textContent ?? "";
    expect(panel.trim().length, "an empty panel would pass this vacuously").toBeGreaterThan(40);
    expect(panel).not.toContain("50.8");    // 2" converted to millimetres
    expect(panel).not.toMatch(/\bmm\b/);    // no millimetre unit at all on an inch page
  });

  /* ⭐ NEGATIVE CONTROL: the METRIC branch still names all three, because on a metric page they
   * genuinely are the candidates and they genuinely disagree in shape. Same move as above — the
   * reason is on the row now, so that is where the three names are checked. */
  it("a metric pin with no standard still gets all three named", () => {
    open(dowel([["Length", "20 mm"], ["System of Measurement", "Metric"]]));
    const r = lengthReason();
    for (const std of ["DIN 6325", "ISO 8734", "ISO 2338"]) expect(r).toContain(std);
  });
});

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * ⭐⭐ THE UNIT RULE — stated by Niv 2026-08-09, on `98381A534`:
 *
 *   *"this page is in inches for all sizes why do give tolerances in mm? we set a rule tolerance
 *    numbers according to the product units, when metric use mm, when inch use inch."*
 *
 * The ISO 286 engine is metric internally and stays that way — IT grades are defined on millimetre
 * diameter steps. What changed is that computing IN millimetres no longer means ANSWERING in them.
 *
 * 🐞 What it looked like: an inch dowel page printed `Ø6.35 mm` above `Upper µm / Lower µm /
 * Limits mm`, directly beneath a length row correctly in inches — and, if the user picked a fit
 * class, a table with a MILLIMETRE diameter row and an INCH length row. That mixed-unit shape is
 * what §0a-21 shipped a wrong number for.
 * ⚠ Found by LOOKING. Nothing in the suite asserted a unit on this path.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */
describe("tolerances are shown in the PRODUCT's units", () => {
  const inchPin: SpecRow[] = [
    ["Pin Type", "Dowel"], ["Shaft Type", "Plain"], ["Diameter", '1/4"'],
    ["Length", '1/4"'], ["Specifications Met", "ASME B18.8.2"],
    ["System of Measurement", "Inch"],
  ];
  /* ⛔ DELETED with the "Common dowel-pin fits" comparison table (v0.9.16): two tests that checked
   * its headers and values were unit-correct on inch and metric pages. The table is gone, so the
   * bug they guarded cannot occur in it. ⚠ The UNIT RULE itself is untouched and still guarded —
   * the two tests below cover it on the paths that remain. */

  /* ⭐ THE UNIT RULE ON AN INCH PAGE, now asserted on the dimension table rather than on the
   * removed comparison table. `98381A534` is the SKU Niv reported it on (§0a-36). */
  it("an inch page answers only in inches — both rows, no millimetre anywhere", () => {
    const html = open(inchPin, "/98381A534/");
    const t = text(html);
    expect(html).toContain('data-dim-key="diameter"');
    expect(html).toContain('data-dim-key="length"');
    expect(t).not.toMatch(/\bmm\b/);
    expect(t).not.toContain("6.35");        // the converted nominal nobody on that page thinks in
    expect(t).not.toContain("µm");
  });

  /* ⭐ NEGATIVE CONTROL, in the test rather than by patching: a METRIC page must be untouched.
   * A "fix" that inched everything would pass the assertion above and be just as wrong. */
  it("a metric page still answers in millimetres and µm", () => {
    const html = open(dowel([["Length", "20 mm"], ["Specifications Met", "DIN 6325-m6"]]));
    const t = text(html);
    expect(t).toContain("mm");
    expect(t).toContain("µm");
    expect(t).toContain("6.004");           // m6 @ Ø6, in millimetres
    expect(t).not.toMatch(/\bin\b|"/);
  });
});
