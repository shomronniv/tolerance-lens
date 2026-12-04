// @vitest-environment jsdom
/*
 * ⭐⭐⭐ ONE MESSAGE FOR "WE HAVE NOTHING HERE" — Niv, 2026-08-09:
 *   *"any page, any product, where there is no spec or relevant standard or we don't have the info
 *    to deliver, our message should be — NO SPEC, or something nicer."*
 *
 * Before this the panel had six different ways of saying nothing: "Part not identified", "Inch
 * spring pin (X)", "No light-duty pin < 1.5 mm", a bare withheld row reading "not sourced", and two
 * bespoke sentences. Every one was accurate; together they gave the user nothing to recognise.
 *
 * ⚠⚠ THE BADGE IS A LABEL, NOT A COLLAPSE OF THE REASONING. This project distinguishes "no standard
 * exists" from "the standard tabulates nothing at this size" from "we hold one source and won't
 * ship it" — distinctions that cost six sessions to get right. They stay, in the sentence beside
 * the badge. These tests assert BOTH: the badge is present, AND the reason still is.
 *
 * 📌 This file is a SWEEP, deliberately: the point is that no dead end anywhere is left unlabelled,
 * which cannot be checked one case at a time. If a new dead end is added, add its state here.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); document.body.innerHTML = ""; });

function open(rows: SpecRow[], title = "Part", path = "/x/"): string {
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

/* [label, rows, title] — every state in which the panel has nothing to quote. */
const DEAD_ENDS: ReadonlyArray<readonly [string, SpecRow[], string]> = [
  ["part not identified at all",
    [["Material", "Steel"], ["Diameter", "6 mm"]], "Mystery Widget"],
  ["a dowel pin with a length but no standard named",
    [["Pin Type", "Dowel"], ["Diameter", "6 mm"], ["Length", "30 mm"]], "Dowel Pin"],
  ["an INCH dowel pin with no standard named",
    [["Pin Type", "Dowel"], ["Diameter", '9/16"'], ["Length", '2"'],
     ["Diameter Tolerance", '0.0001" to 0.0003"'], ["System of Measurement", "Inch"]], "Dowel Pin"],
  ["a dowel length outside the standard's own table",
    [["Pin Type", "Dowel"], ["Diameter", "6 mm"], ["Length", "220 mm"],
     ["Specifications Met", "ISO 2338-h8"]], "Dowel Pin"],
  ["a single-sourced standard we won't ship (DIN 7)",
    [["Pin Type", "Dowel"], ["Diameter", "6 mm"], ["Length", "30 mm"],
     ["Specifications Met", "DIN 7"]], "Dowel Pin"],
  ["a slotted spring pin below every standard's floor",
    [["Pin Type", "Spring"], ["Shaft Type", "Slotted"], ["Diameter", "0.5 mm"]], "Slotted Spring Pin"],
  ["a coiled spring pin above its duty's ceiling",
    [["Pin Type", "Spring"], ["Shaft Type", "Coiled"], ["Diameter", "30 mm"],
     ["Specifications Met", "ISO 8750"]], "Coiled Spring Pin"],
  /* v0.9.50: B18.8.2 inch spring pins are SERVED now; B18.8.4 is the one we still hold nothing for. */
  ["an inch spring pin citing ASME B18.8.4 — a standard we hold no data for",
    [["Pin Type", "Spring"], ["Shaft Type", "Slotted"], ["Diameter", '5/32"'],
     ["Specifications Met", "ASME B18.8.4"], ["System of Measurement", "Inch"]], "Slotted Spring Pin"],
  ["a thread size we cannot parse",
    [["Thread Size", "wibble"], ["Thread Fit", "Class 2A"]], "Threaded Rod"],
  ["a non-dowel shaft with no fit class on the page",
    [["Diameter", "12 mm"], ["Length", "300 mm"]], "Precision Linear Motion Shaft"],
];

