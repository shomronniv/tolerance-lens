/* Shoulder screws — ASME B18.3 (inch) and ISO 7379 (metric). Sourcing: SOURCING_SHOULDER.md.
 *
 * ⭐ a tester on `90278A334` (2026-10-19): "Dimensions defining the entire screw, including the
 * shoulder, are missing." That page cites NO standard and its head (k 5) and thread length (6)
 * match no ISO 7379 row, so it stays a named gap. This engine serves only a page that (a) cites
 * the standard and (b) prints the nominal dims of that standard's row — the same "printed nominal
 * must equal the table" gate the flat/button heads use (SOURCING_HEADS.md).
 *
 * ⚠⚠ McMaster sells "ISO 7379" screws whose dims are NOT the ISO 7379 row: on its ISO 7379 filter
 * (2026-10-21) the 8 mm M6 prints k 6 (ISO: 5.5), and 12 mm M10 / 24 mm M20 shoulders are not ISO
 * sizes at all (ISO: 13 / 25). Only the matching rows are served.
 * ⚠ Shoulder Ø is never served from these tables: McMaster prints its own shoulder tolerance on
 * every shoulder screw (metric −0.072/−0.01 is not ISO 7379's f9), and that printed one governs. */

export const SHOULDER_B183_STANDARD = "ASME B18.3";
export const ISO7379_STANDARD = "ISO 7379";

export interface InchShoulderRow {
  size: string;          // nominal shoulder Ø as McMaster writes it, e.g. "1/4"
  d: number;             // nominal shoulder Ø, in
  thread: string;        // "10-24"
  aMax: number; aMin: number;   // head Ø A
  hMax: number; hMin: number;   // head height H
  e: number;             // basic thread length E
}

/* ASME B18.3 (2003/2012) hexagon socket head shoulder screws. Every cell ≥ 2 independent sources:
 * Unbrako Engineering Guide p.12 · Conquest Fasteners B18.3 sheet · aftfasteners.com (B18.3-2003)
 * · torqbolt.com (mm conversion). 1/8 and 3/16 are in Conquest + torqbolt only (Unbrako's older
 * table starts at 1/4); 5/32 is in torqbolt only ⇒ withheld (not listed). */
export const B183_SHOULDER: readonly InchShoulderRow[] = [
  { size: "1/8",    d: 0.125, thread: "4-40",     aMax: 0.250, aMin: 0.235, hMax: 0.125, hMin: 0.115, e: 0.157 },
  { size: "3/16",   d: 0.1875, thread: "8-32",    aMax: 0.312, aMin: 0.296, hMax: 0.156, hMin: 0.146, e: 0.189 },
  { size: "1/4",    d: 0.25,  thread: "10-24",    aMax: 0.375, aMin: 0.357, hMax: 0.188, hMin: 0.177, e: 0.375 },
  { size: "5/16",   d: 0.3125, thread: "1/4-20",  aMax: 0.438, aMin: 0.419, hMax: 0.219, hMin: 0.209, e: 0.438 },
  { size: "3/8",    d: 0.375, thread: "5/16-18",  aMax: 0.562, aMin: 0.543, hMax: 0.250, hMin: 0.240, e: 0.500 },
  { size: "1/2",    d: 0.5,   thread: "3/8-16",   aMax: 0.750, aMin: 0.729, hMax: 0.312, hMin: 0.302, e: 0.625 },
  { size: "5/8",    d: 0.625, thread: "1/2-13",   aMax: 0.875, aMin: 0.853, hMax: 0.375, hMin: 0.365, e: 0.750 },
  { size: "3/4",    d: 0.75,  thread: "5/8-11",   aMax: 1.000, aMin: 0.977, hMax: 0.500, hMin: 0.490, e: 0.875 },
  { size: "1",      d: 1,     thread: "3/4-10",   aMax: 1.312, aMin: 1.287, hMax: 0.625, hMin: 0.610, e: 1.000 },
  { size: "1 1/4",  d: 1.25,  thread: "7/8-9",    aMax: 1.750, aMin: 1.723, hMax: 0.750, hMin: 0.735, e: 1.125 },
  { size: "1 1/2",  d: 1.5,   thread: "1 1/8-7",  aMax: 2.125, aMin: 2.095, hMax: 1.000, hMin: 0.980, e: 1.500 },
  { size: "1 3/4",  d: 1.75,  thread: "1 1/4-7",  aMax: 2.375, aMin: 2.345, hMax: 1.125, hMin: 1.105, e: 1.750 },
  { size: "2",      d: 2,     thread: "1 1/2-6",  aMax: 2.750, aMin: 2.720, hMax: 1.250, hMin: 1.230, e: 2.000 },
];

