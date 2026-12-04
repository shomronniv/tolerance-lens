// @vitest-environment jsdom
/*
 * 🔴 CLASSES B & D — a CITED length standard the list didn't recognise must never be reported as
 * "no standard named." `SCREENSHOT_AUDIT_v0.9.24.md`.
 *
 *   B. GROOVED pins (ISO 8739–8747): McMaster prints their diameter tolerances, so the panel
 *      collapses to "nothing to add" — but the reason must name the grooved standard, not claim the
 *      page names none, and must not cite the irrelevant plain-dowel standards (DIN 6325 / ISO 8734 /
 *      ISO 2338). Live on 98400A722 (ISO 8745) and 5429N113 (ISO 8740).
 *   D. DIN 7979D PULL-OUT pins: the class (m6) is cited so the DIAMETER computes, but the LENGTH
 *      follows DIN 7979D, which is single-sourced (DATA.md) and must be NAMED and WITHHELD — the
 *      same discipline as DIN 7 / ASME-inch — not shown as "no standard named." Live on 97355A571
 *      and 98432A286.
 *
 * The through-line, and the reason both are in one file: naming a standard the page does not carry
 * (or denying one it does) is the `Mil. Spec.` bug's shape — a false statement about the page.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache, detectDowelLengthStandard } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";
import {
  DOWEL_GROOVED_98400A722, DOWEL_GROOVED_5429N113,
  DOWEL_PULLOUT_97355A571, DOWEL_PULLOUT_98432A286,
  DOWEL_GROOVED_5429N116, DOWEL_GROOVED_5429N116_TITLE,
} from "./fixtures/specTable";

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
/* Visible text PLUS every row `title` — the v0.9.16 panel trim moved a withheld row's reason into
 * its `title` (reachable on hover), so a reason on a table row is not in `textContent`. Mirrors the
 * pattern in noSpec.dom.test.ts. Must be read from the live #mtol-out after open(). */
const withTitles = (): string => {
  const out = document.getElementById("mtol-out")!;
  const titles = [...out.querySelectorAll("[title]")].map((el) => el.getAttribute("title") || "");
  return (text(out.innerHTML) + " " + titles.join(" ")).replace(/\s+/g, " ").trim();
};

/* The false message that must never appear on ANY of these — the plain-dowel length standards, and
 * the two sentences that denied the cited standard. `t` is visible text + row titles (withTitles). */
function assertNoFalseNoStandardMessage(t: string): void {
  expect(t, "cited the irrelevant plain-dowel standards").not.toMatch(/DIN 6325/i);
  expect(t, "cited js14, a plain-dowel rule").not.toMatch(/js14/i);
  expect(t, "denied a standard the page actually names")
    .not.toMatch(/doesn'?t name a standard for the pin'?s length/i);
  expect(t, "denied a standard the page actually names")
    .not.toMatch(/names no standard for this pin/i);
}

describe("detectDowelLengthStandard recognises the new families", () => {
  const page = (spec: string): void => {
    renderPage("/x/", "Dowel Pin", [["Pin Type", "Dowel"], ["Specifications Met", spec]]);
    resetSpecCache();
  };
  it("ISO 8745 → grooved", () => { page("ISO 8745"); expect(detectDowelLengthStandard()).toBe("grooved"); });
  it("ISO 8740 → grooved", () => { page("ISO 8740"); expect(detectDowelLengthStandard()).toBe("grooved"); });
  it("ISO 8739 → grooved (family floor)", () => { page("ISO 8739"); expect(detectDowelLengthStandard()).toBe("grooved"); });
  it("DIN 7979D → din7979, NOT din7", () => {
    page("DIN 7979D-m6");
    expect(detectDowelLengthStandard()).toBe("din7979");
  });
  it("ISO 8734 is still ISO 8734, not swept into grooved", () => {
    page("ISO 8734"); expect(detectDowelLengthStandard()).toBe("iso8734");
  });
});

describe("Class B: grooved pins name their own standard", () => {
  const CASES: ReadonlyArray<readonly [string, SpecRow[], RegExp]> = [
    ["98400A722 — ISO 8745 half-grooved", DOWEL_GROOVED_98400A722, /ISO 8745/],
    ["5429N113 — ISO 8740 full-grooved", DOWEL_GROOVED_5429N113, /ISO 8740/],
  ];
  for (const [label, rows, named] of CASES) {
    it(`${label}: names the grooved standard, calls it grooved`, () => {
      open(rows, "Grooved Dowel Pin");
      const t = withTitles();
      expect(t, "did not name the grooved standard the page cites").toMatch(named);
      expect(t, "did not identify the pin as grooved").toMatch(/grooved/i);
    });
    it(`${label}: no false "no standard" length message`, () => {
      open(rows, "Grooved Dowel Pin");
      assertNoFalseNoStandardMessage(withTitles());
    });
    it(`${label}: still collapses to "nothing to add" (McMaster prints the diameter)`, () => {
      // The diameter defers to McMaster and the length is withheld → the nothing-to-add block.
      expect(open(rows, "Grooved Dowel Pin")).toContain("mtol-nospec");
    });
  }
});

