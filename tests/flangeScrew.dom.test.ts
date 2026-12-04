// @vitest-environment jsdom
/*
 * Metric hex flange screws, ISO 4162 / ASME B18.2.3.4M (0.9.64, session 49). Spec rows copied verbatim
 * from live pages read 2026-12-03 in the built-in browser: 94453A337 (M8 × 40, cites ASME B18.2.3.4M,
 * prints 10 / 8.5 / 17) and 94036A221 (M6 × 20, cites DIN 6921, prints 10 / 6.6 / 14.2). Listing values,
 * same day: 94453A335 (M8, 10 / 8.6 / 16.8), 94453A329 (M6, 8 / 6.9 / 13.6).
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";
import { lookupFlangeHead } from "../src/engines/flangeScrew";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});
beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); });

function page(thread: string, length: string, w: string, h: string, fd: string, specMet: string, threading = "Partially Threaded"): SpecRow[] {
  return [
    ["Thread Direction", "Right Hand"], ["Hex Head Profile", "Standard"], ["Fastener Head Type", "Flanged, Hex"],
    ["Drive Style", "External Hex"], ["Fastener Strength Rating", "Medium"], ["Material", "Zinc-Plated Steel"],
    ["Thread Size", thread], ["Length", length], ["Head", ""], ["Width", w, true], ["Height", h, true],
    ["Flange Diameter", fd], ["Threading", threading], ["Thread Spacing", "Coarse"],
    ["Fastener Strength Grade/Class", "Class 8.8"], ["Tensile Strength", "120,000 psi"], ["Hardness", "Rockwell C22"],
    ["Minimum Thread Length", "22 mm"], ["Specifications Met", specMet], ["System of Measurement", "Metric"],
    ["Thread Fit", "Metric Class 6g"], ["Thread Type", "Metric"], ["Tip Type", "Flat"],
  ];
}
function open(sku: string, rows: SpecRow[]): HTMLElement {
  renderPage("/" + sku + "/", "Metric Class 8.8 Steel Flanged Hex Head Screws", rows);
  resetSpecCache(); buildPanel();
  return document.getElementById("mtol-out")!;
}
const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const row = (out: HTMLElement, key: string) => text(out.querySelector('tr[data-dim-key="' + key + '"]'));

describe("engine", () => {
  it("ISO 4162 and B18.2.3.4M share M5–M14, differ at M16 s min / e min", () => {
    expect(lookupFlangeHead("ISO 4162", 8)).toEqual(lookupFlangeHead("ASME B18.2.3.4M", 8));
    expect(lookupFlangeHead("ISO 4162", 16)!.sMin).toBe(20.16);
    expect(lookupFlangeHead("ASME B18.2.3.4M", 16)!.sMin).toBe(20.48);
    expect(lookupFlangeHead("ASME B18.2.3.4M", 16)!.eMin).toBe(22.94);
  });
  it("every row: e min > s max, dc > e, kw < k", () => {
    for (const d of [5, 6, 8, 10, 12, 14, 16]) {
      const r = lookupFlangeHead("ISO 4162", d)!;
      expect(r.eMin).toBeGreaterThan(r.sMax);
      expect(r.dcMax).toBeGreaterThan(r.eMin);
      expect(r.kwMin).toBeLessThan(r.kMax);
      expect(r.sMin).toBeLessThan(r.sMax);
    }
  });
  it("M4 and M20 aren't in either table", () => {
    expect(lookupFlangeHead("ISO 4162", 4)).toBeNull();
    expect(lookupFlangeHead("ISO 4162", 20)).toBeNull();
  });
});

describe("94453A337 — M8 × 40, ASME B18.2.3.4M (live)", () => {
  it("serves s, e min, dc max, k max and kw min; length withheld (not sourced)", () => {
    const out = open("94453A337", page("M8 × 1.25 mm", "40 mm", "10 mm", "8.5 mm", "17 mm", "ASME B18.2.3.4M, ISO 898-1"));
    expect(row(out, "across-flats")).toContain("9.64–10.00");
    expect(row(out, "across-corners")).toContain("10.80");
    expect(row(out, "flange-dia")).toContain("17.00");
    expect(row(out, "flange-dia")).toContain("max only");
    expect(row(out, "head-height")).toContain("8.50");
    expect(row(out, "wrenching-height")).toContain("3.80");
    expect(text(out)).toContain("Length limits withheld");
    expect(text(out)).not.toContain("not covered yet");
  });
});

describe("ISO 4162 page (same head)", () => {
  it("serves the head and js15 length, but no wrenching height (single-sourced for ISO)", () => {
    const out = open("x", page("M8 × 1.25 mm", "40 mm", "10 mm", "8.5 mm", "17 mm", "ISO 4162"));
    expect(row(out, "across-flats")).toContain("9.64–10.00");
    expect(row(out, "length")).toContain("39.50–40.50");
    expect(out.querySelector('tr[data-dim-key="wrenching-height"]')).toBeNull();
  });
  it("M16 on a page citing both standards is not served", () => {
    const out = open("x", page("M16 × 2 mm", "40 mm", "21 mm", "15.1 mm", "32.8 mm", "ISO 4162, ASME B18.2.3.4M"));
    expect(out.querySelector('tr[data-dim-key="flange-dia"]')).toBeNull();
  });
});

describe("heads that aren't the table's are not served", () => {
  it("94453A335 M8 10 / 8.6 / 16.8", () => {
    const out = open("94453A335", page("M8 × 1.25 mm", "30 mm", "10 mm", "8.6 mm", "16.8 mm", "ASME B18.2.3.4M, ISO 898-1", "Fully Threaded"));
    expect(out.querySelector('tr[data-dim-key="flange-dia"]')).toBeNull();
  });
  it("94453A329 M6 8 / 6.9 / 13.6 — height over k max", () => {
    const out = open("94453A329", page("M6 × 1 mm", "30 mm", "8 mm", "6.9 mm", "13.6 mm", "ASME B18.2.3.4M, ISO 898-1"));
    expect(out.querySelector('tr[data-dim-key="flange-dia"]')).toBeNull();
  });
  it("94036A221 cites DIN 6921 — not served (live)", () => {
    const out = open("94036A221", page("M6 × 1 mm", "20 mm", "10 mm", "6.6 mm", "14.2 mm", "DIN 6921, ISO 898-1", "Fully Threaded"));
    expect(out.querySelector('tr[data-dim-key="flange-dia"]')).toBeNull();
    // Session 50 (Niv's Chrome check of 0.9.64): the reason names the flange tables, not ISO 4014 / 4017.
    expect(text(out)).toContain("I hold ISO 4162 / ASME B18.2.3.4M flange tables only");
    expect(text(out)).not.toContain("4014 / 4017 tables only");
  });
  it("94453A335 live page cites ASME B18.6.7M — the M is kept", () => {
    const out = open("94453A335", page("M8 × 1.25 mm", "30 mm", "10 mm", "8.6 mm", "16.8 mm", "ASME B18.6.7MISO 898-1", "Fully Threaded"));
    expect(out.querySelector('tr[data-dim-key="flange-dia"]')).toBeNull();
    expect(text(out)).toContain("Cites ASME B18.6.7M —");
    expect(text(out)).toContain("flange tables only");
  });
});
