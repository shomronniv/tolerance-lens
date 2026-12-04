// @vitest-environment jsdom
/*
 * ASME B18.2.1 heavy hex (0.9.63, session 43). Spec rows copied verbatim from two live pages read
 * 2026-11-01: 94705A723 (1/2"-13, heavy: 7/8" × 5/16") and 94705A711 (3/8"-16, tagged Heavy but printing
 * the REGULAR 9/16" × 15/64" head).
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";
import { lookupHeavyHex } from "../src/engines/heavyHex";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});
beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); });

function heavy(thread: string, width: string, height: string): SpecRow[] {
  return [
    ["Hex Head Profile", "Heavy"], ["Fastener Head Type", "Hex"], ["Drive Style", "External Hex"],
    ["Fastener Strength Rating", "High"], ["Fastener Strength Grade/Class", "ASTM Grade B7"], ["Material", "Steel"],
    ["Thread Size", thread], ["Length", '1"'], ["Head", ""], ["Width", width, true], ["Height", height, true],
    ["Threading", "Fully Threaded"], ["Thread Spacing", "Coarse"], ["Tensile Strength", "125,000 psi"],
    ["Specifications Met", "ASME B18.2.1, ASTM A193, ASTM A962"], ["Hardness", "Rockwell C35"],
    ["System of Measurement", "Inch"], ["Thread Fit", "Unified Standard Class 2A"], ["Thread Type", "UNC"],
    ["Tip Type", "Flat"],
  ];
}
function open(sku: string, title: string, rows: SpecRow[]): HTMLElement {
  renderPage("/" + sku + "/", title, rows);
  resetSpecCache(); buildPanel();
  return document.getElementById("mtol-out")!;
}
const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const row = (out: HTMLElement, key: string) => text(out.querySelector('tr[data-dim-key="' + key + '"]'));

describe("engine", () => {
  it("1/2 in. = F 0.850–0.875; bolt H 0.302–0.364; screw H 0.302–0.323", () => {
    expect(lookupHeavyHex(0.5)).toEqual({
      d: 0.5, fMax: 0.875, fMin: 0.85, boltH: 0.3438, boltHMax: 0.364, boltHMin: 0.302,
      screwH: 0.3125, screwHMax: 0.323, screwHMin: 0.302,
      gMax: 1.01, gMin: 0.969, boltEMax: 0.515, screwEMax: 0.5, eMin: 0.482,
    });
  });
  it("every row: G > F, bolt E max over nominal, E min under it (catches a shifted column)", () => {
    for (const d of [0.5, 0.625, 0.75, 0.875, 1, 1.125, 1.25, 1.375, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3]) {
      const r = lookupHeavyHex(d)!;
      expect(r.gMin).toBeGreaterThan(r.fMax);
      expect(r.gMax).toBeGreaterThan(r.gMin);
      // a regular hexagon's corners are F / cos 30° — G max sits within 1% of that
      expect(Math.abs(r.gMax - r.fMax / Math.cos(Math.PI / 6)) / r.gMax).toBeLessThan(0.01);
      expect(r.boltEMax).toBeGreaterThan(d);
      expect(r.eMin).toBeLessThan(d);
    }
  });
  it("every screw row has a basic inside its own limits (catches fasten.it-style typos)", () => {
    for (const d of [0.5, 0.625, 0.75, 0.875, 1, 1.125, 1.25, 1.375, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3]) {
      const r = lookupHeavyHex(d)!;
      expect(r.screwHMin).toBeLessThanOrEqual(r.screwH);
      expect(r.screwH).toBeLessThanOrEqual(r.screwHMax);
      expect(r.boltHMin).toBeLessThanOrEqual(r.boltH);
      expect(r.boltH).toBeLessThanOrEqual(r.boltHMax);
    }
  });
  it("3/8 in. isn't in the agreed table (AFT starts at 1/2)", () => {
    expect(lookupHeavyHex(0.375)).toBeNull();
  });
});

describe("94705A723 — 1/2\"-13 heavy hex screw (live)", () => {
  it("serves F and the heavy hex screw's head height — nothing withheld", () => {
    const out = open("94705A723", 'Steel Heavy Hex Head Screw, for High-Pressure Applications, 1/2"-13 Thread, 1" Long',
      heavy('1/2"-13', '7/8"', '5/16"'));
    expect(row(out, "across-flats")).toContain("0.8500–0.8750");
    expect(row(out, "head-height")).toContain("0.3020–0.3230");
    expect(row(out, "across-corners")).toContain("0.9690–1.0100");
    expect(row(out, "length")).toContain("0.9700–1.0000");   // screw: never long, −0.03 up to 1"
    expect(row(out, "body-dia")).toContain("no spec");        // same gate as the regular table
    expect(text(out)).toContain("Fully threaded — no body Ø limits");
    expect(text(out)).not.toMatch(/limits withheld|withheld\./i);
    expect(out.querySelector("svg.mtol-sketch")).not.toBeNull();
  });
  it("a heavy hex BOLT height (11/32) is served, with the bolt's E and length", () => {
    const rows = heavy('1/2"-13', '7/8"', '11/32"').map((r) => (r[0] === "Threading" ? ["Threading", "Partially Threaded"] : r)) as SpecRow[];
    const out = open("94705A723", "Heavy Hex Bolt", rows);
    expect(row(out, "head-height")).toContain("0.3020–0.3640");
    expect(row(out, "body-dia")).toContain("0.4820–0.5150");   // a bolt's body may run over nominal
    expect(row(out, "length")).toContain("0.9700–1.0200");     // and its length may run long
  });
  it("a height matching neither product still serves F and G, and withholds E and length by name", () => {
    const out = open("94705A723", "Heavy Hex", heavy('1/2"-13', '7/8"', '3/8"'));
    expect(row(out, "across-corners")).toContain("0.9690–1.0100");
    expect(row(out, "body-dia")).toContain("no spec");
    expect(text(out)).toContain("Bolt or screw? Body Ø withheld");
    expect(row(out, "length")).toContain("no spec");
    expect(text(out)).toContain("Length limits withheld");
  });
});

describe("94705A711 — tagged Heavy, printing the regular 9/16\" head (live)", () => {
  const page = (h = '15/64"') => open("94705A711",
    'Steel Heavy Hex Head Screw, for High-Pressure Applications, 3/8"-16 Thread, 1" Long',
    [...heavy('3/8"-16', '9/16"', h), ["Screw Size Decimal Equivalent", '0.375"']]);
  it("is served the REGULAR hex cap screw table, resolved from its printed head height", () => {
    const out = page();
    expect(row(out, "across-flats")).toContain("0.5510");
    expect(row(out, "across-flats")).toContain("0.5620");
    expect(row(out, "head-height")).toContain("0.2260");
    expect(row(out, "head-height")).toContain("0.2430");
    expect(text(out)).toContain("lists this as heavy");
    expect(text(out)).not.toContain("not covered yet");
  });
  it("a printed height matching neither product still withholds, by name", () => {
    const out = page('1/4"');   // the hex BOLT's 3/8 basic — resolves to bolt, not a coin flip
    expect(row(out, "head-height")).toContain("0.2680");
    const odd = page('3/16"');
    expect(text(odd)).toContain("which ASME product");
  });
});
