/* ⭐ METRIC HEX FLANGE SCREWS — ISO 4162 and ASME B18.2.3.4M (0.9.64, session 49).
 *
 * The two standards share one head table, M5–M16, except at M16, where B18.2.3.4M's width across
 * flats min and width across corners min are larger (20.48 / 22.94 vs ISO's 20.16 / 22.58).
 * Columns: s max/min, e min, dc max (flange Ø), k max (head height, flange included), kw min
 * (wrenching height), ds max/min (body Ø).
 *
 * Sources (SOURCING_FLANGE.md), cell for cell:
 *   ISO 4162   ISO 4162:1990 Table 1 (iTeh preview; the 2012 edition calls itself a minor revision)
 *              · AFT Fasteners "Metric Hex Flange Bolt (ISO 4162)" — s, e, dc, ds, k agree.
 *              ⚠ AFT's "hex height K" (2.80, 3.40, 4.20 …) is NOT the standard's k′ (2.3, 2.9, 3.8 …):
 *              ISO's wrenching height is single-sourced for ISO 4162 → kw not served on ISO pages.
 *   B18.2.3.4M torqbolt "ASME B18.2.3.4M Hex Flange Screws" · Machinery's Handbook 31st ed. Table 8
 *              (B18.2.3.4M-2001, marked withdrawn) — every column agrees, kw included.
 * Not encoded: DIN 6921 (a different, wider head — McMaster's 94036A cites it), IFI 111 (inch),
 * ISO 15071/15072, B18.2.3.9M heavy flange.
 */
export type FlangeStd = "ISO 4162" | "ASME B18.2.3.4M";

export interface FlangeHead {
  d: number;
  sMax: number; sMin: number; eMin: number; dcMax: number; kMax: number; kwMin: number;
  dsMax: number; dsMin: number;
}

// [d, sMax, sMin, eMin, dcMax, kMax, kwMin, dsMax, dsMin]
const SHARED: Array<[number, number, number, number, number, number, number, number, number]> = [
  [5, 7, 6.64, 7.44, 11.4, 5.6, 2.3, 5, 4.82],
  [6, 8, 7.64, 8.56, 13.6, 6.8, 2.9, 6, 5.82],
  [8, 10, 9.64, 10.8, 17, 8.5, 3.8, 8, 7.78],
  [10, 13, 12.57, 14.08, 20.8, 9.7, 4.3, 10, 9.78],
  [12, 15, 14.57, 16.32, 24.7, 11.9, 5.4, 12, 11.73],
  [14, 18, 17.57, 19.68, 28.6, 12.9, 5.6, 14, 13.73],
  [16, 21, 20.16, 22.58, 32.8, 15.1, 6.7, 16, 15.73],
];

export function lookupFlangeHead(std: FlangeStd, d: number): FlangeHead | null {
  const r = SHARED.find(([dd]) => Math.abs(dd - d) < 1e-9);
  if (!r) return null;
  const [dd, sMax, sMin, eMin, dcMax, kMax, kwMin, dsMax, dsMin] = r;
  const head: FlangeHead = { d: dd, sMax, sMin, eMin, dcMax, kMax, kwMin, dsMax, dsMin };
  if (std === "ASME B18.2.3.4M" && dd === 16) { head.sMin = 20.48; head.eMin = 22.94; }
  return head;
}

/** Which flange-head standard a page's Specifications Met names, ISO first; null when neither. */
export function citedFlangeStandard(spec: string): FlangeStd | null {
  if (/ISO\s?4162\b/i.test(spec)) return "ISO 4162";
  if (/ASME\s?B18\.2\.3\.4M\b/i.test(spec)) return "ASME B18.2.3.4M";
  return null;
}
