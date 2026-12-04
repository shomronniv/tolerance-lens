/*
 * ISO 3547-1 WRAPPED BUSHES (metal-polymer "DU"-type, PTFE-lined steel-backed) — 0.9.60 bushings.
 *
 * Every number here is in THREE published copies, recorded table by table in SOURCING_BUSHINGS.md:
 *   [ISO]  ISO 3547-1:1999 itself (iTeh preview, full tables): Table 3 (wall s3, series A–D),
 *          Table 6 (outside Ø Do, test A), §4 (assembled inside Ø formula, "H7 is recommended").
 *   [DU]   Glacier Garlock DU/DU-B Designer's Handbook, "Dimensions and Tolerances according to
 *          ISO 3547" — the per-size tables (wall S3, housing DH, shaft DJ, assembled Di,a), 2–300 mm.
 *   [PG]   Schaeffler PERMAGLIDE "Play calculation in accordance with ISO tolerances", Tab. 1
 *          (fits), Tab. 2 (Do), Tab. 3 (s3, "DIN ISO 3547-1, Table 3, row B").
 *
 * ⚠ SERIES B ONLY. ISO 3547-1 Table 3 NOTE 1: bushes of material P1 (PTFE-based lining, ISO 3547-4)
 * "can only be supplied to Series B". That is the family McMaster sells as PTFE-lined, bronze-
 * backed with steel shell. Series D (P2, acetal/POM) and the copper-alloy rows are NOT served.
 *
 * ⚠ The shaft is NOT in ISO 3547 ("the shaft diameter depends on the clearance required"). The
 * h6 / f7 / h8 split is the two manufacturers' recommendation [DU]+[PG], and is labelled so.
 */
import { compute } from "./iso286";

export const ISO3547_STANDARD = "ISO 3547-1";
export const SHAFT_SOURCE = "GGB DU / Permaglide P10 recommendation";

/** ISO 3547-1 Table 3, series B — wall s3 deviations in µm, by nominal wall (and Do for 2.5 mm).
 *  [ISO] Table 3 = [DU] S3 columns = [PG] Tab. 3, every band. */
export function wallSeriesB(s3: number, doMm: number): { upperUm: number; lowerUm: number } | null {
  const eq = (a: number) => Math.abs(s3 - a) < 1e-6;
  if (eq(0.75)) return { upperUm: 0, lowerUm: -20 };
  if (eq(1)) return { upperUm: 5, lowerUm: -20 };
  if (eq(1.5)) return { upperUm: 5, lowerUm: -25 };
  if (eq(2)) return { upperUm: 5, lowerUm: -30 };
  if (eq(2.5)) {
    if (doMm <= 80) return { upperUm: 5, lowerUm: -40 };
    if (doMm <= 120) return { upperUm: -10, lowerUm: -60 };
    return { upperUm: -35, lowerUm: -85 };
  }
  return null;
}

/** ISO 3547-1 Table 6, steel and steel/bearing-material bushes — Do deviations (µm) under test A.
 *  [ISO] Table 6 = [PG] Tab. 2 up to Do 140. ⚠ Above 140 the 1999 edition (+225/+125) and
 *  Permaglide (+170/+100 to 180, +210/+130 to 250) disagree, so nothing is served there. */
const DO_TABLE: ReadonlyArray<readonly [number, number, number]> = [
  [10, 55, 25], [18, 65, 30], [30, 75, 35], [50, 85, 45], [80, 100, 55], [120, 120, 70], [140, 170, 100],
];
export function outsideDiameterDev(doMm: number): { upperUm: number; lowerUm: number } | null {
  for (const [hi, up, lo] of DO_TABLE) if (doMm <= hi) return { upperUm: up, lowerUm: lo };
  return null;
}

/** Housing bore: H6 up to Do 5.5 mm, H7 above — [DU] DH column and [PG] Tab. 1 agree.
 *  (ISO 3547-1 itself only says "H7 is recommended".) */
export function housingClass(doMm: number): "H6" | "H7" { return doMm <= 5.5 ? "H6" : "H7"; }

/** Shaft: h6 below 5 mm, f7 from 5 to under 80, h8 from 80 — [DU] DJ column and [PG] Tab. 1 (P10). */
export function shaftClass(diMm: number): "h6" | "f7" | "h8" {
  return diMm < 5 ? "h6" : diMm < 80 ? "f7" : "h8";
}

const NOMINAL_WALLS = [0.75, 1, 1.5, 2, 2.5];

export interface Iso3547Bush {
  di: number; doNom: number; s3: number;
  /** Do limits before press-fit (test A), mm. */
  doMin: number; doMax: number; doDev: { upperUm: number; lowerUm: number };
  s3Min: number; s3Max: number; s3Dev: { upperUm: number; lowerUm: number };
  housing: { cls: string; min: number; max: number; upperUm: number; lowerUm: number };
  /** Inside Ø after pressing into that housing — ISO 3547-1 §4: DH max − 2·s3 min / DH min − 2·s3 max. */
  idMin: number; idMax: number;
  shaft: { cls: string; min: number; max: number; upperUm: number; lowerUm: number };
  clearanceMin: number; clearanceMax: number;
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** The whole ISO 3547-1 series-B picture for a bush of inside Ø `di` and outside Ø `doNom`, or null
 *  when the pair isn't a standard wall (s3 = (Do − Di)/2 must be 0.75, 1, 1.5, 2 or 2.5 mm) or Do
 *  is past the two-source range (≤ 140 mm). */
export function lookupBush(di: number, doNom: number): Iso3547Bush | null {
  if (!(di > 0) || !(doNom > di)) return null;
  const s3 = r3((doNom - di) / 2);
  if (!NOMINAL_WALLS.some((w) => Math.abs(w - s3) < 1e-6)) return null;
  const doDev = outsideDiameterDev(doNom);
  const s3Dev = wallSeriesB(s3, doNom);
  if (!doDev || !s3Dev) return null;
  const s3Min = r3(s3 + s3Dev.lowerUm / 1000), s3Max = r3(s3 + s3Dev.upperUm / 1000);
  const h = compute(doNom, housingClass(doNom));
  const sh = compute(di, shaftClass(di));
  const idMin = r3(h.lower_mm - 2 * s3Max), idMax = r3(h.upper_mm - 2 * s3Min);
  return {
    di, doNom, s3,
    doMin: r3(doNom + doDev.lowerUm / 1000), doMax: r3(doNom + doDev.upperUm / 1000), doDev,
    s3Min, s3Max, s3Dev,
    housing: { cls: h.cls, min: h.lower_mm, max: h.upper_mm, upperUm: h.upper_um, lowerUm: h.lower_um },
    idMin, idMax,
    shaft: { cls: sh.cls, min: sh.lower_mm, max: sh.upper_mm, upperUm: sh.upper_um, lowerUm: sh.lower_um },
    clearanceMin: r3(idMin - sh.upper_mm), clearanceMax: r3(idMax - sh.lower_mm),
  };
}
