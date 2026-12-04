/* DIN 934 hex nut s / m — the sourced table and its independent check.
 *
 * The minima come from two reproductions of the same DIN 934-1987 table, so they are checked
 * against the standard's own rule instead: s min = s − IT13 (grade A, up to M16) or s − IT15
 * (grade B, M18 and up), IT values by the s range. A shared misprint would fail here. */
import { describe, it, expect } from "vitest";
import { lookupDin934, normaliseDin934Size, DIN_934_SIZES } from "../src/engines/din934";

/* ISO 286-1 IT13 / IT15 (mm) by nominal-size step, keyed by upper bound of the step. */
const IT13: [number, number][] = [[6, 0.18], [10, 0.22], [18, 0.27], [30, 0.33], [50, 0.39], [80, 0.46]];
const IT15: [number, number][] = [[30, 0.84], [50, 1.0], [80, 1.2]];
const step = (t: [number, number][], s: number) => t.find(([hi]) => s <= hi)![1];

describe("DIN 934 table", () => {
  it("McMaster's own page: M3.5 → s 6 (5.82), m 2.8 (2.55)", () => {
    expect(lookupDin934("M3.5 x 0.6 mm")).toMatchObject({ sMax: 6, sMin: 5.82, mMax: 2.8, mMin: 2.55 });
  });
  it("wrench sizes at the four ISO-divergent sizes are DIN's", () => {
    expect(["M10", "M12", "M14", "M22"].map((s) => lookupDin934(s)!.sMax)).toEqual([17, 19, 22, 32]);
  });
  it("every s min follows the standard's IT13 / IT15 rule", () => {
    for (const k of DIN_934_SIZES) {
      const d = lookupDin934(k)!;
      const grade = parseFloat(k.slice(1)) <= 16 ? step(IT13, d.sMax) : step(IT15, d.sMax);
      expect(+(d.sMax - d.sMin).toFixed(2), k).toBe(grade);
    }
  });
  it("m min < m max, and every size normalises", () => {
    for (const k of DIN_934_SIZES) {
      const d = lookupDin934(k)!;
      expect(d.mMin).toBeLessThan(d.mMax);
      expect(normaliseDin934Size(k)).toBe(k);
    }
  });
  it("untabulated sizes return null", () => {
    expect(lookupDin934("M1.2")).toBeNull();
    expect(lookupDin934("1/4-20")).toBeNull();
  });
});
