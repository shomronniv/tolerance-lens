/*
 * Flat, button and pan head tables (src/engines/screwHeads.ts, v0.9.60).
 *
 * The tables were GENERATED from a cell-for-cell comparison of 2–4 sources each, so these tests do
 * not re-check the sources. They check what a shared upstream error or a parse bug would break:
 *   - shape invariants (max > min, height < Ø, Ø grows with size) — the "grows with size" check is
 *     what exposed the #1 / 1" collision in the first parse (see the engine header, trap 4);
 *   - McMaster's OWN printed head nominals, from seven live pages, equal our table max;
 *   - McMaster's size strings resolve to the right key, and ambiguous ones resolve to none.
 */
import { describe, it, expect } from "vitest";
import {
  lookupHead, HEAD_TABLES, HEAD_INCH_NOMINAL, inchKeyByNominal, inchKeyFromThreadSize, metricKey,
  type HeadFamily,
} from "../src/engines/screwHeads";

const FAMILIES = Object.keys(HEAD_TABLES) as HeadFamily[];

function nominalOf(key: string): number {
  return key.startsWith("M") ? parseFloat(key.slice(1)) : HEAD_INCH_NOMINAL[key]!;
}

describe("shape invariants, every row of every table", () => {
  for (const f of FAMILIES) {
    it(f + ": max > min, height below Ø, and Ø strictly grows with nominal size", () => {
      const keys = Object.keys(HEAD_TABLES[f]).sort((a, b) => nominalOf(a) - nominalOf(b));
      expect(keys.length).toBeGreaterThan(4);
      let lastDia = 0;
      for (const k of keys) {
        expect(nominalOf(k), k + " has no nominal").toBeGreaterThan(0);
        const h = lookupHead(f, k)!;
        expect(h.headDiaMax, f + " " + k).toBeGreaterThan(h.headDiaMin);
        expect(h.headHeightMax, f + " " + k).toBeLessThan(h.headDiaMin);
        if (h.headHeightMin != null) expect(h.headHeightMax, f + " " + k).toBeGreaterThan(h.headHeightMin);
        // A head is always wider than its own thread.
        expect(h.headDiaMin, f + " " + k).toBeGreaterThan(h.unit === "mm" ? nominalOf(k) : nominalOf(k));
        expect(h.headDiaMax, f + " " + k + " (Ø must grow with size)").toBeGreaterThan(lastDia);
        lastDia = h.headDiaMax;
      }
    });
  }

  it("a recessed pan head is taller than the slotted one at every shared size", () => {
    for (const k of Object.keys(HEAD_TABLES["b1863-pan-recessed"])) {
      const rec = lookupHead("b1863-pan-recessed", k)!, slot = lookupHead("b1863-pan-slotted", k)!;
      expect(rec.headHeightMax, k).toBeGreaterThan(slot.headHeightMax);
      expect(rec.headDiaMax, k).toBe(slot.headDiaMax);   // same head Ø, different height
    }
  });

  it("DIN 7991 and ISO 10642 genuinely differ — the reason the panel must pick by printed head", () => {
    for (const k of ["M3", "M6", "M10"]) {
      expect(lookupHead("din7991", k)!.headDiaMax).not.toBe(lookupHead("iso10642", k)!.headDiaMax);
      expect(lookupHead("din7991", k)!.headHeightMax).not.toBe(lookupHead("iso10642", k)!.headHeightMax);
    }
  });
});

/* ⭐ THE ORACLE — McMaster prints each head's max as a bare nominal; seven live pages, 2026-10-19. */
const ORACLE: Array<[string, HeadFamily, string, number, number]> = [
  ["92095A181 M3 button, ISO 7380", "iso7380", "M3", 5.7, 1.65],
  ["91294A128 M3 flat, DIN 7991", "din7991", "M3", 6, 1.7],
  ["92125A130 M3 flat, DIN 7991 + ISO 10642 (prints DIN)", "din7991", "M3", 6, 1.7],
  ["91255A537 1/4 button, ASME B18.3", "b183-button", "1/4", 0.437, 0.132],
  ["91253A312 1/4 flat, ASTM F835 → B18.3", "b183-flat", "1/4", 0.531, 0.161],
  ["91772A146 #6 Phillips pan, B18.6.3", "b1863-pan-recessed", "#6", 0.27, 0.097],
  ["91771A151 #6 Phillips flat, B18.6.3", "b1863-flat", "#6", 0.262, 0.083],
];

