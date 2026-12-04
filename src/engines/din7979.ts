/*
 * DIN 7979 — the TAPPED HOLE of a parallel pin with internal thread (Type C and Type D).
 *
 * ⭐ ASKED FOR BY NIV, 2026-09-16, on `97355A571`: *"the sketch is great but the bore length and it
 * tolerance missing."* He is right that the bore is absent — McMaster prints only `Thread Size`
 * (`M8 x 1.25 mm`) and nothing about how deep the hole goes or how wide it is drilled. DIN 7979
 * Table 1 tabulates all of it, keyed by the pin's nominal diameter d1.
 *
 * ⚠⚠ AND THE HALF OF THE REQUEST THAT CANNOT BE SERVED, BECAUSE THE DIMENSION HAS NO SUCH NUMBER:
 * **there is no bore length TOLERANCE.** `t2` is tabulated as a MINIMUM ("t2 min." in the row
 * header) with no upper limit, and `t1` is tabulated with no tolerance at all. A ± on either would
 * be invented, which is the one thing this project exists not to do. So the bore ships as the
 * standard states it — a depth, a minimum depth and a drill diameter — and the panel says so.
 * 📌 This is the same shape as `t2` on ISO 8735 and it is not an omission in our reading: DIN 7168
 * medium (cited in DIN 7979 clause 3, "Permissible deviations for dimensions without tolerance
 * indication") is what actually governs the untoleranced ones, and we do not hold DIN 7168.
 *
 * ── PROVENANCE ────────────────────────────────────────────────────────────────────────────────
 * DIN 7979, February 1977, Table 1 — the English-language edition ("Parallel Pins with Internal
 * Thread"), supplied by Niv as two page screenshots and committed to `MyDocs- might help/DIN 7979/`.
 * ⚠ READ AT 4–5× ZOOM, and that was not optional: at 1× the `t1` row plausibly reads `16` for
 * d1 = 16, and at 4× it is unambiguously `12`. Every row below was transcribed from a 5× crop and
 * cross-checked on the overlap between two separate crops (the left crop covers d1 6–25 and the
 * right crop d1 20–80; the two columns they share, 20 and 25, agree on all five rows).
 *
 * ⭐⭐ CORROBORATED BY McMASTER'S OWN PRINTED THREAD, on both live SKUs (§0a-37):
 *   `97355A571` Ø16 mm prints `Thread Size: M8 × 1.25 mm`  → Table 1 d1=16 gives d2 = M8   ✓
 *   `98432A286` Ø8 mm  prints `Thread Size: M5 × 0.8 mm`   → Table 1 d1=8  gives d2 = M5   ✓
 * The pitch in each case is the coarse-series pitch for that thread, which is what McMaster prints.
 * ⇒ The column we can check against data we did not write is right on both pages, which is what
 * licenses the columns we cannot check.
 *
 * ⛔ DIN 7979 ONLY — NOT ISO 8735, though they are the "same" article. **They disagree here too**,
 * and that is the whole lesson of v0.9.36/37: at d1 = 16 DIN 7979 gives t1 = 12 and t2 min = 20,
 * while ISO 8735 gives t1 = 16 and t2 min = 25. McMaster's pages cite DIN 7979D, so the DIN governs.
 * ⛔ NO INTERPOLATION. The lookup is exact-match on d1. A pin at an untabulated diameter gets
 * nothing — interpolating a hole depth would be inventing a dimension, and the failure mode is a
 * buyer drilling to a number no standard states.
 */

export const DIN_7979_BORE_STANDARD = "DIN 7979 Table 1 (tapped hole)";

export interface Din7979Bore {
  /** Nominal pin diameter d1, mm — the table's key. */
  d1: number;
  /** d2 — the thread, e.g. "M8". */
  thread: string;
  /** d3 — the drilled hole diameter, mm. */
  drillDiaMm: number;
  /** t1 — the threaded depth, mm. ⚠ No tolerance is stated for this. */
  threadDepthMm: number;
  /** t2 — the drilled depth, mm. ⚠ A MINIMUM, not a nominal, and with no upper limit. */
  drilledDepthMinMm: number;
  /** t3 — the countersink/chamfer at the mouth, mm. ⚠ No tolerance stated. */
  chamferMm: number;
}

/* DIN 7979:1977 Table 1, transcribed from the 5× crops. Columns in the standard's own order.
 * [d1, d2, d3, t1, t2 min, t3] */
const DIN7979_TABLE_1: ReadonlyArray<readonly [number, string, number, number, number, number]> = [
  [6,  "M4",  4.3,  6,  10, 1],
  [8,  "M5",  5.3,  8,  12, 1.2],
  [10, "M6",  6.4,  10, 16, 1.2],
  [12, "M6",  6.4,  10, 16, 1.2],
  [14, "M8",  8.4,  12, 20, 1.2],
  [16, "M8",  8.4,  12, 20, 1.5],
  [20, "M10", 10.5, 16, 25, 1.5],
  [25, "M16", 17,   24, 34, 2],
  [30, "M20", 21,   30, 42, 2],
  [40, "M20", 21,   30, 42, 2.5],
  [50, "M24", 25,   36, 50, 2.5],
  [60, "M30", 31,   40, 56, 3.2],
  [70, "M36", 37,   54, 71, 4],
  [80, "M42", 43,   63, 82, 5],
];

/** Shortest and longest nominal pin diameter the table covers, mm. */
export const DIN7979_MIN_DIA = 6;
export const DIN7979_MAX_DIA = 80;

/**
 * The tapped-hole dimensions DIN 7979 Table 1 gives for a pin of nominal diameter `d1mm`.
 *
 * Exact match only — returns null for any diameter the table does not list, rather than
 * interpolating. See the ⛔ note above: a made-up hole depth is a dimension a buyer would drill to.
 */
export function din7979Bore(d1mm: number): Din7979Bore | null {
  if (!Number.isFinite(d1mm)) return null;
  for (const [d1, thread, d3, t1, t2, t3] of DIN7979_TABLE_1) {
    // Tolerant compare only against float noise, never a real size gap.
    if (Math.abs(d1 - d1mm) < 1e-6) {
      return {
        d1, thread, drillDiaMm: d3, threadDepthMm: t1,
        drilledDepthMinMm: t2, chamferMm: t3,
      };
    }
  }
  return null;
}

export default din7979Bore;
