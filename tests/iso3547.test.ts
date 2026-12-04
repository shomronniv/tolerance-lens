/*
 * ISO 3547-1 wrapped bushes — engine oracle (0.9.60).
 *
 * ⭐ The oracle is a SECOND, independent publication: every row below is copied from the Glacier
 * Garlock DU/DU-B Designer's Handbook's "Dimensions and Tolerances according to ISO 3547" tables
 * (wall S3, housing DH, shaft DJ, assembled inside Ø Di,a, clearance CD). The engine computes the
 * same numbers from ISO 3547-1:1999 Table 3 series B + ISO 286 (H6/H7, h6/f7/h8) — so a pass means
 * the standard, the manufacturer and our arithmetic agree. See SOURCING_BUSHINGS.md.
 */
import { describe, it, expect } from "vitest";
import { lookupBush, wallSeriesB, outsideDiameterDev, housingClass, shaftClass } from "../src/engines/iso3547";

// [Di, Do, s3 max, s3 min, DJ max, DJ min, DH max, DH min, Di,a max, Di,a min, CD max, CD min]
const DU: number[][] = [
  [3, 4.5, 0.750, 0.730, 3.000, 2.994, 4.508, 4.500, 3.048, 3.000, 0.054, 0.000],
  [4, 5.5, 0.750, 0.730, 4.000, 3.992, 5.508, 5.500, 4.048, 4.000, 0.056, 0.000],
  [5, 7, 1.005, 0.980, 4.990, 4.978, 7.015, 7.000, 5.055, 4.990, 0.077, 0.000],
  [8, 10, 1.005, 0.980, 7.987, 7.972, 10.015, 10.000, 8.055, 7.990, 0.083, 0.003],
  [10, 12, 1.005, 0.980, 9.987, 9.972, 12.018, 12.000, 10.058, 9.990, 0.086, 0.003],
  [12, 14, 1.005, 0.980, 11.984, 11.966, 14.018, 14.000, 12.058, 11.990, 0.092, 0.006],
  [18, 20, 1.005, 0.980, 17.984, 17.966, 20.021, 20.000, 18.061, 17.990, 0.095, 0.006],
  [20, 23, 1.505, 1.475, 19.980, 19.959, 23.021, 23.000, 20.071, 19.990, 0.112, 0.010],
  [28, 32, 2.005, 1.970, 27.980, 27.959, 32.025, 32.000, 28.085, 27.990, 0.126, 0.010],
  [32, 36, 2.005, 1.970, 31.975, 31.950, 36.025, 36.000, 32.085, 31.990, 0.135, 0.015],
  [45, 50, 2.505, 2.460, 44.975, 44.950, 50.025, 50.000, 45.105, 44.990, 0.155, 0.015],
  [55, 60, 2.505, 2.460, 54.970, 54.940, 60.030, 60.000, 55.110, 54.990, 0.170, 0.020],
  [75, 80, 2.505, 2.460, 74.970, 74.940, 80.030, 80.000, 75.110, 74.990, 0.170, 0.020],
  [80, 85, 2.490, 2.440, 80.000, 79.954, 85.035, 85.000, 80.155, 80.020, 0.201, 0.020],
  [115, 120, 2.490, 2.440, 115.000, 114.946, 120.035, 120.000, 115.155, 115.020, 0.209, 0.020],
  [120, 125, 2.465, 2.415, 120.000, 119.946, 125.040, 125.000, 120.210, 120.070, 0.264, 0.070],
  [135, 140, 2.465, 2.415, 135.000, 134.937, 140.040, 140.000, 135.210, 135.070, 0.273, 0.070],
];

describe("ISO 3547-1 series B reproduces the GGB DU handbook, row by row", () => {
  for (const [di, dO, s3x, s3n, djx, djn, dhx, dhn, idx, idn, cdx, cdn] of DU) {
    it("Ø" + di + " × Ø" + dO, () => {
      const b = lookupBush(di!, dO!)!;
      expect(b).not.toBeNull();
      expect([b.s3Max, b.s3Min]).toEqual([s3x, s3n]);
      expect([b.shaft.max, b.shaft.min]).toEqual([djx, djn]);
      expect([b.housing.max, b.housing.min]).toEqual([dhx, dhn]);
      expect([b.idMax, b.idMin]).toEqual([idx, idn]);
      expect([b.clearanceMax, b.clearanceMin]).toEqual([cdx, cdn]);
    });
  }
});

describe("outside Ø before press-fit — ISO 3547-1 Table 6 = Permaglide Tab. 2", () => {
  it("bands", () => {
    expect(outsideDiameterDev(10)).toEqual({ upperUm: 55, lowerUm: 25 });
    expect(outsideDiameterDev(10.5)).toEqual({ upperUm: 65, lowerUm: 30 });
    expect(outsideDiameterDev(23)).toEqual({ upperUm: 75, lowerUm: 35 });
    expect(outsideDiameterDev(50)).toEqual({ upperUm: 85, lowerUm: 45 });
    expect(outsideDiameterDev(80)).toEqual({ upperUm: 100, lowerUm: 55 });
    expect(outsideDiameterDev(120)).toEqual({ upperUm: 120, lowerUm: 70 });
    expect(outsideDiameterDev(140)).toEqual({ upperUm: 170, lowerUm: 100 });
  });
  it("GGB's own test-A example: 20DU15 → Do 23.035–23.075", () => {
    const b = lookupBush(20, 23)!;
    expect([b.doMin, b.doMax]).toEqual([23.035, 23.075]);
  });
  it("withheld above Do 140 mm, where the 1999 edition and Permaglide disagree", () => {
    expect(outsideDiameterDev(145)).toBeNull();
    expect(lookupBush(150, 155)).toBeNull();
  });
});

describe("guards", () => {
  it("a non-standard wall is not an ISO 3547 bush", () => {
    expect(lookupBush(8, 11)).not.toBeNull();  // 1.5 mm wall: Table 3 keys on the wall, not the bore…
    expect(lookupBush(8, 10.5)).toBeNull();    // …and 1.25 mm is not a Table 3 wall
    expect(lookupBush(24, 27)).not.toBeNull();
  });
  it("series B wall bands by Do for 2.5 mm", () => {
    expect(wallSeriesB(2.5, 80)).toEqual({ upperUm: 5, lowerUm: -40 });
    expect(wallSeriesB(2.5, 85)).toEqual({ upperUm: -10, lowerUm: -60 });
    expect(wallSeriesB(2.5, 125)).toEqual({ upperUm: -35, lowerUm: -85 });
    expect(wallSeriesB(3, 50)).toBeNull();
  });
  it("fits: H6 to Do 5.5, H7 above; h6 < 5, f7 to < 80, h8 from 80", () => {
    expect([housingClass(5.5), housingClass(7)]).toEqual(["H6", "H7"]);
    expect([shaftClass(4), shaftClass(5), shaftClass(79), shaftClass(80)]).toEqual(["h6", "f7", "f7", "h8"]);
  });
});
