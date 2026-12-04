// @vitest-environment jsdom
/*
 * The tapped hole of a DIN 7979D pull-out dowel — Niv's request of 2026-09-16, on `97355A571`:
 * *"the sketch is great but the bore length and it tolerance missing."*
 *
 * ⚠⚠ HALF THAT REQUEST CANNOT BE SERVED, AND THE TESTS BELOW PIN THE REFUSAL AS HARD AS THE SERVE.
 * There is no bore length TOLERANCE in DIN 7979: `t2` is tabulated as a minimum with no upper
 * limit, and `t1`/`d3`/`t3` carry no tolerance at all. Quoting a ± would be inventing one.
 *
 * ⛔ AND THE NUMBERS ARE DIN 7979'S, NOT ISO 8735'S. Both standards tabulate this hole and they
 * DISAGREE — at d1 = 16, DIN gives t1 = 12 / t2 min = 20 and ISO gives t1 = 16 / t2 min = 25.
 * v0.9.36 shipped a regression by reaching for the ISO where the page cites the DIN; these tests
 * exist so that cannot happen again on this dimension.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { din7979Bore, DIN7979_MIN_DIA, DIN7979_MAX_DIA } from "../src/engines/din7979";
import { renderPage, type SpecRow } from "./fixtures/specTable";
import { DOWEL_PULLOUT_97355A571, DOWEL_PULLOUT_98432A286 } from "./fixtures/specTable";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true, get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});
beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = ""; });

function open(rows: SpecRow[], title = "Pull-Out Dowel Pin", path = "/x/"): string {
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

describe("DIN 7979 Table 1 — the tapped-hole engine", () => {
  /* ⭐⭐ THE ORACLE, and it is McMaster's own printed Thread Size on both live SKUs (§0a-37).
   * This is the one column of the table we can check against data we did not write, and it is what
   * licenses the three columns we cannot. */
  it("matches the thread McMaster prints on both live pull-out SKUs", () => {
    expect(din7979Bore(16)!.thread).toBe("M8");   // 97355A571 prints "M8 x 1.25 mm"
    expect(din7979Bore(8)!.thread).toBe("M5");    // 98432A286 prints "M5 x 0.8 mm"
  });

  it("gives the Ø16 row as the standard tabulates it", () => {
    const b = din7979Bore(16)!;
    expect(b).toMatchObject({
      d1: 16, thread: "M8", drillDiaMm: 8.4,
      threadDepthMm: 12, drilledDepthMinMm: 20, chamferMm: 1.5,
    });
  });

  /* ⛔ NOT ISO 8735's ROW. At d1 = 16 the ISO gives t1 = 16 and t2 min = 25. If either of those
   * ever appears here, the v0.9.36 mistake has been made again on a different dimension. */
  it("is not ISO 8735's row", () => {
    const b = din7979Bore(16)!;
    expect(b.threadDepthMm).not.toBe(16);
    expect(b.drilledDepthMinMm).not.toBe(25);
  });

  /* ⛔ NO INTERPOLATION. The table is discrete and a made-up hole depth is a number a buyer drills
   * to. 18 mm sits between the tabulated 16 and 20 and must return nothing at all. */
  it("refuses an untabulated diameter instead of interpolating", () => {
    expect(din7979Bore(18)).toBeNull();
    expect(din7979Bore(DIN7979_MIN_DIA - 1)).toBeNull();
    expect(din7979Bore(DIN7979_MAX_DIA + 1)).toBeNull();
    expect(din7979Bore(NaN)).toBeNull();
  });

  it("covers both ends of the table", () => {
    expect(din7979Bore(DIN7979_MIN_DIA)!.thread).toBe("M4");
    expect(din7979Bore(DIN7979_MAX_DIA)!.thread).toBe("M42");
  });
});

describe("97355A571 — the bore on the live page", () => {
  it("shows all four dimensions McMaster omits", () => {
    const t = text(open(DOWEL_PULLOUT_97355A571));
    expect(t).toMatch(/Tapped hole — not on the page/);
    expect(t).toMatch(/8\.4 mm/);   // d₃ drill diameter
    expect(t).toMatch(/12 mm/);     // t₁ thread depth
    expect(t).toMatch(/20 mm/);     // t₂ drilled depth
    expect(t).toMatch(/1\.5 mm/);   // t₃ countersink
  });

  /* ⚠ THE WORD "min." IS LOAD-BEARING. `t₂ = 20` and `t₂ ≥ 20` are different engineering claims,
   * and the whole reason this block does not go through renderDimensions() is that the dimensions
   * table has no way to say the second one. */
  it("marks the drilled depth as a minimum", () => {
    const t = text(open(DOWEL_PULLOUT_97355A571));
    expect(t).toMatch(/20 mm min\./);
  });

  it("says plainly that no tolerance is quoted, and why", () => {
    const t = text(open(DOWEL_PULLOUT_97355A571));
    expect(t).toMatch(/No tolerance is quoted because the standard states none/i);
    expect(t).toMatch(/DIN 7168/);
  });

  /* ⛔ A ± ON ANY BORE DIMENSION WOULD BE INVENTED. The panel must not print a tolerance cell for
   * these, and must not silently render them as a zero-width band. */
  it("never prints a ± or a limits band for a bore dimension", () => {
    const html = open(DOWEL_PULLOUT_97355A571);
    const bore = html.slice(html.indexOf("Tapped hole"));
    expect(bore).not.toMatch(/±/);
    expect(bore).not.toMatch(/\+0 \/ [+-]0/);
    expect(bore).not.toMatch(/19\.\d|20\.\d–|11\.\d–12/);
  });

  it("credits DIN 7979 and says the ISO differs", () => {
    const t = text(open(DOWEL_PULLOUT_97355A571));
    expect(t).toMatch(/DIN 7979 Table 1/);
    expect(t).toMatch(/ISO 8735 tabulates the same hole and gives different depths/i);
  });
});

describe("98432A286 — the Ø8 vented pull-out", () => {
  it("shows its own row, not Ø16's", () => {
    const t = text(open(DOWEL_PULLOUT_98432A286, "Vented Pull-Out Dowel Pin"));
    expect(t).toMatch(/5\.3 mm/);   // d₃ at Ø8
    expect(t).toMatch(/12 mm min\./); // t₂ min at Ø8
    expect(t).not.toMatch(/8\.4 mm/); // Ø16's drill diameter must not leak in
  });
});

describe("the bore block is additive and does not leak", () => {
  /* ⭐ Same discipline as the thread section it sits beside: a pin that is not a DIN 7979D pull-out
   * must be byte-for-byte unaffected. */
  it("renders nothing when the page cites a different standard", () => {
    const rows = DOWEL_PULLOUT_97355A571.map(
      (r): SpecRow => (r[0] === "Specifications Met" ? [r[0], "ISO 8734"] : r));
    const t = text(open(rows));
    expect(t).not.toMatch(/Tapped hole/);
  });

  it("renders nothing on a pin with no tapped hole", () => {
    const rows = DOWEL_PULLOUT_97355A571
      .filter((r) => r[0] !== "Thread Size" && r[0] !== "Removal Method")
      .map((r): SpecRow => (r[0] === "Fastener Head Type" ? [r[0], "Plain"] : r));
    const t = text(open(rows));
    expect(t).not.toMatch(/Tapped hole/);
  });
});
