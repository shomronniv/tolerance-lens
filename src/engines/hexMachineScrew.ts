/* ⭐ HEX HEAD MACHINE SCREWS, INCH — ASME B18.6.3 regular hex head (0.9.64, session 49).
 *
 * Plain (unslotted or slotted) REGULAR hex heads only. Columns: A width across flats max/min,
 * W width across corners min (the standard gives no max), H head height max/min.
 *
 * Sources, cell for cell (SOURCING_HEX_MACHINE.md):
 *   1. torqbolt.com "ASME B18.6.3 Plain and Slotted Hexagon Head Machine Screws"   #1–3/8
 *   2. CDE Fasteners `machinehexhds.pdf`, "Hex Heads and Hex Washer Heads for Machine Screws",
 *      ASME B18.6.3-2024 (Jul. 2026 sheet)                                         #2–1/2
 *   3. Jet Fitting "Hex & Hex Washer Heads for Self-Tapping & Self-Drilling Screws", ASME
 *      B18.6.3-2010 (Sthexhd.pdf) — B18.6.3 covers tapping-screw heads too since 2010  #4–1/2
 * Every row below is in at least two of them, all agreeing to the thousandth. Left out:
 *   #1, #3      torqbolt only
 *   #8, 1/4 LARGE ("special") heads — CDE's 1/4 special and torqbolt's 1/4 large disagree on W
 *               (0.484 vs 0.477) and the sources give the large #8 different heights.
 *   slot width / depth — torqbolt and CDE disagree on T at most sizes.
 *   HEX WASHER heads (F, U) — double-sourced (CDE + Jet agree), but no McMaster page seen prints a
 *               washer head that matches them (session 49: the 90316A "flanged slotted" screws cite
 *               B18.6.3 and print a smaller flange and a taller head than the table), so not served.
 */
export interface HexMachineHead {
  size: string;       // "#6", "1/4"
  d: number;          // basic major Ø, inches
  aMax: number; aMin: number;
  wMin: number;
  hMax: number; hMin: number;
}

// [label, d, aMax, aMin, wMin, hMax, hMin]
const ROWS: Array<[string, number, number, number, number, number, number]> = [
  ["#2", 0.086, 0.125, 0.120, 0.134, 0.050, 0.040],
  ["#4", 0.112, 0.188, 0.181, 0.202, 0.060, 0.049],
  ["#5", 0.125, 0.188, 0.181, 0.202, 0.070, 0.058],
  ["#6", 0.138, 0.250, 0.244, 0.272, 0.093, 0.080],
  ["#8", 0.164, 0.250, 0.244, 0.272, 0.110, 0.096],
  ["#10", 0.190, 0.312, 0.305, 0.340, 0.120, 0.105],
  ["#12", 0.216, 0.312, 0.305, 0.340, 0.155, 0.139],
  ["1/4", 0.250, 0.375, 0.367, 0.409, 0.190, 0.172],
  ["5/16", 0.3125, 0.500, 0.489, 0.545, 0.230, 0.208],
  ["3/8", 0.375, 0.562, 0.551, 0.614, 0.295, 0.270],
  ["1/2", 0.500, 0.750, 0.735, 0.820, 0.400, 0.367],
];

export const B1863_HEX = "ASME B18.6.3 (regular hex head)";

export function lookupHexMachineHead(d: number): HexMachineHead | null {
  const r = ROWS.find(([, dd]) => Math.abs(dd - d) < 0.0006);
  if (!r) return null;
  const [size, dd, aMax, aMin, wMin, hMax, hMin] = r;
  return { size, d: dd, aMax, aMin, wMin, hMax, hMin };
}

/* McMaster prints these heads in 64ths: its Width and Height are the table's MAXIMA rounded to the
 * nearest 1/64" (0.060 → 1/16, 0.093 → 3/32, 0.120 → 1/8, 0.562 → 9/16) on every 92620A row seen. */
export function to64ths(v: number): number { return Math.round(v * 64) / 64; }
