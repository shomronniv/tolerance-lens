/* The shared dimension renderer (v0.7 foundation for multi-dimension families). */
import { describe, it, expect } from "vitest";
import {
  renderDimensions, mmSpec, fmtVal, inchFraction, addsNothingBeyondThePage, symbolGlyph,
} from "../src/ui/dimensions";
import type { DimensionSpec } from "../src/types";

const HEAD_DIA: DimensionSpec = {
  key: "head-dia", callout: "A", label: "Head diameter", unit: "in", dp: 4,
  nominal: 0.531, max: 0.531, min: 0.523, upperUm: 0, lowerUm: -203, source: "ASME B18.3",
};
const HEAD_HT: DimensionSpec = {
  key: "head-height", callout: "B", label: "Head height", unit: "in", dp: 4,
  nominal: 0.161, max: 0.164, min: 0.158, upperUm: 76, lowerUm: -76, source: "ASME B18.3",
};
/* A metric pair, so the unit-in-header checks run on the `mm` label too and not only on `"`. */
const HEAD_MM_A: DimensionSpec = {
  key: "head-dia", callout: "s", label: "Width across flats", unit: "mm", dp: 2,
  nominal: 24, max: 24, min: 23.67, upperUm: 0, lowerUm: -330, source: "ISO 4014",
};
const HEAD_MM_B: DimensionSpec = {
  key: "head-height", callout: "k", label: "Head height", unit: "mm", dp: 2,
  nominal: 10, max: 10.18, min: 9.82, upperUm: 180, lowerUm: -180, source: "ISO 4014",
};

/** Header text with the markup stripped — what the column labels actually READ as. */
function headerText(html: string): string {
  return /<thead>[\s\S]*?<\/thead>/.exec(html)![0].replace(/<[^>]*>/g, "");
}

describe("inchFraction", () => {
  it("names the standard fastener sizes", () => {
    expect(inchFraction(0.25)).toBe("1/4");
    expect(inchFraction(0.4375)).toBe("7/16");
    expect(inchFraction(0.625)).toBe("5/8");
    expect(inchFraction(1.25)).toBe("1 1/4");
  });

  /* ⚠ The value that motivated this: 6 mm expressed in inches, which is what the panel used to
   * show for a 1/4" screw. It is NOT a fastener fraction and must not be dressed up as one. */
  it("returns null for a value that is not a standard fraction", () => {
    expect(inchFraction(0.2362)).toBeNull();     // 6 mm — the old bogus prefill
    expect(inchFraction(0.3)).toBeNull();
  });

  /* Tolerance is 0.0005", well inside the 1/32" gap between neighbours, so no value matches two. */
  it("is tight enough that neighbouring sizes never collide", () => {
    expect(inchFraction(0.2505)).toBeNull();     // just outside 1/4
    expect(inchFraction(0.2502)).toBe("1/4");    // just inside
  });
});

