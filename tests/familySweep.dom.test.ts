// @vitest-environment jsdom
/*
 * ⭐ FAMILY SWEEP — 2026-10-18, after the first tester report (a split lock washer labelled
 * "Threaded fastener"). Every family below was routed to the wrong engine before
 * `detectOutOfScopeFamily()` / `detectIsThreadedFastener()`; several printed WRONG NUMBERS:
 * taps, dies and thread gages got the screw thread's pitch limits, helical inserts / female
 * standoffs / rod ends got assumed 2A EXTERNAL limits, and an Acme 1/4"-20 got UNC limits.
 *
 * The two `REAL_*` tables are copied verbatim from the live pages (2026-10-18). The rest use
 * McMaster's own field names (`Washer Type`, `Retaining Ring Type`, `Thread Type`, …), confirmed
 * on those real pages, with realistic titles.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { resetSpecCache, detectPartType } from "../src/detection/detect";
import { buildPanel, removeUI, resetMode } from "../src/ui/panel";
import { renderPage, type SpecRow } from "./fixtures/specTable";

Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

beforeEach(() => { removeUI(); resetMode(); resetSpecCache(); });

function open(title: string, rows: SpecRow[]): { mode: string; text: string } {
  renderPage("/12345A678/", title, rows);
  resetSpecCache();
  const mode = detectPartType();
  buildPanel();
  const text = (document.getElementById("mtol-out")?.textContent ?? "").replace(/\s+/g, " ").trim();
  return { mode, text };
}

/** 98935A034 — surfaced by Niv's own Report-this-page test (2026-10-18). */
const REAL_98935A034: SpecRow[] = [
  ["Component", "Lead Screw"], ["Thread Direction", "Right Hand"], ["Material", "Carbon Steel"],
  ["Thread Size", '5/8"-6'], ["Thread Type", "Acme"], ["Length", "6 ft."],
  ["Number of Thread Starts", "1"], ["Travel Distance per Turn", '0.167"'],
  ["Thread Fit", "Acme Class 2G"], ["Fastener Strength Grade/Class", "SAE Grade 2"],
  ["Specifications Met", "ASTM A108"], ["System of Measurement", "Inch"], ["Threading", "Fully Threaded"],
];
/** 98541A118 — DIN 471 external retaining ring; McMaster prints its tolerances itself. */
const REAL_98541A118: SpecRow[] = [
  ["Retaining Ring Type", "External"], ["Material", "Phosphate-Coated Carbon Steel"], ["For OD", "10 mm"],
  ["For Groove", ""], ["Diameter", "9.6 mm", true], ["Diameter Tolerance", "-0.06 mm to 0 mm", true],
  ["Width", "1.1 mm", true], ["Ring", ""], ["ID", "9.3 mm", true], ["ID Tolerance", "-0.36 mm to 0.1 mm", true],
  ["Thk.", "1 mm", true], ["Specifications Met", "DIN 471"], ["Retaining Ring Style", "Tapered"],
  ["System of Measurement", "Metric"],
];

describe("real pages", () => {
  it("98935A034 Acme lead screw — 'Lead screw — not covered', never screw-thread limits", () => {
    const { mode, text } = open("Carbon Steel Acme Lead Screw", REAL_98935A034);
    expect(mode).toBe("unknown");
    expect(text).toContain("Lead screw — not covered yet");
    expect(text).not.toContain("Threaded fastener");
    expect(text).not.toMatch(/pitch Ø/i);
  });
  /* Served since the DIN 471/472 family landed (tests/retainingRing.dom.test.ts has the full page).
   * It must still route as `unknown` — never to a thread or pin engine. */
  it("98541A118 retaining ring — served from DIN 471, never a thread or pin result", () => {
    const { mode, text } = open("External Retaining Ring", REAL_98541A118);
    expect(mode).toBe("unknown");
    expect(text).toContain("Groove width");
    expect(text).not.toContain("Threaded fastener");
  });
});

