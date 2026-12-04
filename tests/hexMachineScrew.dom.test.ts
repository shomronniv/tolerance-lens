// @vitest-environment jsdom
/*
 * ASME B18.6.3 regular hex head machine screws (0.9.64, session 49). Spec rows copied verbatim from
 * live 92620A404 (6-32 × 3/8", read 2026-12-03 in the built-in browser). The other sizes' Width/Height
 * pairs are the 92620A listing's own printed values, same day: #4 3/16 × 1/16, #8 1/4 × 7/64,
 * #10 5/16 × 1/8, 1/4"-28 7/16 × 5/32 (a B18.2.1 head under the same B18.6.3 citation).
 * Negative: 90316A160 "flanged slotted" (Fastener Head Type differs; its head doesn't match the table).
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";
import { lookupHexMachineHead, to64ths } from "../src/engines/hexMachineScrew";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});
beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); });

function page(thread: string, length: string, width: string, height: string, over: Record<string, string> = {}): SpecRow[] {
  const rows: SpecRow[] = [
    ["Thread Direction", "Right Hand"], ["Hex Head Profile", "Standard"], ["Fastener Head Type", "Hex"],
    ["Drive Style", "External Hex"], ["Fastener Strength Rating", "High"], ["Material", "Zinc-Yellow-Chromate-Plated Steel"],
    ["Thread Size", thread], ["Length", length], ["Head", ""], ["Width", width, true], ["Height", height, true],
    ["Threading", "Fully Threaded"], ["Thread Spacing", "Coarse"], ["Fastener Strength Grade/Class", "SAE Grade 8"],
    ["Tensile Strength", "150,000 psi"], ["Hardness", "Rockwell C33"], ["Performance", "High Strength"],
    ["Screw Size Decimal Equivalent", '0.138"'], ["Specifications Met", "ASME B18.6.3"],
    ["System of Measurement", "Inch"], ["Thread Fit", "Unified Standard Class 2A"], ["Thread Type", "UNC"],
    ["Tip Type", "Flat"], ["Country of Origin", "United States"],
  ];
  return rows.map((r) => (r[0] in over ? [r[0], over[r[0]]!] : r)) as SpecRow[];
}
function open(sku: string, title: string, rows: SpecRow[]): HTMLElement {
  renderPage("/" + sku + "/", title, rows);
  resetSpecCache(); buildPanel();
  return document.getElementById("mtol-out")!;
}
const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const row = (out: HTMLElement, key: string) => text(out.querySelector('tr[data-dim-key="' + key + '"]'));
const TITLE = "High-Strength Zinc Yellow-Chromate Plated Steel Hex Head Screw";

describe("engine", () => {
  it("#6 = A 0.244–0.250, W min 0.272, H 0.080–0.093", () => {
    expect(lookupHexMachineHead(0.138)).toEqual({ size: "#6", d: 0.138, aMax: 0.25, aMin: 0.244, wMin: 0.272, hMax: 0.093, hMin: 0.08 });
  });
  it("every row: W min > A max, a regular hexagon's corners, H min < H max", () => {
    for (const d of [0.086, 0.112, 0.125, 0.138, 0.164, 0.19, 0.216, 0.25, 0.3125, 0.375, 0.5]) {
      const r = lookupHexMachineHead(d)!;
      expect(r.wMin).toBeGreaterThan(r.aMax);
      expect(Math.abs(r.wMin - r.aMin / Math.cos(Math.PI / 6)) / r.wMin).toBeLessThan(0.04);
      expect(r.hMin).toBeLessThan(r.hMax);
      expect(r.aMin).toBeLessThan(r.aMax);
    }
  });
  it("McMaster's printed 64ths are the maxima rounded: 0.060→1/16, 0.093→3/32, 0.110→7/64, 0.120→1/8", () => {
    expect(to64ths(0.06)).toBe(1 / 16);
    expect(to64ths(0.093)).toBe(3 / 32);
    expect(to64ths(0.11)).toBe(7 / 64);
    expect(to64ths(0.12)).toBe(1 / 8);
  });
  it("#1, #3 (one source) aren't in the table", () => {
    expect(lookupHexMachineHead(0.073)).toBeNull();
    expect(lookupHexMachineHead(0.099)).toBeNull();
  });
});

describe("92620A404 — 6-32 × 3/8\" hex head screw (live)", () => {
  it("serves A, W min, H and B18.6.3 length", () => {
    const out = open("92620A404", TITLE, page("6-32", '3/8"', '1/4"', '3/32"'));
    expect(row(out, "across-flats")).toContain("0.244–0.250");
    expect(row(out, "across-corners")).toContain("min only");
    expect(row(out, "across-corners")).toContain("0.272");
    expect(row(out, "head-height")).toContain("0.080–0.093");
    expect(row(out, "length")).toMatch(/0\.3\d\d–0\.375/);
    expect(out.querySelector("svg.mtol-sketch")).not.toBeNull();
    expect(text(out)).not.toContain("not covered yet");
  });
});

describe("other 92620A sizes (listing values)", () => {
  it("#4 3/16 × 1/16, #8 1/4 × 7/64, #10 5/16 × 1/8 are served", () => {
    expect(row(open("92620A401", TITLE, page("4-40", '1/4"', '3/16"', '1/16"')), "head-height")).toContain("0.049–0.060");
    expect(row(open("92620A407", TITLE, page("8-32", '3/8"', '1/4"', '7/64"')), "head-height")).toContain("0.096–0.110");
    expect(row(open("92620A411", TITLE, page("10-24", '3/8"', '5/16"', '1/8"')), "across-flats")).toContain("0.305–0.312");
  });
  it("1/4\"-28 prints a 7/16\" (B18.2.1) head — not served from the B18.6.3 table", () => {
    const out = open("92620A241", TITLE, page('1/4"-28', '3/8"', '7/16"', '5/32"', { "Thread Type": "UNF" }));
    expect(text(out)).not.toContain("0.367–0.375");
    expect(text(out)).not.toContain("ASME B18.6.3 regular hex head");
  });
  /* Session 51, live 92620A241: the page cites ASME B18.2.1 · ASME B18.6.3 · SAE J429. The panel said
   * "I hold no hex head screw dimension table" — false, the B18.2.1 cap screw row is held. */
  const DUAL = "ASME B18.2.1, ASME B18.6.3, SAE J429";
  it("92620A241 as live (B18.2.1 + B18.6.3 cited): served the B18.2.1 hex cap screw row", () => {
    const out = open("92620A241", TITLE, page('1/4"-28', '3/8"', '7/16"', '5/32"',
      { "Thread Type": "UNF", "Thread Spacing": "Fine", "Specifications Met": DUAL, "Screw Size Decimal Equivalent": '0.25"' }));
    expect(text(out)).not.toContain("not covered yet");
    expect(text(out)).not.toContain("I hold no hex head screw dimension table");
    expect(row(out, "across-flats")).toContain("0.4280–0.4380");
    expect(row(out, "head-height")).toContain("0.1500–0.1630");
    expect(text(out)).not.toContain("0.367–0.375");
  });
  it("a dual-cited page whose head IS the B18.6.3 row stays a machine screw (#6, and 1/2\" where widths coincide)", () => {
    const six = open("92620A404", TITLE, page("6-32", '3/8"', '1/4"', '3/32"', { "Specifications Met": DUAL }));
    expect(row(six, "across-flats")).toContain("0.244–0.250");
    const half = open("x", TITLE, page('1/2"-13', '1"', '3/4"', '13/32"', { "Specifications Met": DUAL, "Screw Size Decimal Equivalent": '0.5"' }));
    expect(row(half, "across-flats")).toContain("0.735–0.750");
    expect(row(half, "head-height")).toContain("0.367–0.400");
  });
  it("a dual-cited page whose width is neither table's is still not served", () => {
    const out = open("x", TITLE, page('1/4"-28', '3/8"', '1/2"', '5/32"', { "Specifications Met": DUAL, "Screw Size Decimal Equivalent": '0.25"' }));
    expect(text(out)).not.toContain("0.428–0.438");
    expect(text(out)).not.toContain("0.367–0.375");
  });
  it("a heavy-tagged or flanged page is never served", () => {
    expect(text(open("x", TITLE, page("6-32", '3/8"', '1/4"', '3/32"', { "Hex Head Profile": "Heavy" })))).not.toContain("0.244–0.250");
    expect(text(open("90316A160", "Flanged Slotted Hex Head Screw",
      page("6-32", '1/4"', '1/4"', '1/8"', { "Fastener Head Type": "Flanged" })))).not.toContain("0.244–0.250");
  });
  it("a printed height that isn't the row's (a 1/8\" #6 head) is not served", () => {
    expect(text(open("x", TITLE, page("6-32", '3/8"', '1/4"', '1/8"')))).not.toContain("0.244–0.250");
  });
});
