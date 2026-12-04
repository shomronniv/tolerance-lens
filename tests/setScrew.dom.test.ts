// @vitest-environment jsdom
/*
 * ASME B18.3 inch hex socket set screws (0.9.63, session 43). Spec rows copied verbatim from two live
 * product pages read 2026-11-01 (signed in; no account data in these rows): 91375A532 (1/4"-20 ×
 * 3/16") and 91375A018 (1-64 × 1/8").
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache, detectPartType } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";
import { renderSketch, setScrewLayout } from "../src/ui/sketch";
import { setScrewSizeKey, cupPoint, setScrewLengthTol, SET_SCREW_SIZES } from "../src/engines/setScrew";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});
beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); });

const tail: SpecRow[] = [
  ["Hardness", "Rockwell C45"], ["Fastener Head Type", "Headless"],
];
const REAL_91375A532: SpecRow[] = [
  ["Tip Type", "Cup"], ["Material", "Black-Oxide Alloy Steel"], ["Thread Size", '1/4"-20'], ["Length", '3/16"'],
  ["Drive Size", '1/8"'], ...tail, ["Screw Size Decimal Equivalent", '0.250"'],
  ["Specifications Met", "ASME B18.3, ASTM F912"], ["System of Measurement", "Inch"], ["Thread Direction", "Right Hand"],
  ["Thread Fit", "Unified Standard Class 3A"], ["Thread Spacing", "Coarse"], ["Thread Type", "UNC"],
  ["Country of Origin", "United States"],
];
const T_91375A532 = 'Alloy Steel Cup-Tip Set Screw, Black Oxide, 1/4"-20 Thread, 3/16" Long';
const REAL_91375A018: SpecRow[] = [
  ["Tip Type", "Cup"], ["Material", "Black-Oxide Alloy Steel"], ["Thread Size", "1-64"], ["Length", '1/8"'],
  ["Drive Size", '0.035"'], ...tail, ["Screw Size Decimal Equivalent", '0.073"'],
  ["Specifications Met", "ASME B18.3, ASTM F912"], ["System of Measurement", "Inch"], ["Thread Direction", "Right Hand"],
  ["Thread Fit", "Unified Standard Class 3A"], ["Thread Spacing", "Coarse"], ["Thread Type", "UNC"],
  ["Country of Origin", "Taiwan"],
];
const T_91375A018 = 'Alloy Steel Cup-Tip Set Screw, Black-Oxide, 1-64 Thread, 1/8" Long';

function open(sku: string, _label: string, title: string, rows: SpecRow[]): HTMLElement {
  renderPage("/" + sku + "/", title, rows);
  resetSpecCache(); buildPanel();
  return document.getElementById("mtol-out")!;
}
const text = (el: Element | null) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const row = (out: HTMLElement, key: string) => text(out.querySelector('tr[data-dim-key="' + key + '"]'));

describe("engine", () => {
  it("size keys", () => {
    expect(setScrewSizeKey('1/4"-20')).toBe("1/4");
    expect(setScrewSizeKey("1-64")).toBe("No. 1");
    expect(setScrewSizeKey("10-32")).toBe("No. 10");
    expect(setScrewSizeKey('1"-8')).toBe("1");
    expect(setScrewSizeKey('1-1/8"-7')).toBe("1-1/8");
  });
  it("cup point: 1/4 = 0.118–0.132, No. 1 = 0.033–0.040; 24 sizes", () => {
    expect(cupPoint("1/4")).toEqual({ max: 0.132, min: 0.118 });
    expect(cupPoint("No. 1")).toEqual({ max: 0.04, min: 0.033 });
    expect(SET_SCREW_SIZES).toHaveLength(24);
  });
  it("length tolerance bands, and none over 6 in.", () => {
    expect(setScrewLengthTol(0.625)).toBe(0.01);
    expect(setScrewLengthTol(0.75)).toBe(0.02);
    expect(setScrewLengthTol(2)).toBe(0.02);
    expect(setScrewLengthTol(3)).toBe(0.03);
    expect(setScrewLengthTol(6.5)).toBeNull();
  });
});

describe("91375A532 — 1/4\"-20 × 3/16\" cup point (live)", () => {
  it("leads with the set-screw table: socket J, cup point C, length L", () => {
    const out = open("91375A532", "Cup-Point Set Screw", T_91375A532, REAL_91375A532);
    expect(detectPartType()).toBe("thread");
    expect(text(out)).not.toContain("Set screw dimensions — not covered yet");
    expect(row(out, "socket-size")).toContain("0.1250–0.1270");
    expect(row(out, "cup-dia")).toContain("0.118–0.132");
    expect(row(out, "length")).toContain("+0.0100 / -0.0100");
    expect(row(out, "length")).toContain("0.1775–0.1975");
    expect(text(out.querySelector("svg.mtol-sketch"))).toBe("DJCL");
    /* Thread class 3A on 1/4"-20: max = basic 0.2500, min = max - 0.060 × (1/20)^(2/3) = 0.2419. */
    expect(row(out, "major-dia")).toContain("0.2419–0.2500");
  });
  it("Sources opens on the set screw's provenance", () => {
    open("91375A532", "Cup-Point Set Screw", T_91375A532, REAL_91375A532);
    expect(text(document.getElementById("mtol-page-src"))).toContain("ASME B18.3");
  });
});

describe("91375A018 — No. 1-64 × 1/8\" (live)", () => {
  it("serves the 0.035 key's J and the No. 1 cup point", () => {
    const out = open("91375A018", "Cup-Point Set Screw", T_91375A018, REAL_91375A018);
    expect(row(out, "socket-size")).toContain("0.0350–0.0355");
    expect(row(out, "cup-dia")).toContain("0.033–0.040");
  });
});