const T = (size: string, type?: string, fit?: string): SpecRow[] => [
  ["Thread", ""], ["Size", size, true], ...(type ? [["Type", type, true] as SpecRow] : []),
  ...(fit ? [["Fit", fit, true] as SpecRow] : []),
];

/* [label, title, rows, headline it must show]. Every one is a NO-NUMBERS result. */
const NOT_SERVED: Array<[string, string, SpecRow[], string]> = [
  ["acme lead screw 1/2-10", 'Carbon Steel Acme Lead Screw, Right Hand, 1/2"-10 Thread Size, 3 Feet Long', [...T('1/2"-10', "Acme", "Acme Class 2G"), ["Component", "Lead Screw"]], "Lead screw — not covered yet"],
  ["acme 1/4-20 — parses as UNC, must not be served as one", 'Carbon Steel Acme Lead Screw, Right Hand, 1/4"-20 Thread Size, 2 Feet Long', [...T('1/4"-20', "Acme", "Acme Class 2G"), ["Component", "Lead Screw"]], "Lead screw — not covered yet"],
  ["acme nut", 'Acme Round Nut, Right Hand, 1/2"-10 Thread Size', [...T('1/2"-10', "Acme", "Acme Class 2G"), ["Component", "Lead Screw Nut"]], "Lead screw — not covered yet"],
  ["acme thread on some other part", 'Steel Threaded Adapter, 1/4"-20 Thread Size', [...T('1/4"-20', "Acme")], "Acme thread — not covered yet"],
  ["trapezoidal lead screw", "Steel Metric Lead Screw, Tr10 x 2 mm Thread Size, 500 mm Long", [...T("Tr10 x 2 mm", "Trapezoidal")], "Lead screw — not covered yet"],
  ["ball screw", "Precision Ball Screw, 16 mm Diameter, 5 mm Travel Distance per Turn", [["Component", "Ball Screw"], ["Diameter", "16 mm"]], "Ball screw — not covered yet"],
  ["pipe fitting NPT", "Brass Threaded Pipe Fitting, Tee, 1/4 NPT Female", [["Pipe Size", "1/4"], ...T("1/4", "NPT"), ["Fitting Type", "Tee"]], "Pipe or hose fitting — not covered yet"],
  ["pipe nipple 1/4-18 NPT", "Steel Threaded Pipe Nipple, 1/4 NPT, 2 in. Long", [["Pipe Size", "1/4"], ...T('1/4"-18', "NPT")], "Pipe or hose fitting — not covered yet"],
  ["hose barb", 'Barbed Hose Fitting for 1/4" Hose ID x 1/8 NPT Male', [...T("1/8", "NPT"), ["For Hose ID", '1/4"']], "Pipe or hose fitting — not covered yet"],
  ["helical insert, no class", '18-8 Stainless Steel Helical Insert, 1/4"-20 Thread Size, 0.375" Installed Length', [...T('1/4"-20', "UNC"), ["Insert Type", "Helical Coil"]], "Thread class not stated"],
  ["female standoff, no class", 'Aluminum Hex Standoff, 8-32 Thread Size, 1/2" Long', [...T("8-32", "UNC"), ["Standoff Type", "Female-Female"]], "Thread class not stated"],
  ["spring plunger, no class", 'Threaded Spring Plunger, 1/4"-20 Thread Size, 0.11" Plunger Diameter', [...T('1/4"-20', "UNC")], "Thread class not stated"],
  ["rod end, no class", 'Steel Rod End, Female, 3/8"-24 Thread Size', [...T('3/8"-24', "UNF")], "Thread class not stated"],
  ["external retaining ring (B18.27)", 'Black-Phosphate Steel External Retaining Ring for 1/2" Shaft Diameter', [["Retaining Ring Type", "External"], ["For Shaft Diameter", '1/2"'], ["Specifications Met", "ASME B18.27.1"]], "Retaining ring — not covered yet"],
  ["internal retaining ring", 'Black-Phosphate Steel Internal Retaining Ring for 1" Bore Diameter', [["Retaining Ring Type", "Internal"], ["For Bore Diameter", '1"'], ["Specifications Met", "ASME B18.27.1"]], "Retaining ring — not covered yet"],
  ["cotter pin (B18.8.1)", 'Zinc-Plated Steel Cotter Pin, 1/8" Diameter, 1" Long', [["Pin Type", "Cotter"], ["Diameter", '1/8"'], ["Length", '1"'], ["Specifications Met", "ASME B18.8.1"]], "Cotter pin — not covered yet"],
  ["clevis pin (B18.8.1)", 'Zinc-Plated Steel Clevis Pin, 1/4" Diameter, 1" Usable Length', [["Pin Type", "Clevis"], ["Diameter", '1/4"'], ["Specifications Met", "ASME B18.8.1"]], "Clevis pin — not covered yet"],
  ["flat washer (B18.22.1)", 'Zinc-Plated Steel Washer for 1/4" Screw Size, 0.281" ID, 0.625" OD', [["Washer Type", "Flat"], ["For Screw Size", '1/4"'], ["Specifications Met", "ASME B18.22.1"]], "Washer — not covered yet"],
  ["metric split lock washer", "Steel Split Lock Washer for M6 Screw Size, 6.1 mm ID", [["Washer Type", "Split"], ["For Screw Size", "M6"], ["Specifications Met", "DIN 127"]], "Washer — not covered yet"],
  ["washer with no Washer Type field", 'Steel Washer for Number 8 Screw Size', [["For Screw Size", "No. 8"]], "Washer — not covered yet"],
  ["disc spring", 'Steel Belleville Disc Spring for 1/4" Screw Size', [["Spring Type", "Belleville"], ["For Screw Size", '1/4"']], "Spring — not covered yet"],
  ["unthreaded spacer", 'Aluminum Unthreaded Spacer for Number 10 Screw Size, 1/2" OD, 1/4" Long', [["Spacer Type", "Unthreaded"], ["For Screw Size", "No. 10"]], "Spacer — not covered yet"],
  ["solid rivet (B18.1)", 'Aluminum Solid Rivet, Round Head, 1/8" Diameter, 1/4" Long', [["Rivet Type", "Solid"], ["Diameter", '1/8"'], ["Specifications Met", "ASME B18.1.1"]], "Rivet — not covered yet"],
  ["blind rivet", 'Aluminum Blind Rivet, 1/8" Diameter, 0.188"-0.25" Material Thickness', [["Rivet Type", "Blind"], ["Diameter", '1/8"'], ["Specifications Met", "IFI-114"]], "Rivet — not covered yet"],
  ["tap (class 3B on page)", 'High-Speed Steel Tap, 1/4"-20 Thread Size, Plug Chamfer', [...T('1/4"-20', "UNC", "Class 3B"), ["Tap Type", "Plug"]], "Tool — not covered yet"],
  ["die", 'High-Speed Steel Round Adjustable Die, 1/4"-20 Thread Size', [...T('1/4"-20', "UNC", "Class 2A")], "Tool — not covered yet"],
  ["thread plug gage", 'Go/No-Go Thread Plug Gage, 1/4"-20 Thread Size, Class 2B', [...T('1/4"-20', "UNC", "Class 2B"), ["Gage Type", "Go/No-Go"]], "Tool — not covered yet"],
  ["nut driver", 'Nut Driver, 3/8" Hex Size', [["Hex Size", '3/8"']], "Tool — not covered yet"],
  ["screw extractor", "Screw Extractor, Size 3", [["For Screw Size", '1/4"-5/16"']], "Tool — not covered yet"],
  ["screw jack", "Screw Jack, 2 Ton Capacity", [["Capacity", "2 tons"]], "Screw jack — not covered yet"],
  ["shaft collar", 'Steel Clamp-On Shaft Collar for 1/2" Diameter', [["Bore Diameter", '1/2"'], ["Collar Type", "Clamp-On"]], "Shaft collar — not covered yet"],
  ["shaft coupling", 'Flexible Shaft Coupling, 1/4" x 1/4" Shaft Diameter', [["Bore Diameter", '1/4"']], "Shaft coupling — not covered yet"],
  ["sleeve bearing", 'Oil-Embedded Sleeve Bearing for 1/2" Shaft Diameter, 5/8" OD', [["For Shaft Diameter", '1/2"'], ["Bearing Type", "Sleeve"]], "Sleeve bearing — not covered yet"],
  ["ball bearing", "Ball Bearing for 8 mm Shaft Diameter, 22 mm OD", [["For Shaft Diameter", "8 mm"], ["Bearing Type", "Ball"]], "Bearing — not covered yet"],
  ["pulley", 'Timing Belt Pulley for 1/4" Shaft Diameter', [["For Shaft Diameter", '1/4"']], "Power-transmission part — not covered yet"],
];

