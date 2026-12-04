// @vitest-environment jsdom
/*
 * ASME B18.21.1 Type B flat washers (0.9.63, session 43). Rows follow McMaster's flat-washer fields as
 * its ASME B18.21.1 listing filters name them (Washer Type, ASME Designation, Screw Size, ID, OD,
 * Thickness as a range) — product pages were login-gated that day, so this is a spec-row fixture.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";
import { lookupPlainWasher, PLAIN_WASHER_KEYS } from "../src/engines/asmePlainWasher";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});
beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); });

function washer(o: { size: string; series?: string; id: string; od: string; t: string; spec?: string; designation?: string }): SpecRow[] {
  const rows: SpecRow[] = [
    ["Washer Type", "Flat"], ["For Screw Size", o.size], ["ID", o.id], ["OD", o.od], ["Thickness", o.t],
    ["Material", "18-8 Stainless Steel"], ["Specifications Met", o.spec ?? "ASME B18.21.1"],
    ["System of Measurement", "Inch"],
  ];
  if (o.series) rows.push(["ASME Designation", o.series]);
  if (o.designation) rows.push(["Washer Designation", o.designation]);
  return rows;
}
function open(rows: SpecRow[]): HTMLElement {
  renderPage("/90107A011/", "Flat Washer", rows);
  resetSpecCache(); buildPanel();
  return document.getElementById("mtol-out")!;
}
const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const row = (out: HTMLElement, key: string) => text(out.querySelector('tr[data-dim-key="' + key + '"]'));

describe("engine", () => {
  it("No. 10 regular = ID 0.198–0.211, OD 0.557–0.570, C 0.036–0.045 (AMES = CDE)", () => {
    expect(lookupPlainWasher("No. 10", "r")).toEqual({
      key: "No. 10|r", idBasic: 0.203, idMax: 0.211, idMin: 0.198, odBasic: 0.562, odMax: 0.57, odMin: 0.557, tMax: 0.045, tMin: 0.036,
    });
  });
  it("the two disputed OD minima are null; AMES-only sizes absent", () => {
    expect(lookupPlainWasher("7/8", "n")!.odMin).toBeNull();
    expect(lookupPlainWasher("9/16", "w")!.odMin).toBeNull();
    expect(lookupPlainWasher("1-1/4", "r")).toBeNull();
    expect(PLAIN_WASHER_KEYS).toHaveLength(61);
  });
  it("every row is ordered", () => {
    for (const k of PLAIN_WASHER_KEYS) {
      const [size, s] = k.split("|") as [string, "n" | "r" | "w"];
      const d = lookupPlainWasher(size, s)!;
      expect(d.idMin).toBeLessThanOrEqual(d.idBasic); expect(d.idBasic).toBeLessThanOrEqual(d.idMax);
      expect(d.idMax).toBeLessThan(d.odBasic); expect(d.tMin).toBeLessThan(d.tMax);
      if (d.odMin != null) expect(d.odMin).toBeLessThan(d.odMax);
    }
  });
});

describe("panel", () => {
  it("No. 10 regular: ID and OD bands from the standard, thickness McMaster's, sketch drawn", () => {
    const out = open(washer({ size: "No. 10", series: "Regular", id: '0.203"', od: '0.562"', t: '0.036" to 0.045"' }));
    expect(text(out)).toContain("Flat washer tolerances — not on the page");
    expect(row(out, "id")).toContain("0.198–0.211");
    expect(row(out, "od")).toContain("0.557–0.570");
    expect(row(out, "thickness")).toContain("0.036–0.045");
    expect(text(out.querySelector("svg.mtol-sketch"))).toBe("ABC");
  });
  it("7/8 narrow: the disputed OD row is withheld and says why", () => {
    const out = open(washer({ size: '7/8"', series: "Narrow", id: '0.938"', od: '1.469"', t: '0.090" to 0.112"' }));
    expect(row(out, "id")).toContain("0.931–0.968");
    expect(out.querySelector('tr[data-dim-key="od"].mtol-dim-withheld')).not.toBeNull();
  });
  it("a printed OD that isn't the series' basic is named, not served", () => {
    const out = open(washer({ size: "No. 10", series: "Regular", id: '0.203"', od: '0.500"', t: '0.036" to 0.045"' }));
    expect(text(out)).toContain("Not the ASME B18.21.1 Type B regular washer");
    expect(out.querySelector("tr[data-dim-key]")).toBeNull();
  });
  it("Type A (USS / SAE, no ASME Designation) stays the generic washer gap", () => {
    const out = open(washer({ size: '1/4"', designation: "SAE", id: '0.281"', od: '0.625"', t: '0.051" to 0.080"' }));
    expect(text(out)).toContain("Washer — not covered yet");
  });
});