/* B18.3 thread length E tolerance: −0.020 up to and including 3/8 shoulder, −0.030 above
 * (Conquest note c · engineersedge.com note 1). Shoulder length: ±0.005 at every length
 * (Conquest note b · Unbrako p.12 drawing). */
export function b183ThreadLengthMinus(d: number): number { return d <= 0.375 + 1e-9 ? 0.020 : 0.030; }
export const B183_SHOULDER_LENGTH_PM = 0.005;

export interface MetricShoulderRow {
  ds: number;            // nominal shoulder Ø, mm
  thread: string;        // "M8"
  dkMax: number;         // head Ø max (the min is in one source only — withheld)
  kMax: number; kMin: number;
  bMax: number;          // thread length max (the min is in one source only — withheld)
}

/* ISO 7379:1983. Every cell: fasten.it ISO 7379 (10/1983) · globalfastener.com ISO 7379-1983;
 * dk max, k max and b max also Unbrako p.42. */
export const ISO7379: readonly MetricShoulderRow[] = [
  { ds: 6.5, thread: "M5",  dkMax: 10, kMax: 4.5, kMin: 4.32,  bMax: 9.75 },
  { ds: 8,   thread: "M6",  dkMax: 13, kMax: 5.5, kMin: 5.32,  bMax: 11.25 },
  { ds: 10,  thread: "M8",  dkMax: 16, kMax: 7,   kMin: 6.78,  bMax: 13.25 },
  { ds: 13,  thread: "M10", dkMax: 18, kMax: 9,   kMin: 8.78,  bMax: 16.4 },
  { ds: 16,  thread: "M12", dkMax: 24, kMax: 11,  kMin: 10.73, bMax: 18.4 },
  { ds: 20,  thread: "M16", dkMax: 30, kMax: 14,  kMin: 13.73, bMax: 22.4 },
  { ds: 25,  thread: "M20", dkMax: 36, kMax: 16,  kMin: 15.73, bMax: 27.4 },
];

/** What the page prints, already parsed. Inch values in inches, metric in mm; null = not printed. */
export interface PrintedShoulder {
  shoulderDia: number | null;
  thread: string;        // as printed, normalised by the matcher
  headDia: number | null;
  headHeight: number | null;
  threadLength: number | null;
}

/** "#10-24" / "10-24" / "1/4\"-20" / "1-1/8\"-7" → "10-24" / "1/4-20" / "1 1/8-7". */
export function normInchThread(s: string): string {
  return s.replace(/["″#]/g, "").replace(/(\d)-(\d+\/\d+)/, "$1 $2").replace(/\s+/g, " ").trim();
}

/** "M5 × 0.8 mm" → "M5". */
export function normMetricThread(s: string): string {
  return (s.match(/M\d+(?:\.\d+)?/i)?.[0] || "").toUpperCase();
}

const near = (a: number | null, b: number, tol: number) => a != null && Math.abs(a - b) <= tol;

/* Inch: the row whose shoulder Ø and thread equal the page's, and whose head Ø, head height and
 * thread length equal the page's printed nominals to 0.002" (McMaster prints fractions: 7/16 for
 * .438, 3/16 for .189). */
export function matchB183(p: PrintedShoulder): { row: InchShoulderRow | null; why: string } {
  const row = B183_SHOULDER.find((r) => near(p.shoulderDia, r.d, 0.0005));
  if (!row) return { row: null, why: "size" };
  if (normInchThread(p.thread) !== row.thread) return { row: null, why: "thread" };
  if (!near(p.headDia, row.aMax, 0.002) || !near(p.headHeight, row.hMax, 0.002) ||
      !near(p.threadLength, row.e, 0.002)) return { row: null, why: "dims" };
  return { row, why: "" };
}

/* Metric: shoulder Ø, thread, head Ø (= dk max) and head height (= k max) must equal the row, and
 * the printed thread length must not exceed b max. */
export function matchIso7379(p: PrintedShoulder): { row: MetricShoulderRow | null; why: string } {
  const row = ISO7379.find((r) => near(p.shoulderDia, r.ds, 0.001));
  if (!row) return { row: null, why: "size" };
  if (normMetricThread(p.thread) !== row.thread) return { row: null, why: "thread" };
  if (!near(p.headDia, row.dkMax, 0.001) || !near(p.headHeight, row.kMax, 0.001) ||
      p.threadLength == null || p.threadLength > row.bMax + 0.001) return { row: null, why: "dims" };
  return { row, why: "" };
}