describe("Class D: DIN 7979D pull-out pins", () => {
  const CASES: ReadonlyArray<readonly [string, SpecRow[], string, string]> = [
    ["97355A571 — 16 mm", DOWEL_PULLOUT_97355A571, "16.007", "16.018"],
    ["98432A286 — 8 mm vented", DOWEL_PULLOUT_98432A286, "8.006", "8.015"],
  ];
  for (const [label, rows, lo, hi] of CASES) {
    it(`${label}: length names DIN 7979D and withholds (single-sourced)`, () => {
      open(rows, "Pull-Out Dowel Pin");
      expect(withTitles(), "did not name DIN 7979D as the length authority").toMatch(/DIN 7979D/);
    });
    it(`${label}: no false "no standard" length message`, () => {
      open(rows, "Pull-Out Dowel Pin");
      assertNoFalseNoStandardMessage(withTitles());
    });
    it(`${label}: diameter still computes from the cited m6`, () => {
      const t = text(open(rows, "Pull-Out Dowel Pin"));
      expect(t, "the m6 diameter limits are gone").toContain(lo);
      expect(t, "the m6 diameter limits are gone").toContain(hi);
    });
  }
});

/* ── 5429N116, the page Niv has now sent across three versions ───────────────────────────────────
 *
 * 🔴 WHAT HE SAW ON 0.9.34, and what this locks shut. The panel read:
 *   "This page cites ISO 8744, and McMaster prints the tolerance it has — so EVERY NUMBER THIS
 *    PANEL COULD SHOW IS ALREADY ON THE PAGE."
 *   "…a grooved pin's length tolerance isn't a table I hold, so there's nothing to add for it."
 * The headline claims the page is complete; the line under it says a number is missing and we do
 * not hold it. Fixed in v0.9.35 by making the headline ask whether the "nothing" is an ECHO or a
 * DEBT, but that fix's first test was SYNTHETIC — the MS16555 page with its Mil. Spec. swapped out.
 * ⭐ This is the real page, with its real grouped-diameter shape, transcribed from the screenshot.
 * A synthetic page and a live one disagreeing is exactly how v0.9.27 shipped green and broken. */
describe("5429N116 — ISO 8744 fully grooved, the live page", () => {
  /* ⚠ THIS BLOCK FLIPPED THE SAME DAY IT WAS WRITTEN, and the history is the useful part.
   * Written 2026-09-16 to pin that the page stops CONTRADICTING itself while still withholding the
   * length. Hours later Niv supplied ISO 8744:1997 and the length became servable, so the withhold
   * assertions below were inverted — deliberately, against the standard, not to make a suite green.
   * The headline assertion is untouched and still passes: a served page never claimed completeness. */
  it("no longer claims every number is already on the page", () => {
    const t = text(open(DOWEL_GROOVED_5429N116, DOWEL_GROOVED_5429N116_TITLE, "/5429N116/"));
    expect(t).not.toMatch(/every number this panel could show is already on the page/i);
  });

  it("still names ISO 8744, and does not deny the citation", () => {
    const t = text(open(DOWEL_GROOVED_5429N116, DOWEL_GROOVED_5429N116_TITLE, "/5429N116/"));
    expect(t).toMatch(/ISO 8744/);
    expect(t).not.toMatch(/names no standard/i);
    expect(t).not.toMatch(/cites no governing standard/i);
  });

  /* ⭐ THE SERVE. l = 20 mm sits in ISO 8744's ±0,5 band (12–50 mm) ⇒ 19,5–20,5.
   * 📌 20 mm is also the row whose cell is BLANK in the preview PDF, its glyphs orphaned in the
   * page footer — so this asserts the value that the extraction alone would have got wrong. */
  it("serves the length from ISO 8744's own band", () => {
    const t = text(open(DOWEL_GROOVED_5429N116, DOWEL_GROOVED_5429N116_TITLE, "/5429N116/"));
    expect(t).toMatch(/19\.50–20\.50/);
    expect(t).not.toMatch(/isn't a table I hold/i);
    expect(t).not.toMatch(/mtol-nothing/);
  });

  /* ⛔ AND IT IS ISO 8744'S OWN NUMBER, NOT A BORROWED ONE. Session 28 found that ASME B18.8.2
   * §8.5.2 DOES tolerance grooved length at ±0.010 in — that figure must never leak into the ISO
   * series, in either direction. ±0.010 in ≈ ±0.254 mm, which is NOT the ±0.5 mm served here. */
  it("does not borrow the ASME inch figure", () => {
    const t = text(open(DOWEL_GROOVED_5429N116, DOWEL_GROOVED_5429N116_TITLE, "/5429N116/"));
    expect(t).not.toMatch(/B18\.8\.2/);
    expect(t).not.toMatch(/19\.746|20\.254/);
  });

  /* ⛔ ISO 8744 ONLY. The sibling grooved standards are different pin types and keep the withhold —
   * the §0a-6 rule that two pin standards may share a diameter rule and differ on length. */
  it("keeps the withhold for a grooved standard we do not hold", () => {
    const rows = DOWEL_GROOVED_5429N116.map(
      (r): SpecRow => (r[0] === "Specifications Met" ? [r[0], "ISO 8745"] : r));
    const t = text(open(rows, DOWEL_GROOVED_5429N116_TITLE, "/5429N116/"));
    expect(t).toMatch(/ISO 8745/);
    expect(t).toMatch(/isn't a table I hold/i);
    expect(t).not.toMatch(/19\.50–20\.50/);
  });
});