describe("every dead end says NO SPEC", () => {
  for (const [label, rows, title] of DEAD_ENDS) {
    it(`${label}: carries the badge`, () => {
      const html = open(rows, title);
      expect(html, "no `no spec` badge — this dead end is unlabelled").toContain("mtol-nospec");
    });

    /* ⚠ THE OTHER HALF, and the one that matters more: the badge must never REPLACE the reason.
     * A bare "NO SPEC" would be a regression to silence with a label on it.
     *
     * ⚠⚠ WEAKENED BY THE v0.9.16 PANEL TRIM, AND SAID PLAINLY RATHER THAN QUIETLY RELAXED. The
     * reason used to be prose beside the badge, which this asserted by length. Niv trimmed the
     * panel to the drawing and the table, so on the DIMENSION dead ends the reason now lives only
     * in the withheld row's `title` — reachable on hover, not on sight.
     * ⇒ The assertion follows it there: a reason must still be GENERATED and ATTACHED to the row it
     * explains. What can no longer be asserted is that a reader sees it without hovering.
     * 📌 The non-dimension dead ends (unknown part, unparsable thread) still answer in prose, so
     * either form satisfies this — which is why it checks both rather than picking one. */
    it(`${label}: still explains WHY`, () => {
      const html = open(rows, title);
      const visible = text(html).length;
      const titles = [...document.querySelectorAll("#mtol-out [title]")]
        .map((el) => el.getAttribute("title") || "");
      const longest = titles.reduce((n, t2) => Math.max(n, t2.length), 0);
      expect(Math.max(visible, longest),
        "badge with no explanation anywhere — neither in view nor on the row").toBeGreaterThan(120);
    });
  }
});

/* 🐞 A COPY BUG THE BADGE SWEEP SURFACED, by making the dead ends worth reading: the coiled
 * "above the ceiling" message advised "use standard duty or heavy duty, both up to 20 mm" on EVERY
 * duty — circular on a standard-duty pin, and it implies a coiled pin exists at that size. Above
 * 20 mm none does. Only LIGHT duty (ceiling 8 mm) has siblings that reach further. */
describe("the out-of-range advice must not point at a size that does not exist either", () => {
  const coiled = (dia: string, spec: string): SpecRow[] =>
    [["Pin Type", "Spring"], ["Shaft Type", "Coiled"], ["Diameter", dia],
     ["Specifications Met", spec]];

  it("above 20 mm, no duty is offered as an alternative", () => {
    const t = text(open(coiled("30 mm", "ISO 8750"), "Coiled Spring Pin"));
    expect(t).toMatch(/no coiled spring pin of any duty/i);
    expect(t).not.toMatch(/both up to 20 mm/i);
  });

  it("light duty above ITS ceiling still points at the duties that do reach further", () => {
    const t = text(open(coiled("12 mm", "ISO 8751"), "Coiled Spring Pin"));
    expect(t).toMatch(/both go up to 20 mm/i);
  });
});

/* ⭐ THE NEGATIVE CONTROL, and it is what stops the badge spreading over real data: a page we CAN
 * answer must not wear it. If this ever fails, the panel has started apologising for numbers it
 * actually has. */
describe("pages we CAN answer never wear the badge", () => {
  const GOOD: ReadonlyArray<readonly [string, SpecRow[], string]> = [
    ["a metric dowel citing DIN 6325, length in band",
      [["Pin Type", "Dowel"], ["Diameter", "6 mm"], ["Length", "30 mm"],
       ["Specifications Met", "DIN 6325-m6"]], "Dowel Pin"],
    ["an inch dowel citing ASME B18.8.2",
      [["Pin Type", "Dowel"], ["Diameter", '1/4"'], ["Length", '1/4"'],
       ["Specifications Met", "ASME B18.8.2"], ["System of Measurement", "Inch"],
       ["Diameter Tolerance", '0.0001" to 0.0003"']], "Dowel Pin"],
    ["a coiled spring pin in range",
      [["Pin Type", "Spring"], ["Shaft Type", "Coiled"], ["Diameter", "10 mm"],
       ["Length", "24 mm"], ["Specifications Met", "ISO 8748"]], "Coiled Spring Pin"],
  ];
  for (const [label, rows, title] of GOOD) {
    it(`${label}: no badge`, () => {
      expect(open(rows, title)).not.toContain("mtol-nospec");
    });
  }
});
