// @vitest-environment jsdom
/* ⚠⚠ THE m6 DEFAULT vs THE UNDERSIZED DOWEL PIN — the §0b bug's last live hiding place.
 *
 * Written 2026-08-10 (session 17) BEFORE the `Undersized Dowel Pins` leaf was captured, because
 * the defect does not need that capture to exist:
 *
 *   `detectIsDowelPin()` gates the m6 default so a LINEAR SHAFT cannot inherit a dowel convention
 *   (that was the 2026-08-08 fix). An UNDERSIZED dowel pin walks straight through that gate — it
 *   IS a dowel pin. m6 is a PLUS deviation; an undersized pin is a MINUS one. So on a page that
 *   cites no ISO 286 class and prints no numeric tolerance, the panel computed an INTERFERENCE
 *   fit for a CLEARANCE part: v0.6.1 in its original form, wrong in DIRECTION.
 *
 * ⭐ Why it was invisible: every undersized page this project holds prints its own
 * `Diameter Tolerance`, so the `assumed && shown` branch deferred to McMaster and the bug never
 * rendered. The fixture below is that same pin WITHOUT the printed row — the state the suite had
 * never asserted, which is precisely the "silence" failure mode MEMORY.md warns about.
 *
 * ⭐ The guard is deliberately VALUE-AGNOSTIC (`!== Standard`): the leaf's real `Tolerance Rating`
 * vocabulary is not captured yet, and inventing the list would be the same class of error as
 * inventing a tolerance. An unseen value must widen the withhold, never the guess. */
import { describe, it, expect, beforeEach } from "vitest";
import {
  resetSpecCache, detectToleranceRating, detectNonStandardToleranceRating, detectIsDowelPin,
  detectShownTolerance,
} from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, DOWEL_98105A077, type SpecRow } from "./fixtures/specTable";

// jsdom doesn't implement innerText; shim it to textContent.
Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = ""; });

function open(path: string, title: string, rows: SpecRow[]): string {
  renderPage(path, title, rows);
  resetSpecCache();
  buildPanel();
  return document.getElementById("mtol-out")!.innerHTML;
}

/* ⚠ CONSTRUCTED, NOT CAPTURED — and it must stay labelled as such. It is `98105A077`'s real shape
 * with the `Diameter Tolerance` row REMOVED, to reach the branch no captured page reaches. The
 * `Tolerance Rating` value is the one word McMaster's own filter panel uses for this leaf; when the
 * category page arrives, the real vocabulary replaces it — the guard does not depend on the word. */
const UNDERSIZED_NO_PRINTED_TOL: SpecRow[] = [
  ["Tolerance Rating", "Undersized"],
  ["Pin Type", "Dowel"],
  ["Fastener Head Type", "Plain"],
  ["Material", "Alloy Steel"],
  ["Diameter", "6 mm"],
  ["Length", "20 mm"],
];

describe("detectToleranceRating — McMaster's classification field, read verbatim", () => {
  it("reads the row when present", () => {
    renderPage("/u1/", "Undersized Dowel Pin", UNDERSIZED_NO_PRINTED_TOL);
    resetSpecCache();
    expect(detectToleranceRating()).toBe("Undersized");
  });

  it("returns null when the page has no such row", () => {
    renderPage("/u2/", "Dowel Pin", [["Pin Type", "Dowel"], ["Diameter", "6 mm"]]);
    resetSpecCache();
    expect(detectToleranceRating()).toBeNull();
  });

  it("is NOT a printed tolerance — it carries no number", () => {
    renderPage("/u3/", "Undersized Dowel Pin", UNDERSIZED_NO_PRINTED_TOL);
    resetSpecCache();
    expect(detectShownTolerance()).toBeNull();
  });

  it("`Standard` is the trusted value and reports as such", () => {
    renderPage("/u4/", "Dowel Pin",
      [["Tolerance Rating", "Standard"], ["Pin Type", "Dowel"], ["Diameter", "6 mm"]]);
    resetSpecCache();
    expect(detectToleranceRating()).toBe("Standard");
    expect(detectNonStandardToleranceRating()).toBeNull();
  });

  it("anything else is untrusted, including a value we have never seen", () => {
    for (const v of ["Undersized", "Oversized", "Precision", "Metric Standard", "Class 2"]) {
      resetSpecCache();
      renderPage("/u5/", "Dowel Pin",
        [["Tolerance Rating", v], ["Pin Type", "Dowel"], ["Diameter", "6 mm"]]);
      resetSpecCache();
      expect(detectNonStandardToleranceRating()).toBe(v);
    }
  });

  it("does not trip over case or surrounding whitespace on the trusted value", () => {
    renderPage("/u6/", "Dowel Pin",
      [["Tolerance Rating", "  standard "], ["Pin Type", "Dowel"], ["Diameter", "6 mm"]]);
    resetSpecCache();
    expect(detectNonStandardToleranceRating()).toBeNull();
  });
});

