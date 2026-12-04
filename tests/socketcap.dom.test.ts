// @vitest-environment jsdom
/* S3/S4 — socket head cap screws in the panel.
 *
 * Two things are being pinned down here, and the second matters more than the first:
 *   1. A real ISO 4762 / ASME B18.3 socket head cap screw shows its head dimensions, with the
 *      sketch and the pitch-Ø demotion (PLAN D1).
 *   2. ⭐ Every OTHER head style is kept out. "Flat Head Socket Cap Screw" contains the words
 *      "socket" and "cap screw" but follows ISO 10642 / ASME B18.3.5, whose head is a completely
 *      different shape. `91253A312` is exactly that part AND an existing regression SKU, so this
 *      is a live trap, not a hypothetical one. Showing it ISO 4762 head numbers would be the
 *      dowel bug again: plausible, confident, wrong.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache, detectHeadStyle, specValue } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, SCREW_91253A312, SCREW_91251A242 } from "./fixtures/specTable";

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

/* ────────────────────────────────────────────────────────────────────────────────────────────
 * 🔴 THE REGRESSION THAT GATE G-S3/4 ACTUALLY FOUND (live, 2026-08-04, session 8).
 *
 * Every test below this banner existed in some form before, and all 240 of them passed, while
 * the feature did not work on a single real McMaster page. The fixtures were written from the
 * STANDARDS' vocabulary ("Specifications Met: ISO 4762", "Socket Head Cap Screw") and the
 * detection was written to match the fixtures. McMaster writes neither: its inch pages say
 * "Socket Head Screw" and cite ASTM A574, the material spec.
 *
 * ⭐ The lesson, and it is bigger than this bug: a fixture invented to satisfy the code under
 * test proves only that the code is self-consistent. These tests use a VERBATIM live capture.
 * ──────────────────────────────────────────────────────────────────────────────────────────── */
