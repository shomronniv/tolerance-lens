// @vitest-environment jsdom
/*
 * 🔴 THE PULL-OUT THREAD SECTION FIRES ON THE REAL PAGES — `SCREENSHOT_AUDIT_v0.9.24.md` §6.
 *
 * The v0.9.24 wiring keyed `detectIsPullOutDowel()` off `End Type: Tapped`. But the real DIN 7979D
 * pull-out pages (97355A571, 98432A286) print `Fastener Head Type: Tapped` with `End Type: PLAIN`, so
 * the detector returned false and the thread block never rendered on the leaf it was built for. This
 * file pins the widening: the tap is recognised from `Fastener Head Type` and `Removal Method` too,
 * so the section fires — while a plain dowel (no tap, no Thread Size) is still completely untouched.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache, detectIsPullOutDowel, detectPullOutThreadSize } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";
import {
  DOWEL_PULLOUT_97355A571, DOWEL_PULLOUT_98432A286, DOWEL_98381A374,
} from "./fixtures/specTable";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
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

describe("detectIsPullOutDowel recognises McMaster's real fields, not only End Type", () => {
  it("97355A571: Fastener Head Type: Tapped + End Type: Plain → IS a pull-out dowel", () => {
    renderPage("/x/", "Pull-Out Dowel Pin", DOWEL_PULLOUT_97355A571);
    resetSpecCache();
    expect(detectIsPullOutDowel(), "the tap under Fastener Head Type was missed").toBe(true);
    expect(detectPullOutThreadSize()).toBe("M8 x 1.25 mm");
  });

  it("98432A286 (vented): Removal Method: Pull Out + Fastener Head Type: Tapped → IS a pull-out dowel", () => {
    renderPage("/x/", "Vented Pull-Out Dowel Pin", DOWEL_PULLOUT_98432A286);
    resetSpecCache();
    expect(detectIsPullOutDowel()).toBe(true);
    expect(detectPullOutThreadSize()).toBe("M5 x 0.8 mm");
  });

  it("the original End Type: Tapped signal still works (regression)", () => {
    renderPage("/x/", "Pull-Out Dowel Pin", [
      ["Pin Type", "Dowel"], ["End Type", "Tapped"], ["Thread Size", "M6 x 1 mm"],
      ["Diameter", "10 mm"], ["Specifications Met", "ASME B18.8.2"], ["System of Measurement", "Metric"],
    ]);
    resetSpecCache();
    expect(detectIsPullOutDowel()).toBe(true);
    expect(detectPullOutThreadSize()).toBe("M6 x 1 mm");
  });

  it("a plain dowel (no tap, no Thread Size) is NOT a pull-out dowel", () => {
    renderPage("/x/", "Dowel Pin", DOWEL_98381A374);
    resetSpecCache();
    expect(detectIsPullOutDowel(), "a plain dowel was misread as pull-out").toBe(false);
    expect(detectPullOutThreadSize()).toBeNull();
  });
});

describe("the thread section now renders on the DIN 7979D pull-out pages", () => {
  const CASES: ReadonlyArray<readonly [string, SpecRow[], string]> = [
    ["97355A571 — M8 x 1.25", DOWEL_PULLOUT_97355A571, "M8 x 1.25 mm"],
    ["98432A286 — M5 x 0.8 (vented)", DOWEL_PULLOUT_98432A286, "M5 x 0.8 mm"],
  ];
  for (const [label, rows, thread] of CASES) {
    it(`${label}: the panel names the tapped hole and quotes a pitch-diameter block`, () => {
      const t = text(open(rows));
      expect(t, "the tapped-hole thread is still unmentioned").toContain("tapped hole");
      expect(t, "the thread size was not surfaced").toContain(thread);
      expect(t, "no pitch-diameter limits were shown for the thread").toMatch(/pitch diameter/i);
    });
  }

  it("a plain dowel appends no thread section", () => {
    const t = text(open(DOWEL_98381A374, "Dowel Pin"));
    expect(t, "a thread block appeared on a plain dowel").not.toContain("tapped hole");
  });
});
