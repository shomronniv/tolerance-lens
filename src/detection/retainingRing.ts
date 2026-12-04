/* Retaining-ring page reader (DIN 471 / DIN 472).
 *
 * McMaster's ring pages carry structured fields, captured live on 98541A118 (DIN 471, 10 mm shaft)
 * and 97250A280 (DIN 472 heavy duty, 70 mm bore), 2026-10-21:
 *   Retaining Ring Type   External | Internal
 *   For OD / For ID       "10 mm"          — the shaft / bore Ø the ring is for (d1)
 *   For Groove ▸ Diameter, Diameter Tolerance, Width [, Width Tolerance] — d2 and m
 *   Ring ▸ ID | OD, ID Tolerance | OD Tolerance, Thk., Thk. Tolerance   — d3 and s with bands
 * The groove width's band is printed on some pages and not others: 98541A118 (DIN 471) prints m
 * bare, 98455A120 (DIN 472 normal, captured 2026-10-22) prints "0 mm to 0.15 mm". The panel's
 * oracle compares every band the page does print against the DIN table. */
import { getSpecs, groupedValue, productName, specValue } from "./detect";
import type { RingStandard } from "../engines/retainingRing";

export interface RingPrinted {
  value: number | null;
  /** [lower, upper] deviation in mm, as McMaster prints it ("-0.06 mm to 0 mm"). */
  tol: readonly [number, number] | null;
}

export interface RingPage {
  /** DIN 471 / DIN 472 when the page cites one, else null. */
  standard: RingStandard | null;
  /** The page's own `Specifications Met`, verbatim (for naming a standard we don't cover). */
  cited: string;
  kind: "external" | "internal" | null;
  /** Shaft (471) or bore (472) Ø in mm; null when the page gives none or gives it in inches. */
  d1: number | null;
  /** "Heavy Duty" title or `Performance: High Load` — DIN 471/472 HEAVY type, a different table. */
  heavy: boolean;
  /** `Retaining Ring Style`, verbatim ("Tapered" on the standard rings). */
  style: string;
  groove: RingPrinted;      // d2
  grooveWidth: RingPrinted; // m — band printed on some pages only
  free: RingPrinted;        // d3 — Ring ID on a shaft ring, Ring OD on a bore ring
  thickness: RingPrinted;   // s
}

function mm(v: string): number | null {
  const m = /^\s*(\d+(?:\.\d+)?)\s*mm\s*$/i.exec(v);
  return m ? parseFloat(m[1]!) : null;
}

function tol(v: string): readonly [number, number] | null {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*mm\s+to\s+(-?\d+(?:\.\d+)?)\s*mm\s*$/i.exec(v);
  return m ? [parseFloat(m[1]!), parseFloat(m[2]!)] : null;
}

function printed(group: string, label: string): RingPrinted {
  return { value: mm(groupedValue(group, label)), tol: tol(groupedValue(group, label + " Tolerance")) };
}

/** Null unless the page is a retaining ring (McMaster's own `Retaining Ring Type` field). */
export function detectRetainingRing(): RingPage | null {
  const s = getSpecs();
  const type = (s["Retaining Ring Type"] || "").trim();
  if (!type) return null;
  const cited = specValue("Specifications Met");
  const standard: RingStandard | null =
    /\bDIN\s?471\b/i.test(cited) ? "DIN 471" : /\bDIN\s?472\b/i.test(cited) ? "DIN 472" : null;
  const kind = /^external/i.test(type) ? "external" : /^internal/i.test(type) ? "internal" : null;
  const free = kind === "internal" ? printed("Ring", "OD") : printed("Ring", "ID");
  return {
    standard, cited, kind,
    d1: mm(kind === "internal" ? s["For ID"] || "" : s["For OD"] || ""),
    heavy: /heavy[- ]duty/i.test(productName() + " " + document.title) || /high load/i.test(s["Performance"] || ""),
    style: (s["Retaining Ring Style"] || "").trim(),
    groove: printed("For Groove", "Diameter"),
    grooveWidth: printed("For Groove", "Width"),
    free,
    thickness: printed("Ring", "Thk."),
  };
}