describe("🔴 real McMaster inch page (91251A242, captured live)", () => {
  it("is recognised as a socket head cap screw despite never saying so", () => {
    renderPage("/91251A242/", "Black-Oxide Alloy Steel Socket Head Screw, 10-24 Thread Size, 1/2\" Long",
      SCREW_91251A242);
    resetSpecCache();
    expect(detectHeadStyle()).toBe("socket-head-cap");
  });

  it("renders the head dimension table", () => {
    const html = open(SCREW_91251A242, "Black-Oxide Alloy Steel Socket Head Screw");
    expect(html).toContain("Head diameter");
    expect(html).toContain('data-dim-key="head-dia"');
    expect(html).toContain('data-dim-key="head-height"');
    expect(html).toContain('data-dim-key="socket-size"');
    expect(html).toContain('data-dim-key="body-dia"');
  });

  /* ⭐ THE ORACLE, live-confirmed. McMaster prints Head Diameter 5/16" (= 0.3125) and Height
   * 0.19" as bare nominals. Our ASME B18.3 #10 row's maxima are A 0.312 and H 0.190 — agreement
   * to the printed precision, on numbers McMaster never tolerances. Same class of evidence as the
   * diameter oracle that validated the dowel engine (MEMORY §0a). */
  it("agrees with the nominals McMaster prints on the same page", () => {
    const html = open(SCREW_91251A242);
    expect(html).toContain("0.3120");   // A max vs McMaster's printed 5/16" = 0.3125
    expect(html).toContain("0.1900");   // H max vs McMaster's printed 0.19"
  });

  /* Presentation call #2, closed 2026-08-05. On the live page this row read
   * "C  Hex socket  0.1560  +0 / +0  0.1560–0.1560" — honest data that looks exactly like a
   * rendering failure. It is the real page, not a synthetic spec, that has to come out right. */
  /* ⭐ Session 40: J is no longer a bare nominal. B18.3's head table gives the KEY size (5/32 here);
   * its socket table tolerances the socket width for that key, 0.1562–0.1587 (amesweb + torqbolt,
   * hexSocket.ts). The "nominal only" row this test used to pin was a gap, not the standard. */
  it("renders the socket size J as B18.3's socket-width band, never 0.1560–0.1560", () => {
    const html = open(SCREW_91251A242);
    expect(html).toContain('data-dim-key="socket-size"');
    const jBand = /<tr data-dim-key="socket-size"[\s\S]*?<\/tr>/.exec(html)![0].replace(/<[^>]+>/g, " ");
    expect(jBand).toContain("0.1562–0.1587");
    expect(jBand).not.toContain("nominal only");
    expect(html).not.toContain("0.1560–0.1560");
    expect(html).not.toContain("+0 / +0");
    /* Still sourced, so it must not be greyed as withheld the way an unsourced length is.
     * ⚠ SCOPED TO THE J ROW, 2026-08-07. This used to scan the whole panel, which made it fail
     * the moment a DIFFERENT row was legitimately withheld (the body-diameter gate, §0a-22) —
     * a false alarm about J caused by a change that had nothing to do with J. The claim was
     * always about this one row; the assertion just wasn't. Same shape as the across-flats
     * scoping note in hexbolt.dom.test.ts, and the §0a-15 lesson in general. */
    const jRow = /<tr data-dim-key="socket-size"[\s\S]*?<\/tr>/.exec(html)![0];
    expect(jRow).not.toContain("mtol-nospec");
    expect(jRow).not.toContain("mtol-dim-withheld");
  });

  /* ⭐⭐ THE BODY-DIAMETER GATE REACHES THIS FAMILY TOO (§0a-22), and that is the whole point of
   * it. `91251A242` — the verbatim live capture that CLOSED Gate G-S3/4 — is itself
   * `Threading: Fully Threaded`, so the socket-head panel had been quoting a body diameter for a
   * screw with no body, on a page we had called verified. The defect was found on a HEX page.
   * ⚠ A guard scoped to the family that exposed it would have left this one wrong — the §0a-13
   * lesson, seventh instance. Enumerate every family that renders the dimension, right then. */
  it("⛔ WITHHOLDS body diameter on this FULLY THREADED live capture", () => {
    const html = open(SCREW_91251A242);
    const bodyRow = /<tr data-dim-key="body-dia"[\s\S]*?<\/tr>/.exec(html)![0];
    expect(bodyRow).toContain("mtol-dim-withheld");
    expect(bodyRow).toContain("mtol-nospec");
    expect(bodyRow).not.toContain("0.1840");   // D min — the number we used to assert
    // ⚠ ...and the other three rows must be untouched. A gate that blanks the table is not a fix.
    expect(html).toContain("0.3030–0.3120");   // head diameter, unaffected
    expect(html).toContain("0.1850–0.1900");   // head height, unaffected
  });

  /* ⭐ SESSION 13 (§0a-23) — the withheld row must explain THIS family's standard, not another's.
   * Before this, every family got one sentence quoting ASME B18.2.1's min-pitch-Ø rule, so a
   * reader of an ASME B18.3 page was told a rule from a standard their part is not sold to.
   * ⚠ The `not.toContain` is the load-bearing half: it is what fails on the old single text.
   * Asserted on the ROW, not the panel — the pitch-Ø block legitimately prints pitch diameters
   * elsewhere (the §0a-22 lesson about assertions that catch the explanation instead of the data). */
  it("⛔ explains the withheld body diameter using ASME B18.3's OWN rule, not B18.2.1's", () => {
    const html = open(SCREW_91251A242);
    const bodyRow = /<tr data-dim-key="body-dia"[\s\S]*?<\/tr>/.exec(html)![0];
    expect(bodyRow).toContain("NOT THREADED TO THE HEAD");   // B18.3 Table 1, note (14)
    expect(bodyRow).toContain("Table 2");                    // the threaded-to-head fillet table
    expect(bodyRow).not.toContain("MINIMUM PITCH DIAMETER");  // ⭐ B18.2.1's rule must NOT appear
    expect(bodyRow).not.toContain("0.2127");
  });

  it("shows the NEW length row too — #10 x 1/2\" -> 0 to -0.03\"", () => {
    const html = open(SCREW_91251A242);
    expect(html).toContain('data-dim-key="length"');
    expect(html).toContain("0.4700");
    expect(html).toContain("0.5000");
  });

  /* The size lives in a GROUP: "Thread" header + indented "Size | 10-24". A flat
   * `["Thread Size", ...]` row — which is what the old fixtures used — is not what McMaster
   * serves, and the group-key path is the only reason this resolves at all. */
  it("resolves the thread size out of the indented Thread group", () => {
    renderPage("/x/", "Socket Head Screw", SCREW_91251A242);
    resetSpecCache();
    expect(specValue("Thread Size")).toBe("10-24");
  });
});

