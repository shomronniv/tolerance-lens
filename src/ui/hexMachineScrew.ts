/* ⭐ HEX HEAD MACHINE SCREWS, INCH — ASME B18.6.3 regular hex head (0.9.64, session 49).
 * Engine: src/engines/hexMachineScrew.ts.
 *
 * `detectHexHeadStyle()` turns every page citing ASME B18.6.3 away from the B18.2.1 hex tables (a
 * #10 machine screw's head is 5/16", not a cap screw's); this section is where those pages land.
 * Served only when the page is inch, says `Fastener Head Type: Hex` (not Flanged), cites ASME B18.6.3,
 * isn't heavy, and BOTH its printed head Width and Height are the regular row's maxima in 64ths.
 * ⚠ McMaster's 92620A family runs #4–#10 on B18.6.3 heads and 1/4" up on B18.2.1 heads under one
 * citation; the printed 7/16" width of its 1/4" rows fails this gate and they stay unserved. At 1/2" the
 * widths coincide (3/4") and only the height (13/32" vs a cap screw's 5/16") tells them apart. */
import type { DimensionSpec } from "../types";
import { getSpecs, specValue, groupedValue, detectLengthInch } from "../detection/detect";
import { parseThreadSize } from "../engines/thread";
import { lookupHexMachineHead, to64ths, B1863_HEX } from "../engines/hexMachineScrew";
import { asmeB1863Length } from "../engines/screwLength";
/* Called at render time only, so the panel ↔ hexMachineScrew import cycle is safe. */
import { withheldLength } from "./panel";
import { renderGapRows } from "./dimensions";
import { renderSketch, calloutLabels } from "./sketch";

function inch(v: string): number | null {
  const t = (v || "").replace(/["″]/g, "").trim();
  let m = /^(\d+)[\s-]+(\d+)\/(\d+)$/.exec(t);
  if (m) return +m[1]! + +m[2]! / +m[3]!;
  m = /^(\d+)\/(\d+)$/.exec(t);
  if (m) return +m[1]! / +m[2]!;
  m = /^(\d*\.?\d+)$/.exec(t);
  return m ? parseFloat(m[1]!) : null;
}
const eq = (a: number, b: number) => Math.abs(a - b) < 0.0006;
function spec(key: string, label: string, symbol: string, nominal: number, min: number, max: number, dp = 3): DimensionSpec {
  return {
    key, callout: "", label, symbol, unit: "in", dp, nominal, min, max,
    upperUm: Math.round((max - nominal) * 25400), lowerUm: Math.round((min - nominal) * 25400), source: B1863_HEX,
  };
}

let servedSources: string | null = null;

export function hexMachineScrewSection(): string {
  servedSources = null;
  const s = getSpecs();
  if (!/^hex$/i.test((s["Fastener Head Type"] || "").trim())) return "";
  if (/^heavy$/i.test((s["Hex Head Profile"] || "").trim())) return "";
  if (!/ASME\s?B18\.6\.3(?![\d.])/i.test(s["Specifications Met"] || "")) return "";
  const p = parseThreadSize(specValue("Thread Size"));
  if (!p || p.system !== "unified") return "";
  const row = lookupHexMachineHead(p.size);
  const w = inch(groupedValue("Head", "Width") || specValue("Width"));
  const h = inch(groupedValue("Head", "Height") || specValue("Height"));
  if (!row || w == null || h == null) return "";
  if (!eq(w, to64ths(row.aMax)) || !eq(h, to64ths(row.hMax))) return "";   // not this table's head

  const dims: DimensionSpec[] = [
    spec("across-flats", "Width across flats", "A", row.aMax, row.aMin, row.aMax),
    { ...spec("across-corners", "Width across corners", "W", row.wMin, row.wMin, row.wMin),
      nominalOnly: "ASME B18.6.3 gives the width across corners as a minimum only.", singleLabel: "min only" },
    spec("head-height", "Head height", "H", row.hMax, row.hMin, row.hMax),
  ];
  const lengthIn = detectLengthInch();
  if (lengthIn != null) {
    const m = asmeB1863Length(row.d, lengthIn);
    if (m) dims.push({ ...spec("length", "Length", "L", m.nominal, m.min, m.max), source: m.standard });
    else {
      const wl = withheldLength("ASME B18.6.3 tabulates no length tolerance for this size at this length.", "in");
      if (wl) dims.push(wl);
    }
  }
  const keys = dims.map((d) => d.key);
  const L = calloutLabels("hex-bolt", keys,
    { "across-flats": "A", "across-corners": "W", "head-height": "H", "length": "L" });
  const lettered = dims.map((d) => {
    const x = { ...d, callout: L[d.key]! };
    delete (x as { symbol?: string }).symbol;
    return x;
  });
  servedSources = "<b>ASME B18.6.3</b> regular hex head machine screw, " + p.label + ". Head: CDE Fasteners " +
    "(B18.6.3-2024), torqbolt and Jet Fitting (B18.6.3-2010), agreeing on every number shown. " +
    "Length: B18.6.3 para. 3.4. The width and height McMaster prints were checked against the same row.";
  return '<div class="mtol-section-title">Tolerances — not on the page</div>' +
    renderSketch("hex-bolt", keys, L) +
    renderGapRows(lettered, "ASME B18.6.3 regular hex head, " + p.label + ". McMaster prints this row’s " +
      "maximum width and height rounded to 1/64\", which is how the page was matched to the machine-screw " +
      "table rather than a B18.2.1 cap screw." +
      (/slot/i.test(s["Drive Style"] || "") ? " Slot dimensions aren’t shown: the sources disagree on them." : ""));
}

export function hexMachineScrewSources(): string | null { return servedSources; }
