/* ⭐ WRAPPED BUSHES — ISO 3547-1 (0.9.60). A PTFE-lined, bronze-backed steel bush is not round and
 * its butt joint is open until it is pressed in, so its bore can't be bought or measured free: the
 * running bore is made by the HOUSING. McMaster prints the OD band and length band, and rates the ID
 * "Not Rated" — the numbers a designer actually needs (wall, housing bore, pressed-in bore, shaft)
 * are the gap. All sourcing: SOURCING_BUSHINGS.md and src/engines/iso3547.ts.
 *
 * ⛔ Served ONLY for a metric page that cites ISO 3547, or whose construction is the ISO 3547-4 P1
 * metal-polymer (PTFE / bronze / steel shell) AND whose printed OD band equals ISO 3547-1 Table 6 —
 * the page's own numbers have to agree before ours are added. Every other sleeve bearing (sintered
 * oil-embedded bronze, solid plastic, inch) gets a named "not covered yet", never a borrowed table. */
import type { DimensionSpec } from "../types";
import { detectSleeveBearing, type SleeveBearingPage } from "../detection/bushing";
import { lookupBush, ISO3547_STANDARD, SHAFT_SOURCE, type Iso3547Bush } from "../engines/iso3547";
import { detectStandard, detectMilSpec } from "../detection/detect";
import { renderDimensions, whyBlock, noStandardLine, NO_SPEC } from "./dimensions";
import { renderSketch, calloutLabels } from "./sketch";

function gap(title: string, short: string, full: string): string {
  return '<div class="mtol-result"><div class="big">' + NO_SPEC + title + "</div>" +
    '<div class="sub" style="margin-top:6px">' + short + "</div>" + whyBlock(full) + "</div>";
}

function row(
  key: string, label: string, symbol: string, nominal: number, min: number, max: number, source: string,
): DimensionSpec {
  return {
    key, callout: "", label, symbol, unit: "mm", dp: 3, nominal, min, max,
    upperUm: Math.round((max - nominal) * 1000), lowerUm: Math.round((min - nominal) * 1000), source,
  };
}