describe("detectHeadStyle", () => {
  /* ⚠ The new McMaster-vocabulary rule must not swallow LOW-head socket cap screws: ISO 7984 /
   * DIN 6912 have a different head table entirely, and McMaster distinguishes them in exactly
   * this field. This is the same trap `detectHeadStyle` exists for, one family over. */
  it("REJECTS a LOW-profile socket head cap screw", () => {
    renderPage("/low/", "Low-Profile Socket Head Screw", [
      ["Socket Head Profile", "Low"],
      ["Fastener Head Type", "Socket"],
      ["Thread", ""], ["Size", "10-24", true],
      ["Specifications Met", "ASTM A574"],
    ]);
    resetSpecCache();
    expect(detectHeadStyle()).toBeNull();
  });

  it("REJECTS a socket head type with no profile field at all", () => {
    /* Absence of McMaster's own field is not evidence of a standard head — fall through. */
    renderPage("/nop/", "Socket Screw", [
      ["Fastener Head Type", "Socket"],
      ["Thread", ""], ["Size", "10-24", true],
      ["Specifications Met", "ASTM A574"],
    ]);
    resetSpecCache();
    expect(detectHeadStyle()).toBeNull();
  });

  it("identifies an ISO 4762 socket head cap screw", () => {
    renderPage("/a/", "Socket Head Cap Screw", [["Thread Size", "M6"], ["Specifications Met", "ISO 4762"]]);
    resetSpecCache();
    expect(detectHeadStyle()).toBe("socket-head-cap");
  });

  it("identifies DIN 912 as the same part", () => {
    renderPage("/b/", "Screw", [["Thread Size", "M6"], ["Specifications Met", "DIN 912"]]);
    resetSpecCache();
    expect(detectHeadStyle()).toBe("socket-head-cap");
  });

  /* ⭐ The exclusions. Each of these is a different standard with a different head table. */
  it("REJECTS a flat head socket cap screw (ISO 10642, not ISO 4762)", () => {
    renderPage("/c/", "Flat Head Socket Cap Screw",
      [["Thread Size", "M6"], ["Specifications Met", "ISO 10642"]]);
    resetSpecCache();
    expect(detectHeadStyle()).toBeNull();
  });

  it("REJECTS a button head socket cap screw (ISO 7380)", () => {
    renderPage("/d/", "Button Head Socket Cap Screw",
      [["Thread Size", "M6"], ["Specifications Met", "ISO 7380"]]);
    resetSpecCache();
    expect(detectHeadStyle()).toBeNull();
  });

  it("REJECTS a shoulder screw even when it cites ISO 4762 material specs", () => {
    renderPage("/e/", "Shoulder Screw", [["Thread Size", "M6"], ["Specifications Met", "ISO 7379"]]);
    resetSpecCache();
    expect(detectHeadStyle()).toBeNull();
  });

  it("REJECTS the real 91253A312 capture — it is a FLAT head", () => {
    renderPage("/91253A312/", "Flat Head Screw", SCREW_91253A312);
    resetSpecCache();
    expect(detectHeadStyle()).toBeNull();
  });
});

describe("metric ISO 4762 renders head dimensions", () => {
  it("M6: four callouts, the sketch, and real values", () => {
    const out = open([["Thread Size", "M6"], ["Specifications Met", "ISO 4762"]]);
    expect(out).toContain("Head tolerances");
    for (const k of ["head-dia", "head-height", "socket-size", "body-dia"]) {
      expect(out).toContain('data-dim-key="' + k + '"');
    }
    expect(out).toContain("mtol-sketch");
    expect(out).toContain("9.78");    // dk min
    expect(out).toContain("10.22");   // dk max, knurled
  });

  it("quotes the KNURLED head max, because that is what a counterbore must clear", () => {
    const out = open([["Thread Size", "M6"], ["Specifications Met", "ISO 4762"]]);
    expect(out).toContain("knurled");
    expect(out).toContain("10.22");
  });

  it("caveats the sizes where the 1997 and 2004 revisions disagree on the socket", () => {
    const out = open([["Thread Size", "M2.5"], ["Specifications Met", "ISO 4762"]]);
    expect(out).toContain("1997");
    expect(out).toContain("2004");
  });

  it("says nothing extra for a size outside the standard", () => {
    const out = open([["Thread Size", "M7"], ["Specifications Met", "ISO 4762"]]);
    expect(out).not.toContain("Head tolerances");
  });
});

describe("inch ASME B18.3", () => {
  it('1/4"-20 renders inch head dimensions', () => {
    const out = open([["Thread Size", '1/4"-20'], ["Specifications Met", "ASME B18.3"]],
      "Socket Head Cap Screw");
    expect(out).toContain("Head tolerances");
    expect(out).toContain("0.375");   // A max
    expect(out).toContain("0.365");   // A min
    expect(out).toContain('data-dim-key="socket-size"');
  });

  it("WITHHOLDS a single-sourced row (9/16) and says why", () => {
    const out = open([["Thread Size", '9/16"-12'], ["Specifications Met", "ASME B18.3"]],
      "Socket Head Cap Screw");
    expect(out).toContain("one of my two sources");
    expect(out).not.toContain('data-dim-key="head-dia"');
  });
});

/* PLAN D1 — the reframe landing in the UI. */
describe("pitch Ø is demoted once real dimensions exist", () => {
  it("collapses the thread block behind a disclosure when head dims are shown", () => {
    const out = open([["Thread Size", "M6"], ["Specifications Met", "ISO 4762"]]);
    expect(out).toContain("mtol-adv");
    expect(out).toContain("Thread fit — advanced");
    // The head dimensions must come FIRST — that is the whole point of the demotion.
    expect(out.indexOf("Head tolerances")).toBeLessThan(out.indexOf("mtol-adv"));
  });

  /* Flipped in 0.9.60 (Niv, 2026-10-19): pitch Ø never leads, even with no dimensions to show —
   * the family headline does, and pitch Ø stays collapsed. See tests/pitchHeadline.dom.test.ts. */
  it("with no dimensions to show, a family headline leads and pitch Ø still collapses", () => {
    const out = open([["Thread Size", "M6"], ["Specifications Met", "ISO 10642"]],
      "Flat Head Socket Cap Screw");
    expect(out).toContain("mtol-adv");
    expect(out.indexOf("dimensions — not covered yet")).toBeGreaterThan(-1);
    expect(out.indexOf("dimensions — not covered yet")).toBeLessThan(out.indexOf("mtol-adv"));
  });
});