describe("renderDimensions", () => {
  it("renders nothing for an empty list", () => {
    expect(renderDimensions([])).toBe("");
  });

  it("one dimension renders as the min/max pair, not a table", () => {
    const html = renderDimensions([HEAD_DIA]);
    expect(html).toContain("mtol-limits");
    expect(html).not.toContain("<table");
    expect(html).toContain("0.5310");
    expect(html).toContain("0.5230");
  });

  /* 🐞 REGRESSION GUARD — the pair used to print MAX above MIN, so a lone dimension read
   * "0.2600 / 0.2400" while the table path four lines away printed "min-max". Niv caught it by
   * looking at `98381A534`, the first inch dowel ever rendered with a length.
   *
   * ⚠⚠ THIS IS THE ASSERTION SHAPE THAT MATTERS, and its absence is why the bug survived: the test
   * above uses `toContain` on both numbers, which is TRUE IN EITHER ORDER. So did the 270-SKU
   * category sweep. **Ordering is invisible to `toContain` — it needs an index comparison.** */
  it("🐞 prints the LOW limit first — a range reads low to high", () => {
    const html = renderDimensions([HEAD_DIA]);
    expect(html.indexOf("0.5230"), "min must come before max").toBeLessThan(html.indexOf("0.5310"));
    expect(html.indexOf("Min")).toBeLessThan(html.indexOf("Max"));
  });

  /* 🐞 REGRESSION GUARD — v0.9.9. The pair used to print NAKED NUMBERS: it called `fmtBare`, whose
   * contract is "the unit is already in the column header" — and the pair has no header.
   * Niv caught it on `98381A534`: *"the numbers are fine, but there is no place stating it's an
   * inch."* ⚠ Note why it survived so long: a page with SEVERAL dimensions renders as a table and
   * inherits the header's unit, so only LONE-dimension pages were ever naked. */
  it("🐞 the lone-dimension pair carries its unit on every value", () => {
    const inch = renderDimensions([HEAD_DIA]);
    expect(inch).toContain('0.5230"');
    expect(inch).toContain('0.5310"');

    const metric = renderDimensions([mmSpec("dia", "Diameter", 6, 5.994, 6.012,
      { source: "ISO 286-1", dp: 3 })]);
    expect(metric).toContain("5.994 mm");
    expect(metric).toContain("6.012 mm");
  });

  /* ⚠⚠ THIS TEST CHANGED MEANING ON 2026-08-11, and the old meaning is now unreachable.
   *
   * It used to assert that a WITHHELD lone dimension still prints its nominal with a unit
   * (`2.0000"`). That mattered when such a row was the whole panel. Under Niv's "nothing to add"
   * rule it no longer can be: a single withheld dimension IS a panel that adds nothing, so
   * `renderDimensions` returns the one-line state instead of a nominal nobody needs — the nominal
   * length is printed on McMaster's page, and repeating it under a `no spec` badge told the reader
   * nothing they did not have.
   * 📌 The unit-on-the-nominal contract still holds for the case that survives — a lone SOURCED
   * dimension — which the two tests above cover (`5.994 mm`, `0.5310"`). */
  it("a withheld lone dimension is now the 'nothing to add' state, not a bare nominal", () => {
    const dims = [{
      key: "length", callout: "", label: "Length", symbol: "l", unit: "in" as const, dp: 4,
      nominal: 2, max: 2, min: 2, upperUm: 0, lowerUm: 0,
      source: "not sourced", withheld: "no standard named",
    }];
    expect(addsNothingBeyondThePage(dims)).toBe(true);
    const html = renderDimensions(dims);
    expect(html).toContain("mtol-nothing");
    expect(html).toContain("mtol-nospec");      // the badge survives; it is the shared dead-end mark
    expect(html).not.toContain('2.0000"');      // the number does not
  });

  /* The other side of the rule, and the one that keeps it from swallowing everything: a dimension
   * we COMPUTED is value, so the panel renders normally even when a second row is withheld. This is
   * the undersized leaf's 31 `ASME B18.8.2` rows — McMaster's diameter, the standard's length. */
  it("a computed dimension beside a withheld one still renders", () => {
    const dims = [
      { key: "diameter", callout: "A", label: "Diameter", unit: "in" as const, dp: 4,
        nominal: 0.25, max: 0.25, min: 0.2498, upperUm: 0, lowerUm: -5, source: "McMaster" },
      { key: "length", callout: "B", label: "Length", symbol: "l", unit: "in" as const, dp: 4,
        nominal: 0.375, max: 0.385, min: 0.365, upperUm: 254, lowerUm: -254,
        source: "ASME B18.8.2 (length)" },
    ];
    expect(addsNothingBeyondThePage(dims)).toBe(false);
    expect(renderDimensions(dims)).toContain("0.3650–0.3850");
  });

  /* And the table must NOT start repeating it per row — the header does that job there. */
  it("the table still leaves the unit to its header", () => {
    const table = renderDimensions([HEAD_DIA, HEAD_HT]);
    expect(table).not.toContain('0.5310"');
    expect(headerText(table)).toContain('Nominal"');
  });

  /* And the two renderers must not disagree with each other again — one panel, one order. */
  it("🐞 the pair and the table agree on direction", () => {
    const table = renderDimensions([HEAD_DIA, HEAD_HT]);
    expect(table).toContain("<table");
    expect(table).toContain("0.5230–0.5310");   // min–max, the direction the pair now matches
  });

  /* 🐞 REGRESSION GUARD, from a bug that shipped and was caught on the live panel (92865A172).
   * The header is labelled from the FIRST dimension's unit, so a table mixing units claimed inches
   * for a millimetre row. The caller was fixed; this pins the renderer's half of the contract —
   * when units differ it must stop claiming a single unit and label each value instead.
   * ⚠ The rule existed as a comment above `renderDimensions` and nothing enforced it. */
  it("🐞 a table mixing units labels every value, instead of lying in the header", () => {
    const LEN_MM: DimensionSpec = {
      key: "length", callout: "C", label: "Length", unit: "mm", dp: 2,
      nominal: 11.11, max: 11.11, min: 11.11, upperUm: 0, lowerUm: 0,
      source: "not sourced", withheld: "no source",
    };
    const html = renderDimensions([HEAD_DIA, LEN_MM]);
    // The header must NOT assert one unit for the whole table...
    expect(html).not.toContain('Nominal"');
    expect(html).not.toContain("Nominal mm");
    // ...and each row must carry its own.
    expect(html).toContain('0.5310"');
    expect(html).toContain("11.11 mm");
  });

  it("a table whose units agree still labels the unit ONCE, in the header", () => {
    const html = renderDimensions([HEAD_DIA, HEAD_HT]);
    expect(headerText(html)).toContain('Nominal"');
    expect(html).not.toContain('0.5310"');   // not repeated per row
  });

  it("two or more dimensions render as a table with callouts", () => {
    const html = renderDimensions([HEAD_DIA, HEAD_HT]);
    expect(html).toContain("mtol-dims");
    expect(html).toContain('<td class="mtol-callout">A</td>');
    expect(html).toContain('<td class="mtol-callout">B</td>');
    expect(html).toContain("Head diameter");
    expect(html).toContain("Head height");
  });

  it("every row carries data-dim-key so the sketch can wire highlighting", () => {
    const single = renderDimensions([HEAD_DIA]);
    const multi = renderDimensions([HEAD_DIA, HEAD_HT]);
    expect(single).toContain('data-dim-key="head-dia"');
    expect(multi).toContain('data-dim-key="head-dia"');
    expect(multi).toContain('data-dim-key="head-height"');
  });

  /*
   * ⭐ THE SYMBOL SPAN, PINNED WHERE THE MECHANISM ACTUALLY RUNS (v0.9.22, 2026-08-15).
   *
   * Gate C5 on `98105A055` found ISO 2338's length symbol rendering upright beside the label —
   * **"Length l"** — where `l`, `I` and `1` are one glyph in a sans-serif face. The fix moved the
   * symbol off the shared `.sub` class (which wraps whole sentences elsewhere and must not go
   * italic) onto its own `.mtol-sym`, set in italic per ISO 80000-2.
   *
   * ⛔ This assertion lives HERE, not in `screwLength.dom.test.ts`, because that panel emits no
   * symbol span at all — its negative assertions about symbol spans are vacuous, and a positive
   * control there fails. **A test that can only pass is not a test.**
   */
  it("renders a dimension's symbol in its own italicisable span, not in .sub", () => {
    /* ⭐ This IS the 98105A055 panel: an unsymbol'd diameter deferred to McMaster beside a
     * symbol'd length from the MIL spec. That pairing is what made the asymmetry visible.
     * ⚠ Two dimensions, not one — a single spec renders the `mtol-limits` layout, not the table. */
    const html = renderDimensions([
      {
        key: "diameter", callout: "A", label: "Diameter", unit: "in" as const, dp: 5,
        nominal: 0.09375, max: 0.09375, min: 0.09355, upperUm: 0, lowerUm: -5, source: "McMaster",
      },
      {
        key: "length", callout: "B", label: "Length", symbol: "l", unit: "in" as const, dp: 4,
        nominal: 0.5, max: 0.51, min: 0.49, upperUm: 254, lowerUm: -254,
        source: "MIL-P-21143/2 (length)",
      },
    ]);
    expect(html).toContain('<span class="mtol-sym">');
    expect(html).not.toContain('<span class="sub">');
  });

  /*
   * ⭐⭐⭐ THE SCRIPT ELL — the TENTH look-only defect, and it was in the NINTH's fix.
   *
   * v0.9.22 italicised the symbol so ISO 2338's `l` would stop reading as `I` or `1`. Looking at
   * the fix, in the same session, showed it **traded one ambiguity for a worse one**: an italic `l`
   * in Arial is a slanted vertical stroke that reads as **`/`** — and `/` is a meaningful character
   * in this very panel, because the Tol column prints `0.0000 / -0.0002`. "Length /" reads as a
   * truncated tolerance expression. ⇒ Strictly worse than what it replaced.
   *
   * `ℓ` (U+2113) is the standard typographic answer and is unambiguous in any face.
   * ⭐⭐ **THE LESSON, AND IT IS THE EXPENSIVE ONE: LOOK AT THE FIX, NOT ONLY AT THE DEFECT.** The
   * first look found the defect; only a second look at the corrected render found that the
   * correction was worse. This is why C5 is not one pass, and it is why the leaf's signature was
   * held rather than granted on a green suite.
   */
  it("sets the length symbol as ℓ, never a bare l that could read as I, 1 or /", () => {
    expect(symbolGlyph("l")).toBe("ℓ");
    const html = renderDimensions([
      HEAD_DIA,
      {
        key: "length", callout: "B", label: "Length", symbol: "l", unit: "in" as const, dp: 4,
        nominal: 0.5, max: 0.51, min: 0.49, upperUm: 254, lowerUm: -254, source: "ISO 2338",
      },
    ]);
    expect(html).toContain('<span class="mtol-sym">ℓ</span>');
    expect(html).not.toMatch(/<span class="mtol-sym">l<\/span>/);
  });

  /* ⛔ The substitution is DISPLAY ONLY and must stay narrow. A compound symbol is left alone —
   * rewriting every `l` inside `dk`, `l1` or similar would corrupt symbols the standards do name. */
  it("leaves every other symbol exactly as the standard names it", () => {
    for (const s of ["d", "d₁", "d₂", "dk", "k", "s", "L", "A", "J", "l1"]) {
      expect(symbolGlyph(s), s).toBe(s);
    }
  });

  /*
   * ⚠ The limit labels print the symbol as PLAIN TEXT — no span, so no italic ever reaches them.
   * "l min" had nothing at all to disambiguate it, which makes this the worse of the two sites.
   * ⭐ Fixed in the same pass: a defect fixed in one place and left in another is the §0a-13 trap.
   */
  it("uses ℓ in the max/min/nominal labels too, where no italic can reach", () => {
    const html = renderDimensions([
      {
        key: "length", callout: "", label: "Length", symbol: "l", unit: "mm" as const, dp: 2,
        nominal: 20, max: 20.26, min: 19.74, upperUm: 260, lowerUm: -260, source: "ISO 2338",
      },
    ]);
    expect(html).toContain("ℓ min");
    expect(html).toContain("ℓ max");
    expect(html).not.toMatch(/(^|[^ℓ])\bl (min|max|nominal)\b/);
  });

  /* The complement: a spec with NO symbol emits no span, so the diameter row stays a bare label. */
  it("emits no symbol span when the standard names no symbol", () => {
    expect(renderDimensions([HEAD_DIA])).not.toMatch(/<span class="mtol-sym">/);
  });

  it("limit labels use the standard's own symbol when there is one", () => {
    const withSymbol = renderDimensions([mmSpec("free-od", "Free OD", 3, 3.15, 3.3,
      { symbol: "d₁", source: "ISO 8750" })]);
    expect(withSymbol).toContain("d₁ max");
    expect(withSymbol).toContain("d₁ min");
    // No symbol -> the generic diameter labels the dowel path has always used.
    const noSymbol = renderDimensions([mmSpec("dia", "Diameter", 6, 5.994, 6.0,
      { source: "ISO 286-1" })]);
    expect(noSymbol).toContain("Max Ø");
    expect(noSymbol).toContain("Min Ø");
  });

  it("respects each dimension's own unit and precision", () => {
    expect(fmtVal(0.2268, HEAD_DIA)).toBe('0.2268"');
    const mm = mmSpec("free-od", "Free OD", 3, 3.15, 3.3, { source: "ISO 8750" });
    expect(fmtVal(3.3, mm)).toBe("3.30 mm");
  });

  it("mmSpec derives µm deviations from the mm limits", () => {
    const d = mmSpec("free-od", "Free OD", 3, 3.15, 3.3, { source: "ISO 8750" });
    expect(d.upperUm).toBe(300);
    expect(d.lowerUm).toBe(150);
    expect(d.unit).toBe("mm");
  });

  /* Presentation call #2, closed. The inch socket size J is a bare nominal: ASME B18.3 states no
   * limits for it, so min == max and the old renderer printed "0.1560–0.1560", which reads as a
   * broken range rather than as an honest single value. */
  describe("a bare nominal (min == max) renders as ONE value, not a degenerate range", () => {
    const J: DimensionSpec = {
      key: "socket-size", callout: "J", label: "Hex socket", symbol: "J", unit: "in", dp: 4,
      nominal: 0.156, max: 0.156, min: 0.156, upperUm: 0, lowerUm: 0, source: "ASME B18.3",
      nominalOnly: "ASME B18.3 tabulates J as a nominal key size and states no tolerance for it.",
    };

    it("alone: one labelled value, and the number is not printed twice", () => {
      const html = renderDimensions([J]);
      expect(html).toContain("J nominal");
      expect(html).not.toContain("J max");
      expect(html).not.toContain("J min");
      expect(html.match(/0\.1560/g)).toHaveLength(1);
    });

    it("in a table: 'nominal only', never the 0.1560–0.1560 band", () => {
      const html = renderDimensions([HEAD_DIA, J]);
      expect(html).toContain("nominal only");
      expect(html).not.toContain("0.1560–0.1560");
      // "+0 / +0" would assert a zero-width tolerance — the strongest possible claim, and false.
      expect(html).not.toContain("+0 / +0");
    });

    /* ⚠ THE DISTINCTION THAT MUST NOT BLUR. Both mute their limit cells, so the only thing
     * separating "the standard gives no tolerance" from "we could not source one" is the wording
     * and the greying. Collapsing them would make the panel assert something false in one
     * direction or the other. */
    it("is NOT styled or worded as withheld — it is sourced data", () => {
      const html = renderDimensions([HEAD_DIA, J]);
      expect(html).not.toContain("mtol-nospec");
      expect(html).not.toContain("mtol-dim-withheld");
      expect(html).toContain('title="ASME B18.3 tabulates J as a nominal key size');
    });

    it("a withheld row still reads 'not sourced' and still greys out", () => {
      const withheld: DimensionSpec = { ...J, nominalOnly: undefined, withheld: "no source" };
      const html = renderDimensions([HEAD_DIA, withheld]);
      expect(html).toContain("mtol-nospec");
      expect(html).toContain("mtol-dim-withheld");
      expect(html).not.toContain("nominal only");
    });

    /* ⚠ THE DELIBERATE BOUNDARY. Two limits that merely ROUND to the same string are a genuine
     * band displayed at too few decimals — a precision fault to fix at the dp, NOT a bare nominal.
     * Relabelling it "nominal only" would convert a display bug into a false statement about the
     * standard, so the trigger is exact equality and this case must fall through unchanged. */
    it("limits that only ROUND alike are not mistaken for a bare nominal", () => {
      const rounds: DimensionSpec = {
        ...J, max: 0.15601, min: 0.15599, nominalOnly: undefined,
      };
      const html = renderDimensions([HEAD_DIA, rounds]);
      expect(html).not.toContain("nominal only");
    });
  });

  it("table header carries the unit so cells stay bare", () => {
    const html = renderDimensions([HEAD_DIA, HEAD_HT]);
    expect(headerText(html)).toContain('Nominal"');
    expect(headerText(html)).toContain('Limits"');
  });

  /* 🐞🐞 THE UNIT THE CSS CORRUPTED (2026-08-07, live `91280A148`) — see `dimensions.ts` unitTh.
   * `content.css` uppercases `th`, and CSS maps `µ` (U+00B5) to `Μ` (U+039C GREEK CAPITAL MU), so
   * the micrometre column rendered as `TOL MM` — millimetres, 1000× wrong, directly above a metric
   * table whose other two columns really ARE mm.
   *
   * ⚠⚠ READ THIS BEFORE TRUSTING THIS TEST: it is a PROXY and cannot see the bug. jsdom does not
   * apply `text-transform`, so the corrupted glyph is invisible here and `toContain("µm")` passed
   * happily throughout. What this pins is the MECHANISM — every unit token must sit inside a `.u`
   * span, which is what opts it out of the uppercasing. That is checkable; the glyph is not.
   * 📌 The honest verification is a screenshot, and that is how it was found. This test only stops
   * the fix being undone silently. */
  it("🐞 every unit in the header opts OUT of the uppercasing (µ would become Μ)", () => {
    for (const html of [renderDimensions([HEAD_DIA, HEAD_HT]), renderDimensions([HEAD_MM_A, HEAD_MM_B])]) {
      const head = /<thead>[\s\S]*?<\/thead>/.exec(html)![0];
      // No unit token may appear OUTSIDE a `.u` span — that is the whole property.
      const bare = head.replace(/<span class="u">.*?<\/span>/g, "");
      expect(bare).not.toContain("µm");
      expect(bare).not.toContain("mm");
      expect(bare).not.toContain('"');
    }
  });

  /* ⭐⭐ THE UNIT RULE IN THE SHARED TABLE — v0.9.8, Niv's rule: tolerance numbers follow the
   * PRODUCT's units. The `Tol` column was hardcoded to µm for every family, so an inch table read
   * `Nominal" | Tol µm | Limits"` — a stray metric unit between two inch ones.
   * ⚠ This test used to REQUIRE `µm` in both headers, i.e. it pinned the defect. */
  it("🐞 an inch table states its tolerances in inches, a metric one in µm", () => {
    const inch = /<thead>[\s\S]*?<\/thead>/.exec(renderDimensions([HEAD_DIA, HEAD_HT]))![0];
    expect(inch).not.toContain("µm");
    expect(inch.match(/<span class="u">"<\/span>/g)!.length).toBe(3);   // nominal, tol, limits

    const metric = /<thead>[\s\S]*?<\/thead>/.exec(renderDimensions([HEAD_MM_A, HEAD_MM_B]))![0];
    expect(metric).toContain('<span class="u"> µm</span>');
    expect(metric).toContain('<span class="u"> mm</span>');
  });

  /* ⚠ A MIXED-unit table keeps µm: there is no single product unit to follow, and inventing one is
   * how the §0a-21 header came to lie in the first place. */
  it("a mixed-unit table falls back to µm rather than picking a side", () => {
    const LEN_MM: DimensionSpec = { ...HEAD_MM_B, key: "length", label: "Length" };
    const head = /<thead>[\s\S]*?<\/thead>/.exec(renderDimensions([HEAD_DIA, LEN_MM]))![0];
    expect(head).toContain('<span class="u"> µm</span>');
  });
});
