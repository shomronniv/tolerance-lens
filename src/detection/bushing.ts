/* SLEEVE BEARINGS / WRAPPED BUSHES (0.9.60). What the page says about a plain bearing, and nothing
 * more — whether ISO 3547 applies is `src/ui/bushing.ts`'s call.
 * McMaster's fields, read on `6679K12` (Dry-Running Metal-Reinforced PTFE Sleeve Bearing, Steel
 * Shell, Bronze-Backed, 8 mm shaft): `Plain Bearing Type: Sleeve`, `Material: PTFE`, `Backing
 * Material: Bronze`, `Shell Material: Steel`, `For Shaft Diameter: 8 mm`, `For Housing ID: 10 mm`,
 * `ID: 8 mm`, `OD: 10.025 mm`, `OD Tolerance: 0 mm to 0.03 mm`, `Length Tolerance: -0.25 mm to
 * 0.25 mm`, `System of Measurement: Metric`. Kept out of detect.ts so parallel work there merges. */
import { getSpecs, productName } from "./detect";

export interface SleeveBearingPage {
  flanged: boolean;
  metric: boolean;
  citesIso3547: boolean;
  /** PTFE lining + bronze backing + steel shell — the ISO 3547-4 "P1" metal-polymer construction. */
  ptfeSteelBacked: boolean;
  /** "Oil-embedded" / sintered / solid — a plain bearing that is not a wrapped bush. */
  material: string;
  /** `Shell Material`, verbatim — "Steel" on 6679K12, "6061 Aluminum" on the flanged 7751K73. */
  shell: string;
  di: number | null;
  doNom: number | null;
  /** The OD band McMaster prints, as absolute mm limits — null when it prints none. */
  printedOd: { min: number; max: number } | null;
  printsLengthTol: boolean;
  lengthMm: number | null;
  flangeOd: number | null;
  flangeThk: number | null;
}

function mm(v: string | undefined): number | null {
  const m = /^\s*(\d+(?:\.\d+)?)\s*mm\b/i.exec(v || "");
  return m ? parseFloat(m[1]!) : null;
}

/* "0 mm to 0.03 mm", "-0.25 mm to 0.25 mm" */
function band(v: string | undefined): { lo: number; hi: number } | null {
  const m = /(-?\d*\.?\d+)\s*mm\s+to\s+(-?\d*\.?\d+)\s*mm/i.exec(v || "");
  return m ? { lo: parseFloat(m[1]!), hi: parseFloat(m[2]!) } : null;
}

export function detectSleeveBearing(): SleeveBearingPage | null {
  const s = getSpecs();
  const name = productName();
  const plainType = s["Plain Bearing Type"] || "";
  if (!/sleeve/i.test(plainType) && !/\bsleeve bearings?\b/i.test(name)) return null;
  const metric = /metric/i.test(s["System of Measurement"] || "") ||
    (mm(s["For Shaft Diameter"]) != null && !/inch/i.test(s["System of Measurement"] || ""));
  const od = mm(s["OD"]);
  const odTol = band(s["OD Tolerance"]);
  return {
    flanged: /flanged/i.test(plainType) || /\bflanged\b/i.test(name),
    metric,
    citesIso3547: /ISO\s?3547/i.test(s["Specifications Met"] || ""),
    ptfeSteelBacked: /ptfe/i.test(s["Material"] || "") && /steel/i.test(s["Shell Material"] || "") &&
      /bronze/i.test(s["Backing Material"] || ""),
    material: (s["Material"] || s["Bearing Material"] || "").trim(),
    shell: (s["Shell Material"] || "").trim(),
    di: mm(s["ID"]) ?? mm(s["For Shaft Diameter"]),
    doNom: mm(s["For Housing ID"]),
    printedOd: od != null && odTol ? { min: od + odTol.lo, max: od + odTol.hi } : null,
    printsLengthTol: !!(s["Length Tolerance"] || "").trim(),
    lengthMm: mm(s["Length"]),
    flangeOd: mm(s["Flange OD"]),
    flangeThk: mm(s["Flange Thickness"]),
  };
}