describe("THE DEFECT: an undersized dowel pin must never be given the m6 default", () => {
  it("no class, no printed tolerance, rated Undersized: withholds instead of computing m6", () => {
    const out = open("/u7/", "Undersized Dowel Pin, 6 mm", UNDERSIZED_NO_PRINTED_TOL);

    // The v0.6.1 symptom in its original direction: a PLUS deviation on a MINUS part.
    // m6 at Ø6 mm is +12/+4 µm -> 6.004–6.012. None of it may appear.
    expect(out).not.toContain("6.012");
    expect(out).not.toContain("6.004");
    expect(out).not.toMatch(/assuming <b>m6/);
    expect(out).not.toContain("Max Ø");

    // And it must SAY something — a silent panel hides from the user and the suite alike.
    expect(out).toContain("Which fit class?");
    expect(out).toContain("Undersized");
    expect(out).toMatch(/wrong direction/);
  });

  it("it still passes the dowel-pin gate — which is exactly why the old guard missed it", () => {
    renderPage("/u8/", "Undersized Dowel Pin, 6 mm", UNDERSIZED_NO_PRINTED_TOL);
    resetSpecCache();
    expect(detectIsDowelPin()).toBe(true);       // the 2026-08-08 shaft guard does NOT fire here
    expect(detectNonStandardToleranceRating()).toBe("Undersized");   // this one does
  });

  /* ⚠ The two controls below asserted the "assuming m6" banner, which the v0.9.16 panel trim
   * removed. The guard's job was never to produce that sentence — it was to stop the NUMBER — so
   * they now assert the number, which is what actually distinguishes fired from not-fired. */
  it("NEGATIVE CONTROL — rated Standard, same page otherwise: still computes m6", () => {
    const rows: SpecRow[] = UNDERSIZED_NO_PRINTED_TOL.map(
      (r) => (r[0] === "Tolerance Rating" ? ["Tolerance Rating", "Standard"] : r) as SpecRow);
    const out = open("/u9/", "Dowel Pin, 6 mm", rows);
    expect(out).toContain("6.012");              // m6 @ Ø6 -> +4/+12 µm
    expect(out).toContain("6.004");
    expect(out).not.toContain("Which fit class?");
  });

  it("NEGATIVE CONTROL — no Tolerance Rating row at all: unchanged behaviour", () => {
    const out = open("/u10/", "Dowel Pin, 6 mm",
      [["Pin Type", "Dowel"], ["Diameter", "6 mm"], ["Specifications Met", "ISO 2338"]]);
    expect(out).toContain("6.012");
    expect(out).not.toContain("Which fit class?");
  });

  /* ⚠⚠ THIS TEST'S CLAIM WAS OVERTURNED BY NIV ON 2026-08-11, and it is worth being precise about
   * what changed and what did not.
   *
   * It used to assert that McMaster's printed number "wins over the withhold", on the reasoning
   * that *"the deferral is the better answer: it gives the buyer a number."* ⇒ **The buyer already
   * had that number — it is printed on the page we are sitting on top of.** Niv, of `98385A120`:
   * *"if we don't have any added value to a page like this one we shouldn't show any data."*
   * ⇒ So the deferral still wins over GUESSING (that part was always right, and is asserted below);
   * it just isn't worth drawing a panel for when it is the only thing we would draw.
   * 📌 What is untouched: the moment a page cites a standard, the length becomes a real computed
   * row, and then the panel renders both — that is the 31 `ASME B18.8.2` rows of this leaf. */
  it("defers to McMaster rather than guessing — and then adds nothing, because it has nothing", () => {
    const out = open("/98105A077/", "Undersized Steel Dowel Pin", DOWEL_98105A077);
    expect(out).toContain("mtol-nothing");
    expect(out).not.toContain("Which fit class?");   // the guard did NOT demote it to 'pick a class'
    expect(out).not.toMatch(/\bm6\b/);
    expect(out).not.toContain("0.0623–0.0625");      // the page's own number, left on the page
  });

  /* ⛔ DELETED with the Fit class dropdown (v0.9.16): "a user's explicit class overrides the
   * withhold". The property still holds in the logic — `state.dowelClass` is read first by
   * `effectiveDowelClass()` — but nothing in the UI can set it any more, so there is no way to
   * exercise it through the panel. See the note in `dowel.dom.test.ts` for the full list of
   * behaviours that lost their control. */

  it("the rating value is escaped at the sink — page text must not break the markup", () => {
    // Same lesson as escAttr() in dimensions.ts: an inch value carries a `"`.
    const out = open("/u12/", "Dowel Pin, 6 mm", [
      ["Tolerance Rating", 'Undersized 0.0002" <b>'],
      ["Pin Type", "Dowel"], ["Diameter", "6 mm"],
    ]);
    expect(out).toContain("Which fit class?");
    expect(out).toContain("&lt;b&gt;");
    expect(out).not.toContain('Undersized 0.0002" <b>');
  });
});
