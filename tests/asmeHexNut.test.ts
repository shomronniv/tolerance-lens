/* ASME B18.2.2 regular hex nuts — F and H, and the checks that stand in for a fourth source.
 * All three sources (amesweb, torqbolt, Brighton-Best) agree cell for cell, so agreement alone
 * cannot catch a shared misprint (1 5/8 F max 2.430 vs the basic width's 2.4375). F max is therefore
 * re-derived from the standard's own BASIC width across flats: 1.5 D from 1 in up, with the tabulated
 * basic fractions below it. */
import { describe, it, expect } from "vitest";
import {
  lookupAsmeHexNut, hexNutHeightMatches, hexNutWidthMatches, ASME_HEX_NUT_SIZES,
} from "../src/engines/asmeHexNut";

const BASIC_F: Record<string, number> = {
  "1/4": 7 / 16, "5/16": 1 / 2, "3/8": 9 / 16, "7/16": 11 / 16, "1/2": 3 / 4, "9/16": 7 / 8,
  "5/8": 15 / 16, "3/4": 1 + 1 / 8, "7/8": 1 + 5 / 16,
};
const dia = (k: string) => k.split(" ").reduce((t, p) => { const [a, b] = p.split("/"); return t + (b ? +a! / +b : +a!); }, 0);

describe("ASME B18.2.2 hex nut table", () => {
  it("McMaster's 95462A515: 3/8 → F 0.551–0.563, H 0.320–0.337 (basic 9/16, 21/64)", () => {
    const d = lookupAsmeHexNut(0.375)!;
    expect([d.fMin, d.fMax, d.hMin, d.hMax]).toEqual([0.551, 0.563, 0.320, 0.337]);
    expect(hexNutWidthMatches(d, 9 / 16)).toBe(true);
    expect(hexNutHeightMatches(d, 21 / 64)).toBe(true);
  });
  it("every F max matches the standard's basic width across flats (±0.001)", () => {
    for (const k of ASME_HEX_NUT_SIZES) {
      const basic = BASIC_F[k] ?? 1.5 * dia(k);
      expect(Math.abs(lookupAsmeHexNut(dia(k))!.fMax - basic), k).toBeLessThanOrEqual(0.0011);
    }
  });
  it("min < max, and H sits inside a sane band of the diameter", () => {
    for (const k of ASME_HEX_NUT_SIZES) {
      const d = lookupAsmeHexNut(dia(k))!;
      expect(d.fMin).toBeLessThan(d.fMax);
      expect(d.hMin).toBeLessThan(d.hMax);
      expect(d.hMax / dia(k), k).toBeGreaterThan(0.85 * 0.8);
    }
  });
  it("the thick, jam and heavy products are refused by the height check", () => {
    const d = lookupAsmeHexNut(0.375)!;
    expect(hexNutHeightMatches(d, 0.4065)).toBe(false); // thick (0.398–0.415)
    expect(hexNutHeightMatches(d, 0.2188)).toBe(false); // jam (7/32)
    expect(hexNutHeightMatches(d, 0.3438)).toBe(false); // heavy-ish 11/32
  });
  it("1 5/8 and untabulated sizes return null", () => {
    expect(lookupAsmeHexNut(1.625)).toBeNull();
    expect(lookupAsmeHexNut(0.138)).toBeNull();
  });
});
