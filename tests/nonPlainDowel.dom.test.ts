// @vitest-environment jsdom
/*
 * 🔴 CLASS A — the m6 default must NOT fabricate a tolerance on a non-plain "dowel" pin.
 * `SCREENSHOT_AUDIT_v0.9.24.md`, from Niv's annotated screenshots (v0.9.24).
 *
 * McMaster files WOOD, BARBED (Barb-Lok), KNURLED and ROUNDED-HEAD pins all under `Pin Type: Dowel`.
 * Each carries `Tolerance Rating: Standard` and prints no `Diameter Tolerance`, so before v0.9.25 the
 * three withhold-guards in iso286SectionInner() all missed them and the panel computed m6 and
 * credited it to ISO 286-1 — a standard NONE of these pages cite. This file pins the fix:
 *   - a non-plain dowel with no cited class and no printed tolerance → NO SPEC, naming why;
 *   - it must NEVER credit ISO 286-1 (or compute a fit) for such a pin;
 *   - and the genuine plain dowel — the article the m6 default exists for — is UNTOUCHED.
 *
 * ⭐ THE TELL these tests encode: 98388A256 (same Barb-Lok family) showed NO SPEC before the fix, but
 * only because its diameter failed to parse. The fix makes the whole family consistent for a REASON.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";
import {
  DOWEL_WOOD_97195A434, DOWEL_BARBED_98388A314, DOWEL_BARBED_98388A329,
  DOWEL_98381A374,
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

/* [label, rows, title, reason-substring] — the three flagged SKUs plus the knurled/rounded synthetics. */
const NON_PLAIN: ReadonlyArray<readonly [string, SpecRow[], string, RegExp]> = [
  ["97195A434 — a WOOD, knurled dowel", DOWEL_WOOD_97195A434, "Wood Dowel Pin", /wood pin/i],
  ["98388A314 — a BARBED rounded-head dowel", DOWEL_BARBED_98388A314, "Barbed Dowel Pin", /barbed pin/i],
  ["98388A329 — a BARBED rounded-head dowel", DOWEL_BARBED_98388A329, "Barbed Dowel Pin", /barbed pin/i],
];

describe("Class A: a non-plain dowel never fabricates an ISO 286 fit", () => {
  for (const [label, rows, title, reason] of NON_PLAIN) {
    it(`${label}: shows NO SPEC, not a computed m6 fit`, () => {
      const html = open(rows, title);
      expect(html, "no `no spec` badge — the fabricated fit is back").toContain("mtol-nospec");
    });

    it(`${label}: never credits ISO 286-1 for a pin that doesn't cite it`, () => {
      const html = open(rows, title);
      expect(html, "credited ISO 286-1 on a pin that cites no standard — the Class A bug")
        .not.toContain("ISO 286-1");
    });

    it(`${label}: says WHY it withheld`, () => {
      const t = text(open(rows, title));
      expect(t, "withheld silently — the reason must name what kind of pin this is").toMatch(reason);
    });
  }

  /* The material check outranks the shaft check: a wood pin is disqualified whatever its shaft. */
  it("97195A434 is reported as a wood pin, not (only) a knurled one", () => {
    expect(text(open(DOWEL_WOOD_97195A434, "Wood Dowel Pin"))).toMatch(/wood pin/i);
  });
});

/* ⭐ THE NEGATIVE CONTROLS — the fix is surgical. The genuine plain dowel, which the m6 default
 * exists to serve, must still compute it; and a plain dowel that prints its own tolerance must still
 * defer to McMaster. If either of these breaks, the guard has spread onto the real article. */
describe("Class A fix does not touch the genuine plain dowel", () => {
  it("a plain metric dowel with no standard still assumes m6 and credits ISO 286-1", () => {
    const html = open(
      [["Pin Type", "Dowel"], ["Shaft Type", "Plain"], ["Diameter", "6 mm"],
       ["Length", "30 mm"], ["System of Measurement", "Metric"]],
      "Dowel Pin",
    );
    expect(html, "the m6 default stopped applying to a genuine plain dowel").toContain("ISO 286-1");
    expect(text(html), "a plain dowel was wrongly called non-plain").not.toMatch(/not a plain/i);
  });

  it("98381A374 (plain inch dowel, McMaster prints its tolerance) still defers to McMaster", () => {
    const html = open(DOWEL_98381A374, "Dowel Pin");
    expect(text(html), "a plain dowel was wrongly called non-plain").not.toMatch(/not a plain/i);
  });
});