describe("sketch proportions (Niv, 0.9.63: 3/16\" long on a 1/4\" thread drawn as a long rod)", () => {
  const circleDia = (svg: Element) => 2 * Number(svg.querySelector("circle")!.getAttribute("r"));
  /* The body outline runs M(x0+3),top H(x1-3) L(x1),... so x1 and x0 are read straight off it. */
  const bodyLen = (svg: Element) => {
    const d = svg.querySelector("path.mtol-sk-body")!.getAttribute("d")!;
    const xs = Array.from(d.matchAll(/[MLH](-?[\d.]+)/g)).map((m) => Number(m[1]));
    return Math.max(...xs) - Math.min(...xs);
  };
  it("91375A532 draws shorter than it is wide: 3/16 long ÷ 1/4 Ø = 0.75", () => {
    const out = open("91375A532", "Cup-Point Set Screw", T_91375A532, REAL_91375A532);
    const svg = out.querySelector("svg.mtol-sketch")!;
    expect(bodyLen(svg) / circleDia(svg)).toBeCloseTo(0.75, 1);
  });
  it("91375A018 draws longer than it is wide: 1/8 long ÷ 0.073 Ø ≈ 1.7", () => {
    const out = open("91375A018", "Cup-Point Set Screw", T_91375A018, REAL_91375A018);
    const svg = out.querySelector("svg.mtol-sketch")!;
    expect(bodyLen(svg) / circleDia(svg)).toBeCloseTo(0.125 / 0.073, 1);
  });
  it("the same thread draws the same Ø at every length; a too-long one is shortened with a break", () => {
    const stub = setScrewLayout({ majorIn: 0.25, lengthOverDia: 0.75 });
    const long = setScrewLayout({ majorIn: 0.25, lengthOverDia: 12 });
    expect(long.dia).toBe(stub.dia);
    expect(stub.broken).toBe(false);
    expect(long.broken).toBe(true);
    document.body.innerHTML = renderSketch("set-screw", ["length"], { length: "L" }, { setScrew: { majorIn: 0.25, lengthOverDia: 12 } });
    expect(document.querySelectorAll("path.mtol-sk-body")).toHaveLength(2);
  });
  it("a bigger thread always draws bigger", () => {
    const sizes = [0.06, 0.073, 0.112, 0.19, 0.25, 0.5, 1];
    const drawn = sizes.map((majorIn) => setScrewLayout({ majorIn }).dia);
    for (let i = 1; i < drawn.length; i++) expect(drawn[i]!).toBeGreaterThan(drawn[i - 1]!);
  });
  it("the thread-class gate: no served major Ø means no D row and no D mark", () => {
    const rows = REAL_91375A532.filter((r) => r[0] !== "Thread Fit");
    const out = open("91375A532", "Cup-Point Set Screw", T_91375A532, rows);
    /* "Thread fit — advanced" keeps its own row on its assumed class, so check the set-screw table. */
    expect(text(out)).not.toContain("Thread major Ø");
    expect(text(out.querySelector("svg.mtol-sketch"))).toBe("JCL");
  });
  it("a flat tip draws no cup; a cup tip does", () => {
    const hidden = (keys: string[]) => {
      document.body.innerHTML = renderSketch("set-screw", keys);
      return document.querySelectorAll("path.mtol-sk-hidden").length;
    };
    expect(hidden(["socket-size", "length"])).toBe(1);
    expect(hidden(["socket-size", "cup-dia", "length"])).toBe(2);
  });
  it("every drawn proportion stays inside the viewBox, badges included", () => {
    for (const majorIn of [0.06, 0.073, 0.25, 0.5, 1, 2]) for (const lengthOverDia of [0.1, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 5, 8, 40]) {
      for (const cupOverDia of [0.3, 0.5, 0.7]) {
        document.body.innerHTML = renderSketch("set-screw", ["major-dia", "socket-size", "cup-dia", "length"],
          { "major-dia": "D", "socket-size": "J", "cup-dia": "C", length: "L" },
          { setScrew: { majorIn, lengthOverDia, cupOverDia, socketOverDia: 0.5 } });
        for (const b of Array.from(document.querySelectorAll("rect.mtol-sk-badge"))) {
          const x = Number(b.getAttribute("x")), y = Number(b.getAttribute("y"));
          const w = Number(b.getAttribute("width")), h = Number(b.getAttribute("height"));
          expect(x).toBeGreaterThanOrEqual(-10);
          expect(x + w).toBeLessThanOrEqual(216);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y + h).toBeLessThanOrEqual(104);
        }
        const c = document.querySelector("circle")!;
        expect(Number(c.getAttribute("cx")) + Number(c.getAttribute("r"))).toBeLessThanOrEqual(216);
      }
    }
  });
});

describe("gates", () => {
  it("a flat-tip set screw gets J and L, no cup row", () => {
    const rows = REAL_91375A532.map((r) => (r[0] === "Tip Type" ? ["Tip Type", "Flat"] : r) as SpecRow);
    const out = open("91375A532", "Flat-Point Set Screw", 'Alloy Steel Flat-Tip Set Screw, 1/4"-20 Thread, 3/16" Long', rows);
    expect(out.querySelector('tr[data-dim-key="cup-dia"]')).toBeNull();
    expect(out.querySelector('tr[data-dim-key="socket-size"]')).not.toBeNull();
  });
  it("without the ASME B18.3 citation it keeps the family headline", () => {
    const rows = REAL_91375A532.map((r) => (r[0] === "Specifications Met" ? ["Specifications Met", "ASTM F912"] : r) as SpecRow);
    const out = open("91375A532", "Cup-Point Set Screw", T_91375A532, rows);
    expect(text(out)).toContain("Set screw dimensions — not covered yet");
  });
});