describe("families that aren't threaded fasteners never get screw-thread or dowel numbers", () => {
  for (const [label, title, rows, want] of NOT_SERVED) {
    it(label, () => {
      const { text } = open(title, rows);
      expect(text).toContain(want);
      expect(text).not.toContain("Threaded fastener");
      expect(text).not.toMatch(/Pitch Ø \d/);
      expect(text).not.toMatch(/\bm6\b/);
    });
  }
});

describe("what must still be served", () => {
  it("a socket head screw with its class still gets pitch limits", () => {
    const { text } = open('Alloy Steel Socket Head Screw, 1/4"-20 Thread Size, 1" Long',
      [...T('1/4"-20', "UNC", "Class 3A"), ["Fastener Head Type", "Socket"]]);
    expect(text).toContain("Pitch Ø 0.2147–0.2175");
  });
  it("a threaded STUD (leveling mount, knob) is a fastener: 2A assumed, and said so", () => {
    for (const title of ['Leveling Mount, 3/8"-16 Thread Size, 1 1/2" Long Threaded Stud',
                         'Plastic Knob with Threaded Stud, 1/4"-20 Thread Size']) {
      const size = title.includes("3/8") ? '3/8"-16' : '1/4"-20';
      const { mode, text } = open(title, [...T(size, "UNC")]);
      expect(mode).toBe("thread");
      expect(text).toMatch(/assuming 2A/);
    }
  });
  it("a non-fastener whose page STATES the class is served — the class letter gives the side", () => {
    const { text } = open('18-8 Stainless Steel Helical Insert, 1/4"-20 Thread Size',
      [...T('1/4"-20', "UNC", "Class 2B"), ["Insert Type", "Helical Coil"]]);
    expect(text).toContain("Class on page: 2B (internal thread)");
  });
  it("a linear shaft still routes to ISO 286 (the shaft rule survives the title cleanup)", () => {
    const { mode } = open("1045 Carbon Steel Precision Linear Motion Shaft, 8 mm Diameter, 300 mm Long",
      [["Diameter", "8 mm"], ["Length", "300 mm"]]);
    expect(mode).toBe("iso286");
  });
  it('"Hex Head Tap Bolt" is a bolt, not a tool', () => {
    const { mode } = open('Zinc-Plated Steel Hex Head Tap Bolt, 3/8"-16 Thread Size',
      [...T('3/8"-16', "UNC", "Class 2A"), ["Fastener Head Type", "Hex"]]);
    expect(mode).toBe("thread");
  });
  it("a rivet nut is a threaded part, not a rivet", () => {
    const { text } = open("Steel Rivet Nut, 10-32 Thread Size", [...T("10-32", "UNF")]);
    expect(text).not.toContain("Rivet — not covered");
  });
});
