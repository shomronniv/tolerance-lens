// @vitest-environment jsdom
/*
 * ISO 4032 hex nuts (0.9.63, session 43). Rows follow McMaster's hex-nut page layout (94150A335, read
 * live 2026-11-01); values from the ISO 4032 listing (96621A110: M6 × 1 mm, Wd. 10, Ht. 5.2, "ISO 4032";
 * the filter also offers M10 at 16 / 8.4 mm). Product pages were login-gated that day, so this is a
 * spec-row fixture, not a verbatim capture.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";
import { lookupIso4032, ISO_4032_SIZES } from "../src/engines/iso4032";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});
beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); });

function nut(thread: string, width: string, height: string, spec = "ISO 4032"): SpecRow[] {
  return [
    ["Hex Nut Profile", "Standard"], ["Material", "316 Stainless Steel"], ["Thread Size", thread],
    ["Width", width], ["Height", height], ["Specifications Met", spec], ["Drive Style", "External Hex"],
    ["Nut Type", "Hex"], ["System of Measurement", "Metric"], ["Thread Direction", "Right Hand"],
    ["Thread Fit", "Metric Class 6H"], ["Thread Spacing", "Coarse"], ["Thread Type", "Metric"],
  ];
}
function open(rows: SpecRow[]): HTMLElement {
  renderPage("/96621A110/", "Hex Nut", rows);
  resetSpecCache(); buildPanel();
  return document.getElementById("mtol-out")!;
}
const row = (out: HTMLElement, key: string) =>
  (out.querySelector('tr[data-dim-key="' + key + '"]')?.textContent ?? "").replace(/\s+/g, " ");

describe("engine", () => {
  it("M6 = s 9.78–10, m 4.90–5.20; M10 has the ISO wrench size 16", () => {
    expect(lookupIso4032("M6 × 1 mm")).toEqual({ size: "M6", sMax: 10, sMin: 9.78, mMax: 5.2, mMin: 4.9 });
    expect(lookupIso4032("M10 x 1.5 mm")!.sMax).toBe(16);
  });
  it("the three disputed cells are null, not guessed", () => {
    expect(lookupIso4032("M5")!.mMin).toBeNull();
    expect(lookupIso4032("M52")!.sMin).toBeNull();
    expect(lookupIso4032("M60")!.sMin).toBeNull();
    expect(ISO_4032_SIZES).toHaveLength(29);
  });
  it("every band is ordered", () => {
    for (const s of ISO_4032_SIZES) {
      const d = lookupIso4032(s)!;
      if (d.sMin != null) expect(d.sMin).toBeLessThan(d.sMax);
      if (d.mMin != null) expect(d.mMin).toBeLessThan(d.mMax);
    }
  });
});

describe("panel", () => {
  it("M6 ISO 4032: both rows served from ISO 4032", () => {
    const out = open(nut("M6 × 1 mm", "10 mm", "5.2 mm"));
    expect(row(out, "across-flats")).toContain("9.78–10.00");
    expect(row(out, "nut-height")).toContain("4.90–5.20");
  });
  it("M10 ISO 4032 at 16 mm is served (DIN 934's 17 mm would not be)", () => {
    const out = open(nut("M10 × 1.5 mm", "16 mm", "8.4 mm"));
    expect(row(out, "across-flats")).toContain("15.73–16.00");
    expect(row(out, "nut-height")).toContain("8.04–8.40");
  });
  it("a printed width that isn't the ISO max stays withheld", () => {
    const out = open(nut("M10 × 1.5 mm", "17 mm", "8.4 mm"));
    expect(out.querySelector('tr[data-dim-key="across-flats"].mtol-dim-withheld')).not.toBeNull();
    expect(row(out, "nut-height")).toContain("8.04–8.40");
  });
  it("M5 height: sources disagree, so it is withheld and says why", () => {
    const out = open(nut("M5 × 0.8 mm", "8 mm", "4.7 mm"));
    expect(row(out, "across-flats")).toContain("7.78–8.00");
    expect(out.querySelector('tr[data-dim-key="nut-height"].mtol-dim-withheld')).not.toBeNull();
    expect(out.textContent).toContain("Sources disagree — withheld.");
  });
  it("a DIN 934 page still uses DIN 934", () => {
    const out = open(nut("M10 × 1.5 mm", "17 mm", "8 mm", "DIN 934"));
    expect(row(out, "across-flats")).toContain("16.73–17.00");
  });
});
