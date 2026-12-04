/*
 * HEX SOCKET (KEY) SIZE — the width across flats of the socket in a socket screw head (v0.9.60).
 *
 * McMaster prints the socket as `Drive Size` — a bare key size ("2 mm", "5/32""). Every standard
 * below tolerances it, and the whole band sits ABOVE the nominal on purpose: the socket is cut
 * oversize so a nominal key always enters. So these rows read "nominal → min–max", min ≥ nominal.
 *
 * Two shapes, one per system:
 *   METRIC  each head standard tabulates its own s nom / s max / s min per THREAD size.
 *           ISO 7380-1 and ISO 10642 print the same limits as ISO 4762:2004 for the same s, but
 *           each is encoded from its own sources — never borrowed across standards (DIN 7991's
 *           s max is wider at M3–M6, which is exactly what borrowing would have hidden).
 *   INCH    ASME B18.3 tabulates the socket width J max/min per NOMINAL KEY SIZE, once for every
 *           product; each head table names which key size its screws take. So the inch side is a
 *           key-size → limits table plus, per head family, a screw-size → key-size map.
 *
 * ── PROVENANCE — every served value double-sourced, compared mechanically (2026-10-21) ─────────
 *   ISO 7380-1 s    fasteners.eu/standards/iso/7380 · ISO 7380-1:2011 Table 1 (iTeh preview,
 *                   read with pdfjs) — 8/8 sizes, s nom/max/min, 24/24 values agree.
 *   ISO 10642 s     engineersedge.com BS EN ISO 10642 · ISO 10642:2004 Table 1 (iTeh preview) —
 *                   10/10 sizes, 30/30 values agree. (fasten.it prints s nom only; it agrees too.)
 *   B18.3 J limits  amesweb.info Hex-Socket-Dimensions calculator (ASME B18.3-2003, stepped size by
 *                   size, 29 key sizes) · torqbolt.com B18.3 socket head cap table (24 key sizes)
 *                   and flat countersunk table (18), both in mm — converted back to inches they
 *                   agree 42/42 with amesweb. 0.028 is amesweb-only and not encoded.
 *   B18.3 key size  socket head cap: the existing `socketcap.ts` J column (Boltport + Fuller), and
 *                   torqbolt's cap table agrees on all 32 sizes.
 *                   button: Unbrako Socket Products Engineering Guide p.15 · fasten.it ASME B18.3
 *                   Table 3 — 14/14 agree.
 *                   flat: Unbrako guide p.14 · torqbolt flat countersunk table — 18/18 agree.
 *
 * ⛔ NOT ENCODED:
 *   - DIN 7991 s limits — one source only (fasteners.eu: M3 2.02–2.10, M6 4.02–4.12, wider than
 *     ISO 10642's 2.08 / 4.095). fasten.it prints s nom only. Withheld until a second source.
 *   - ISO 4762 — not here; `socketcap.ts` already carries its s limits.
 *   - ASME shoulder screws — the key-size map isn't sourced here; `B18_3_SOCKET_J` is keyed on key
 *     size, so a shoulder-screw table can use it once its own key sizes are double-sourced.
 *   - Spline sockets, hexalobular (Torx) recesses, Phillips/pozi recess gauges.
 *
 * Values only — no standard's table layout is reproduced (MEMORY.md §8).
 */

export interface SocketLimits {
  /** "mm" for metric s, "in" for inch J. */
  unit: "mm" | "in";
  /** The standard's symbol: "s" (ISO) or "J" (ASME). */
  symbol: "s" | "J";
  nominal: number;
  max: number;
  min: number;
  standard: string;
}

// [sNom, sMax, sMin] — mm.
type MetricRow = readonly [number, number, number];

const ISO_7380_1_S: Readonly<Record<string, MetricRow>> = {
  "M3": [2, 2.08, 2.02],
  "M4": [2.5, 2.58, 2.52],
  "M5": [3, 3.08, 3.02],
  "M6": [4, 4.095, 4.02],
  "M8": [5, 5.14, 5.02],
  "M10": [6, 6.14, 6.02],
  "M12": [8, 8.175, 8.025],
  "M16": [10, 10.175, 10.025],
};

/* ⚠ M14 and M16 share s = 10 here (ISO 4762 gives M14 a 12). */
const ISO_10642_S: Readonly<Record<string, MetricRow>> = {
  "M3": [2, 2.08, 2.02],
  "M4": [2.5, 2.58, 2.52],
  "M5": [3, 3.08, 3.02],
  "M6": [4, 4.095, 4.02],
  "M8": [5, 5.14, 5.02],
  "M10": [6, 6.14, 6.02],
  "M12": [8, 8.175, 8.025],
  "M14": [10, 10.175, 10.025],
  "M16": [10, 10.175, 10.025],
  "M20": [12, 12.212, 12.032],
};

const METRIC: Readonly<Record<string, Readonly<Record<string, MetricRow>>>> = {
  "ISO 7380-1": ISO_7380_1_S,
  "ISO 10642": ISO_10642_S,
};