describe("REGRESSION ORACLE — McMaster's printed head nominal equals our table max", () => {
  for (const [label, f, k, dia, ht] of ORACLE) {
    it(label, () => {
      const h = lookupHead(f, k)!;
      expect(h.doubleSourced).toBe(true);
      expect(h.headDiaMax).toBe(dia);
      expect(h.headHeightMax).toBe(ht);
    });
  }
});

describe("what each table says about its own head height", () => {
  it("DIN 7991 and ISO 10642 tabulate k as a maximum only", () => {
    expect(lookupHead("din7991", "M6")!.heightKind).toBe("max-only");
    expect(lookupHead("iso10642", "M6")!.headHeightMin).toBeUndefined();
  });
  it("countersunk heads under ISO 10642 and ASME B18.3 carry a theoretical-sharp max", () => {
    expect(lookupHead("iso10642", "M6")!.headDiaMaxIsSharp).toBe(true);
    expect(lookupHead("b183-flat", "1/4")!.headDiaMaxIsSharp).toBe(true);
    expect(lookupHead("din7991", "M6")!.headDiaMaxIsSharp).toBe(false);
    expect(lookupHead("b1863-flat", "#6")!.headDiaMaxIsSharp).toBe(false);
  });
  it("ISO 10642 M20 flags the 2020 revision's lower dk min", () => {
    expect(lookupHead("iso10642", "M20")!.revisionNote).toMatch(/35\.04/);
    expect(lookupHead("iso10642", "M16")!.revisionNote).toBeUndefined();
  });
  it("rows held by one source only are flagged, not dropped", () => {
    // B18.3 #0–#5 were single-sourced until the Unbrako guide joined (0.9.60); 7/8 and 1" flats
    // genuinely disagree between sources, so they stay flagged.
    expect(lookupHead("b183-button", "#2")!.doubleSourced).toBe(true);
    expect(lookupHead("b183-flat", "7/8")!.doubleSourced).toBe(false);
    expect(lookupHead("b183-flat", "1")!.doubleSourced).toBe(false);
    expect(lookupHead("b1863-pan-recessed", "3/4")!.doubleSourced).toBe(false);
  });
});

describe("size keys from McMaster's strings", () => {
  it("metric", () => {
    expect(metricKey("M3 × 0.5 mm")).toBe("M3");
    expect(metricKey("M10 x 1.5")).toBe("M10");
    expect(metricKey("1/4\"-20")).toBeNull();
  });
  it("decimal equivalent → key, exact only", () => {
    expect(inchKeyByNominal(0.138)).toBe("#6");
    expect(inchKeyByNominal(0.25)).toBe("1/4");
    expect(inchKeyByNominal(0.2)).toBeNull();
  });
  /* ⚠ The #1 / 1" collision again, at the detection layer: McMaster writes "1-64" for #1 and
   * "1\"-8" for one inch. The inch mark is what separates them. */
  it("numbered sizes carry no inch mark; inch sizes do — and that decides #1 vs 1\"", () => {
    expect(inchKeyFromThreadSize("6-32")).toBe("#6");
    expect(inchKeyFromThreadSize("10-24")).toBe("#10");
    expect(inchKeyFromThreadSize("1-64")).toBe("#1");
    expect(inchKeyFromThreadSize("1\"-8")).toBe("1");
    expect(inchKeyFromThreadSize("1/4\"-20")).toBe("1/4");
    expect(inchKeyFromThreadSize("M6")).toBeNull();
    expect(inchKeyFromThreadSize("1/4-20")).toBeNull();   // fraction without a mark: not McMaster's form
  });
});
