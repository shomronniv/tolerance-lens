/*
 * HEX SOCKET SET SCREWS, INCH — ASME B18.3: cup-point diameter C and the length tolerance. (The socket
 * width J is the key-size table in hexSocket.ts, which B18.3 states once for every socket product.)
 *
 * McMaster prints `Tip Type: Cup`, `Thread Size`, `Length` and `Drive Size` bare — `91375A018`
 * (No. 1-64 × 1/8", read live 2026-11-01) — and cites "ASME B18.3, ASTM F912".
 *
 * ── PROVENANCE (session 43, 2026-11-01) ──────────────────────────────────────────────────────
 *   Cup point C max/min — three sources, No. 0 – 2 in., 24 sizes, ZERO disagreements:
 *     1. torqbolt.com ASME B18.3 hexagon and spline socket set screws (table "C")
 *     2. aftfasteners.com socket set screw dimensions (ASME B18.3-2003, "Cup & Flat Point Diameter")
 *     3. fasten.it ASME B18.3 Table 5A (2003), read from the page's own HTML
 *   Length tolerance — AFT and torqbolt agree: ±0.01 to 5/8 in. (AFT "0.63") inclusive, ±0.02 over 5/8
 *   to 2, ±0.03 over 2 to 6. Torqbolt alone adds ±0.06 over 6 in. → not encoded (withheld).
 * Values only; no table layout is reproduced.
 */

export const B183_SET_STANDARD = "ASME B18.3";
export const B183_SET_SOURCE = "ASME B18.3 set screws — torqbolt, AFT Fasteners and fasten.it agreeing";

/* screw size: [C max, C min] (in) */
const CUP: Record<string, readonly [number, number]> = {
  "No. 0": [0.033, 0.027],
  "No. 1": [0.04, 0.033],
  "No. 2": [0.047, 0.039],
  "No. 3": [0.054, 0.045],
  "No. 4": [0.061, 0.051],
  "No. 5": [0.067, 0.057],
  "No. 6": [0.074, 0.064],
  "No. 8": [0.087, 0.076],
  "No. 10": [0.102, 0.088],
  "1/4": [0.132, 0.118],
  "5/16": [0.172, 0.156],
  "3/8": [0.212, 0.194],
  "7/16": [0.252, 0.232],
  "1/2": [0.291, 0.27],
  "5/8": [0.371, 0.347],
  "3/4": [0.45, 0.425],
  "7/8": [0.53, 0.502],
  "1": [0.609, 0.579],
  "1-1/8": [0.689, 0.655],
  "1-1/4": [0.767, 0.733],
  "1-3/8": [0.848, 0.808],
  "1-1/2": [0.926, 0.886],
  "1-3/4": [1.086, 1.039],
  "2": [1.244, 1.193],
};

export const SET_SCREW_SIZES = Object.keys(CUP);

/** `1-64` → "No. 1"; `1/4"-20` → "1/4"; `1"-8` → "1"; `1-1/8"-7` → "1-1/8". Null if unreadable. */
export function setScrewSizeKey(threadSize: string): string | null {
  const t = (threadSize || "").trim();
  const inch = /^(\d+(?:[\s-]\d+\/\d+)?|\d+\/\d+)\s*["″]\s*-/.exec(t);
  if (inch) return inch[1]!.replace(/\s+/, "-");
  const num = /^#?(\d+)\s*-\s*\d+/.exec(t);
  return num ? "No. " + num[1] : null;
}

export function cupPoint(sizeKey: string): { max: number; min: number } | null {
  const r = CUP[sizeKey];
  return r ? { max: r[0], min: r[1] } : null;
}

/** ± tolerance on a set screw's length (in), or null above 6 in. (single-sourced). */
export function setScrewLengthTol(lengthIn: number): number | null {
  if (lengthIn <= 0.625 + 1e-6) return 0.01;
  if (lengthIn <= 2 + 1e-6) return 0.02;
  if (lengthIn <= 6 + 1e-6) return 0.03;
  return null;
}