/** Metric socket limits for a head standard and thread key ("M6"). Null when not encoded. */
export function metricSocket(standard: string, key: string): SocketLimits | null {
  const r = METRIC[standard]?.[key];
  return r ? { unit: "mm", symbol: "s", nominal: r[0], max: r[1], min: r[2], standard } : null;
}

/* ASME B18.3 socket width across flats J, by nominal key size (inches): [jMax, jMin].
 * Keys are the key size to 4 dp, so 5/32 is "0.1562" — written out, never computed, to keep the
 * lookup exact. */
const B18_3_SOCKET_J: Readonly<Record<string, readonly [number, number]>> = {
  "0.0350": [0.0355, 0.035],
  "0.0500": [0.051, 0.05],
  "0.0625": [0.0635, 0.0625],
  "0.0781": [0.0791, 0.0781],
  "0.0937": [0.0952, 0.0937],
  "0.1094": [0.1111, 0.1094],
  "0.1250": [0.127, 0.125],
  "0.1406": [0.1426, 0.1406],
  "0.1562": [0.1587, 0.1562],
  "0.1875": [0.19, 0.1875],
  "0.2187": [0.2217, 0.2187],
  "0.2500": [0.253, 0.25],
  "0.3125": [0.316, 0.3125],
  "0.3750": [0.379, 0.375],
  "0.4375": [0.442, 0.4375],
  "0.5000": [0.505, 0.5],
  "0.5625": [0.568, 0.5625],
  "0.6250": [0.631, 0.625],
  "0.7500": [0.757, 0.75],
  "0.8750": [0.885, 0.875],
  "1.0000": [1.02, 1],
  "1.2500": [1.275, 1.25],
  "1.5000": [1.53, 1.5],
  "1.7500": [1.785, 1.75],
  "2.0000": [2.04, 2],
  "2.2500": [2.295, 2.25],
  "2.7500": [2.805, 2.75],
  "3.0000": [3.06, 3],
};

/** Normalise a key size in inches to the table key: 0.156 / 0.15625 / 0.1562 → "0.1562". The
 *  sources print 3 dp (0.156) or 4 (0.1562) for the same key, so match within half a thou. */
function jKey(nominalIn: number): string | null {
  if (!isFinite(nominalIn) || nominalIn <= 0) return null;
  for (const k of Object.keys(B18_3_SOCKET_J)) if (Math.abs(parseFloat(k) - nominalIn) < 0.0007) return k;
  return null;
}

/** ASME B18.3 socket limits for a nominal key size in inches. Null when not encoded. */
export function b183Socket(nominalIn: number): SocketLimits | null {
  const k = jKey(nominalIn);
  if (!k) return null;
  const [max, min] = B18_3_SOCKET_J[k]!;
  return { unit: "in", symbol: "J", nominal: parseFloat(k), max, min, standard: "ASME B18.3" };
}

/* Key size each B18.3 head takes, by screw size key (the `screwHeads.ts` keys: "#10", "1/4"). */
const B18_3_BUTTON_KEY: Readonly<Record<string, number>> = {
  "#0": 0.035, "#1": 0.05, "#2": 0.05, "#3": 0.0625, "#4": 0.0625, "#5": 0.0781, "#6": 0.0781,
  "#8": 0.0937, "#10": 0.125, "1/4": 0.1562, "5/16": 0.1875, "3/8": 0.2187, "1/2": 0.3125,
  "5/8": 0.375,
};

const B18_3_FLAT_KEY: Readonly<Record<string, number>> = {
  "#0": 0.035, "#1": 0.05, "#2": 0.05, "#3": 0.0625, "#4": 0.0625, "#5": 0.0781, "#6": 0.0781,
  "#8": 0.0937, "#10": 0.125, "1/4": 0.1562, "5/16": 0.1875, "3/8": 0.2187, "7/16": 0.25,
  "1/2": 0.3125, "5/8": 0.375, "3/4": 0.5, "7/8": 0.5625, "1": 0.625,
};

/** The B18.3 key size a button or flat head of this screw size takes, with its limits. */
export function b183HeadSocket(head: "button" | "flat", screwKey: string): SocketLimits | null {
  const j = (head === "button" ? B18_3_BUTTON_KEY : B18_3_FLAT_KEY)[screwKey];
  return j == null ? null : b183Socket(j);
}

/** McMaster's `Drive Size` → a number in the table's unit, or null when it is in the other unit
 *  or unparseable. "5/32"" → 0.15625, "2 mm" → 2, "2.5 mm" → 2.5. */
export function parseDriveSize(raw: string, unit: "mm" | "in"): number | null {
  const s = (raw || "").trim();
  if (!s) return null;
  const isMm = /\bmm\b/i.test(s);
  if ((unit === "mm") !== isMm) return null;
  const frac = s.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)/);
  if (frac) return (frac[1] ? parseInt(frac[1], 10) : 0) + parseInt(frac[2]!, 10) / parseInt(frac[3]!, 10);
  const dec = s.match(/^(\d*\.?\d+)/);
  return dec ? parseFloat(dec[1]!) : null;
}

/** Exposed for the invariant tests. */
export const SOCKET_TABLES = { ISO_7380_1_S, ISO_10642_S, B18_3_SOCKET_J, B18_3_BUTTON_KEY, B18_3_FLAT_KEY };