function withheldRow(key: string, label: string, symbol: string, nominal: number, reason: string, short: string): DimensionSpec {
  return {
    key, callout: "", label, symbol, unit: "mm", dp: 2, nominal, min: nominal, max: nominal,
    upperUm: 0, lowerUm: 0, source: "not sourced", withheld: reason, withheldShort: short,
  };
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.0005;

function familyName(p: SleeveBearingPage): string { return p.flanged ? "Flanged sleeve bearing" : "Sleeve bearing"; }

function served(p: SleeveBearingPage, b: Iso3547Bush): string {
  const src = ISO3547_STANDARD;
  const dims: DimensionSpec[] = [
    row("outside-dia", "Outside Ø, before press-fit", "Do", b.doNom, b.doMin, b.doMax, src + " Table 6"),
    row("wall", "Wall thickness", "s₃", b.s3, b.s3Min, b.s3Max, src + " Table 3, series B"),
    row("housing", "Housing bore (" + b.housing.cls + ")", "DH", b.doNom, b.housing.min, b.housing.max,
      b.housing.cls === "H7" ? src + " (H7)" : "GGB DU / Permaglide (H6 to 5.5 mm)"),
    row("assembled-id", "Inside Ø, pressed in", "Di,a", b.di, b.idMin, b.idMax, src + " §4"),
    row("shaft", "Shaft (" + b.shaft.cls + ")", "dJ", b.di, b.shaft.min, b.shaft.max, SHAFT_SOURCE),
  ];
  if (!p.printsLengthTol && p.lengthMm != null) {
    dims.push(withheldRow("length", "Length", "B", p.lengthMm,
      "ISO 3547-1 Table 1 gives the width tolerance (±0.25, ±0.5 or ±0.75 mm) cell by cell for each " +
      "size and width, and that grid isn't held here as a checked table — so no band is quoted.",
      "Length tolerance not served yet."));
  }
  if (p.flanged) {
    const why = "Flange Ø and flange thickness aren't in ISO 3547-1:1999 (the edition held); only GGB's " +
      "own DU tables give them — one source, so they're withheld.";
    if (p.flangeOd != null) dims.push(withheldRow("flange-od", "Flange Ø", "Dfl", p.flangeOd, why, "Flange dims not sourced yet."));
    if (p.flangeThk != null) dims.push(withheldRow("flange-thk", "Flange thickness", "sfl", p.flangeThk, why, "Flange dims not sourced yet."));
  }
  const archetype = p.flanged ? "flanged-bushing" : "bushing";
  const keys = dims.map((d) => d.key);
  const symbols: Record<string, string> = {};
  for (const d of dims) if (d.symbol) symbols[d.key] = d.symbol;
  const L = calloutLabels(archetype, keys, symbols);
  const useSymbols = keys.every((k) => L[k] === symbols[k]);
  const withCallouts = dims.map((d) => {
    const spec = { ...d, callout: L[d.key]! };
    if (useSymbols) delete (spec as { symbol?: string }).symbol;
    return spec;
  });
  const why =
    "A wrapped bush isn't round until it is pressed in, so its bore is set by the housing: ISO 3547-1 §4 " +
    "takes housing max − 2 × wall min and housing min − 2 × wall max, assuming a rigid steel housing. " +
    "With the shaft above the running clearance is <b>" + b.clearanceMin.toFixed(3) + "–" +
    b.clearanceMax.toFixed(3) + " mm</b>. " +
    "The outside Ø is checked under load in a split test block (ISO 3547-2 test A), not with calipers. " +
    "ISO 3547-1 recommends an H7 housing; GGB and Permaglide use H6 up to 5.5 mm. The shaft class is " +
    "theirs too — ISO 3547 leaves it to the clearance you need. Aluminium or thin-walled housings " +
    "expand: bore them smaller (GGB DU handbook Table 10). " +
    (p.citesIso3547
      ? "This page cites ISO 3547."
      : "This page doesn't cite ISO 3547: it is served because its construction is the ISO 3547-4 P1 " +
        "material (PTFE lining, bronze, steel back), which ISO 3547-1 allows only in series B, and " +
        "McMaster's own OD band matches ISO 3547-1 Table 6.") +
    " Sources: ISO 3547-1:1999 Tables 3 and 6, GGB (Glacier Garlock) DU Designer's Handbook, " +
    "Schaeffler Permaglide ISO-tolerance tables.";
  return '<div class="mtol-result">' +
    '<div class="mtol-section-title">Wrapped bush tolerances — not on the page</div>' +
    renderSketch(archetype, keys, L) +
    /* One short line under the table, everything else in the Why? toggle (the session-39 rule). */
    renderDimensions(withCallouts, undefined, why).replace('<details class="mtol-why-more">',
      '<div class="sub">The bore size comes from the housing it’s pressed into.</div><details class="mtol-why-more">') +
    "</div>";
}

/** The panel's answer for a sleeve-bearing page, or null when the page isn't one (the caller then
 *  falls through to its generic "not covered" result). */
export function bushingResult(): string | null {
  const p = detectSleeveBearing();
  if (!p) return null;
  const family = familyName(p);
  /* No standard cited (all four bearing captures): the one line says so and the family reason moves
   * into Why? — see `noStandardLine()`. */
  const notCovered = (title: string, short: string, full: string) =>
    detectStandard() || detectMilSpec()
      ? gap(title, short, full)
      : gap(title, noStandardLine("bearing"), short + " " + full);
  if (!p.metric) {
    return notCovered(family + " — not covered yet", "Inch sleeve bearings aren’t covered yet.",
      "ISO 3547 is a metric standard, and this page cites no inch standard for the bushing's " +
      "tolerances, so I add nothing rather than borrow the wrong table.");
  }
  if (!p.citesIso3547 && !p.ptfeSteelBacked) {
    /* A PTFE lining in a non-steel shell (7751K73: 6061 aluminum) fails on the shell, not the
     * lining — name the shell, or "this one is ptfe" reads as if PTFE were the problem. */
    const otherShell = /ptfe/i.test(p.material) && p.shell && !/steel/i.test(p.shell);
    const what = otherShell ? "PTFE in a " + p.shell.toLowerCase() + " shell" : p.material.toLowerCase();
    return notCovered(family + " — not covered yet",
      "Only ISO 3547 wrapped bushes are covered" + (what ? "; this one is " + what : "") + ".",
      otherShell
        ? "ISO 3547 covers wrapped bushes rolled from steel-backed strip. A PTFE bearing in an " +
          p.shell.toLowerCase() + " shell is made differently and its tolerances are the maker's own, " +
          "which aren't in this extension."
        : "ISO 3547 covers wrapped bushes rolled from strip. A sintered oil-embedded, solid bronze or " +
          "plastic sleeve bearing is made differently and has its own tolerances, which aren't in this " +
          "extension yet.");
  }
  if (p.di == null || p.doNom == null) {
    return gap("Size not found on this page", "I couldn’t read the shaft and housing sizes.",
      "Every ISO 3547 number depends on the bush's inside and outside diameters; without both I won't assume a size.");
  }
  const b = lookupBush(p.di, p.doNom);
  if (!b) {
    return gap(family + " — size not in ISO 3547",
      "Ø" + p.di + " × Ø" + p.doNom + " mm isn’t an ISO 3547-1 wall size.",
      "ISO 3547-1 Table 3 tabulates walls of 0.75, 1, 1.5, 2 and 2.5 mm (outside Ø up to 140 mm " +
      "from two sources); this bush's wall, (Do − Di)/2, is none of those or is beyond that range.");
  }
  if (!p.citesIso3547) {
    if (!p.printedOd) {
      return gap(family + " — not identified as ISO 3547",
        "The page cites no standard and prints no OD band to check.",
        "Its construction looks like an ISO 3547 wrapped bush, but with no standard cited and no OD " +
        "tolerance printed there's nothing on the page to confirm it, so I won't add ISO numbers.");
    }
    if (!near(p.printedOd.min, b.doMin) || !near(p.printedOd.max, b.doMax)) {
      return gap(family + " — not identified as ISO 3547",
        "McMaster’s OD band doesn’t match ISO 3547-1.",
        "The page prints OD " + p.printedOd.min.toFixed(3) + "–" + p.printedOd.max.toFixed(3) +
        " mm; ISO 3547-1 Table 6 gives " + b.doMin.toFixed(3) + "–" + b.doMax.toFixed(3) +
        " mm for this size. Since the page cites no standard, that disagreement means I can't " +
        "assume ISO 3547 governs the rest.");
    }
  }
  return served(p, b);
}
