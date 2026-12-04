/*
 * ASME B18.8.2-2020 inch spring pins (v0.9.50). Values transcribed from the standard itself —
 * Tables 9.4.4-1 (slotted), 9.4.4-2 (coiled) and 9.4.2-1 (length). These pin the transcription:
 * first and last rows of each table, a duty gap, every length band, and the boundary at 3/8".
 */
import { describe, it, expect } from "vitest";
import { springDiameter, springLength, coiledSizeExists } from "../src/engines/asmeSpringPin";

describe("free diameter A — slotted, Table 9.4.4-1", () => {
  it.each([
    [1 / 16, 0.062, 0.066, 0.069],
    [5 / 64, 0.078, 0.083, 0.086],   // 98296A130 — Niv's live page
    [5 / 32, 0.156, 0.162, 0.167],
    [9 / 64, 0.141, 0.145, 0.149],   // a size only the slotted table has
    [3 / 4, 0.750, 0.769, 0.784],
  ])("%f\" → basic %f, A %f–%f", (nom, basic, min, max) => {
    expect(springDiameter("slotted", nom)).toEqual({ basic, min, max, standard: "ASME B18.8.2" });
  });

  it("a size not in the table is not rounded onto a neighbour", () => {
    expect(springDiameter("slotted", 7 / 64)).toBeNull();    // coiled-only size
    expect(springDiameter("slotted", 0.9)).toBeNull();
  });
});

describe("free diameter A — coiled, Table 9.4.4-2, per duty", () => {
  it("1/16\": all three duties differ, heavy smallest", () => {
    expect(springDiameter("coiled", 1 / 16, "standard")).toMatchObject({ min: 0.067, max: 0.072 });
    expect(springDiameter("coiled", 1 / 16, "heavy")).toMatchObject({ min: 0.066, max: 0.070 });
    expect(springDiameter("coiled", 1 / 16, "light")).toMatchObject({ min: 0.067, max: 0.073 });
  });

  it("5/16\" heavy — 95755A481's row", () => {
    expect(springDiameter("coiled", 5 / 16, "heavy")).toMatchObject({ basic: 0.312, min: 0.322, max: 0.334 });
  });

  it("3/4\" exists in standard and heavy, not light", () => {
    expect(springDiameter("coiled", 0.75, "standard")).toMatchObject({ min: 0.768, max: 0.787 });
    expect(springDiameter("coiled", 0.75, "light")).toBeNull();
    expect(coiledSizeExists(0.75)).toBe(true);
  });

  it("the small sizes are standard duty only, including the decimal-only 0.039 and 0.052", () => {
    expect(springDiameter("coiled", 1 / 32, "standard")).toMatchObject({ min: 0.033, max: 0.035 });
    expect(springDiameter("coiled", 0.039, "standard")).toMatchObject({ min: 0.041, max: 0.044 });
    expect(springDiameter("coiled", 0.052, "heavy")).toBeNull();
  });
});

describe("length tolerance — Table 9.4.2-1", () => {
  it("slotted: one row, five length bands", () => {
    expect(springLength("slotted", 0.078, 13 / 16)!.plusMinusIn).toBe(0.015);  // 98296A130
    expect(springLength("slotted", 0.25, 1)!.plusMinusIn).toBe(0.015);         // "up to 1, incl."
    expect(springLength("slotted", 0.25, 1.5)!.plusMinusIn).toBe(0.020);
    expect(springLength("slotted", 0.25, 3)!.plusMinusIn).toBe(0.025);
    expect(springLength("slotted", 0.25, 3.5)!.plusMinusIn).toBe(0.030);
    expect(springLength("slotted", 0.25, 5)!.plusMinusIn).toBe(0.035);
  });

  it("coiled splits at 3/8\" — 1/32–3/8 is banded, 7/16–3/4 is ±0.025 throughout", () => {
    expect(springLength("coiled", 0.375, 0.5)!.plusMinusIn).toBe(0.010);
    expect(springLength("coiled", 0.375, 2.5)!.plusMinusIn).toBe(0.015);
    expect(springLength("coiled", 0.375, 3.5)!.plusMinusIn).toBe(0.025);
    expect(springLength("coiled", 0.438, 0.5)!.plusMinusIn).toBe(0.025);
    expect(springLength("coiled", 0.312, 2.5)).toMatchObject({ minIn: 2.485, maxIn: 2.515 }); // 95755A481
  });

  it("outside the table's size range: no band", () => {
    expect(springLength("slotted", 0.031, 1)).toBeNull();   // slotted starts at 1/16
    expect(springLength("coiled", 1, 1)).toBeNull();
  });
});
