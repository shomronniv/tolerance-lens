/* Panel + launcher UI. Renders engine output; SPA-aware wiring lives in content.ts. */
import { compute } from "../engines/iso286";
import { lookup as slottedLookup, TABLE as SLOTTED_TABLE } from "../engines/iso8752";
import { lookup as lightLookup, bounds as lightBounds, STANDARD as LIGHT_STANDARD } from "../engines/iso13337";
import { lookup as coiledLookup, bounds as coiledBounds, LABELS as COILED_LABELS } from "../engines/iso8750";
import {
  getSpecs, detectStandard, detectHasTolerance, detectPartType, detectNominalMm,
  detectUnits, detectSpringStandard, detectCoiledStandard, detectDutyRating,
  specValue, detectThreadClass, detectThreadRole, detectDowelClass, detectShownTolerance,
  detectLengthMm, detectLengthInch, detectScrewNominalInch, detectHeadHeightInch, detectHeadWidthMm, detectFullyThreaded,
  detectDowelLengthStandard, detectHeadStyle, detectMetricScrewLengthStandard, detectIsDowelPin,
  detectNonStandardToleranceRating, detectNonMetallicMaterial, detectNonPlainDowelReason,
  detectHeadedPin, detectIsGroovedRoundHeadStud, detectNominalInch,
  detectMilSpec, detectPullOutThreadSize, detectIsPullOutDowel, detectOutOfScopeFamily, detectThreadedFamily,
  detectRoundFlatHead, type RoundFlatHeadKind,
  detectNonScrewThreadType, detectIsThreadedFastener,
} from "../detection/detect";
import {
  lookup as lookupSocketCap, lookupInch as lookupSocketCapInch,
  lookupInchByNominal as lookupSocketCapInchByNominal,
  STANDARD as SC_STANDARD, INCH_STANDARD as SC_INCH_STANDARD,
} from "../engines/socketcap";
import {
  lookupMetric as lookupHexMetric, normaliseMetricSize as normaliseHexMetricSize,
  pickGrade as pickHexGrade, lookupInch as lookupHexInch,
  lookupInchByNominal as lookupHexInchByNominal, DIN_S_AT_DIVERGENT, DIN_931_HEAD, DIN_931_STANDARD,
  resolveInchProductByHeadHeight,
  METRIC_STANDARD as HEX_METRIC_STANDARD, INCH_STANDARD as HEX_INCH_STANDARD,
  METRIC_B_FROM_1999, METRIC_B_FROM_2011, METRIC_B_GAP_REASON,
} from "../engines/hexbolt";
import {
  parseThreadSize, lookupThread, metricControlledDiameter, unifiedControlledDiameter, defaultClass, coverage, isSupportedClass,
} from "../engines/thread";
import {
  iso8734Length, ISO8734_STANDARD, iso8750Length,
  iso8744Length, ISO8744_STANDARD, iso8735Length,
  iso2338Length, ISO2338_STANDARD, type CoiledDuty,
  asmeB1882Length, ASME_B1882_STANDARD,
  asmeB1882GroovedLength, ASME_B1882_GROOVED_STANDARD,
  milP21143Length, MIL21143_2_LENGTH_TOL_IN,
  ms16555Length, MS16555_STANDARD, MS16555_LENGTH_TOL_IN,
} from "../engines/pinLength";
import {
  asmeB183Length, ASME_B18_3_LENGTH_STANDARD, asmeB1863Length, ASME_B18_6_3_LENGTH_STANDARD,
  asmeB1831mLength, ASME_B18_3_1M_LENGTH_STANDARD, ISO_4759_1_LENGTH_STANDARD,
  asmeB1821Length, ISO_4759_1_LENGTH_CLASS, ISO_4759_1_GRADE_B_LENGTH_STANDARD,
} from "../engines/screwLength";
import {
  lookupGroovedStudByNominalIn, ASME_B1882_STUD_STANDARD, type GroovedStudRow,
} from "../engines/groovedstud";
import { din7979Bore } from "../engines/din7979";
import { lookupDin934, DIN_934_STANDARD } from "../engines/din934";
import { lookupIso4032, ISO_4032_STANDARD } from "../engines/iso4032";
import {
  lookupAsmeHexNut, hexNutHeightMatches, hexNutWidthMatches, ASME_B18_2_2_STANDARD,
} from "../engines/asmeHexNut";
import {
  springDiameter, springLength, coiledSizeExists, ASME_SPRING_STANDARD,
  type SpringType, type CoiledDuty as InchCoiledDuty,
} from "../engines/asmeSpringPin";
import type { PartType, DimensionSpec, Archetype } from "../types";
import {
  lookupHead, metricKey, inchKeyByNominal, inchKeyFromThreadSize, HEAD_STANDARD, HEAD_INCH_NOMINAL, HEAD_ANGLE, METRIC_PAN_JS15_MAX_MM,
  type HeadFamily, type HeadDims,
} from "../engines/screwHeads";
import { metricSocket, b183Socket, b183HeadSocket, parseDriveSize, type SocketLimits } from "../engines/hexSocket";
import {
  renderDimensions, renderGapRows, whyBlock, mmSpec, fmtUm, inchFraction, inchDp, NO_SPEC,
  addsNothingBeyondThePage, symbolGlyph, noStandardLine,
} from "./dimensions";
import { renderSketch, calloutLetters, calloutLabels, wireSketch } from "./sketch";
import { retainingRingSection } from "./retainingRing";
import { bushingResult } from "./bushing";
import { lockWasherSection } from "./lockWasher";
import { plainWasherSection } from "./plainWasher";
import { shoulderScrewSection, shoulderGapLine } from "./shoulder";
import { setScrewSection, setScrewSources } from "./setScrew";
import { heavyHexSection, heavyHexSources } from "./heavyHex";
import { hexMachineScrewSection, hexMachineScrewSources } from "./hexMachineScrew";
import { flangeScrewSection, flangeScrewSources } from "./flangeScrew";

const UNIFIED_CLASSES = ["2A", "3A", "2B", "3B"];
const METRIC_CLASSES = ["6g", "4g", "6h", "6H", "4H"];

// h8 is here because ISO 2338 dowel pins are specified to it — leaving it out would force an
// h8 page to fall back to a class we'd have to assume.
const SHAFT_CLASSES = ["h6", "h7", "h8", "g6", "f7", "k6", "m6", "n6", "p6", "js9"];
const HOLE_CLASSES = ["H7", "H8", "G7", "K7", "N7", "P7", "JS9"];
const QUICK = ["h6", "m6", "n6", "p6"];

const state: { mode: "auto" | PartType; threadClass: string | null; dowelClass: string | null } =
  { mode: "auto", threadClass: null, dowelClass: null };
function $(id: string) { return document.getElementById(id); }
/* Page-derived text going into innerHTML. Same sink lesson as escAttr() in dimensions.ts — an
 * inch value carries a `"` and a stray `<` would silently eat the rest of the sentence. */
function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function round(x: number, n: number): number { const f = Math.pow(10, n); return Math.round(x * f) / f; }

/* LENGTH tolerance (S2b) — the dimension McMaster omits on every pin, even the ones where it
 * prints a Diameter Tolerance (verified on 98381A374).
 *
 * Only DIN 6325 / ISO 8734 compute, and ⭐ they compute DIFFERENTLY — corrected 2026-08-02:
 *   - DIN 6325 → **js14**, an ISO 286 class, so `compute()` handles it with no new table
 *     (sourcing oracle in tests/engines.test.ts).
 *   - ISO 8734 → a **banded symmetric ±**, from src/engines/pinLength.ts.
 * These were previously both routed through js14 on an assumed equivalence between the two
 * standards. That assumption is wrong — see the header of pinLength.ts for the sources and for
 * Ganter's verbatim denial of it. Every other family is NAMED and WITHHELD: the ISO 2338 / DIN 7
 * band values and ASME B18.8.2's flat ±0.010" are still single-sourced, and shipping a
 * single-sourced number is what Guiding Principle 1 exists to stop. Saying which standard we're
 * missing is more
 * useful to the buyer than silence, and it can't be mistaken for a computed answer. */
/* ⭐ ONE LETTER SYSTEM, NOT TWO — the N1 rule, extended to spring pins on 2026-08-05.
 * The socket-head path has used the standard's own symbol as the callout since v0.7.3, but the
 * spring-pin path still drew a positional "A" while the numbers directly beneath it were headed
 * "D₁". Two letters for one dimension, and the one matching the standard was not the one on the
 * drawing — exactly what N1 was written to eliminate. ⚠ Found by LOOKING at 91612A221 live; no
 * test caught it, because every test asserted the key↔callout invariant, which "A" satisfies.
 * ⚠ The symbol is PER STANDARD, like the screw side: ISO 8750 coiled calls the free OD `d₁`,
 * ISO 8752 calls it `d₂`, ISO 8748/8751 light calls it `d`. Each page shows its own vocabulary.
 * Falls back to the positional letter via calloutLabels() if a symbol is ever missing.
 *
 * 📌 The key list is DERIVED from the dims actually built, never hardcoded — the same rule that
 * retired `SC_KEYS` on the screw side in v0.7.1. Coiled pins gained a length on 2026-08-05 and
 * slotted pins still have none, so a fixed list would letter the drawing for a dimension the
 * table doesn't have. Callouts are assigned over the WHOLE set at once for the same reason. */
function springSection(
  symbol: string, nominal: number, min: number, max: number, source: string,
  length?: DimensionSpec | null,
): string {
  const od = mmSpec("free-od", "Free outside diameter", nominal, min, max, { source, symbol });
  return springDims(length ? [od, length] : [od]);
}

/* Session 40 (Niv, 95755A404): spring pins have no "Free Ø …" headline — the free-OD row says it.
 * Only the off-size warning survives, and only when the page's size isn't a tabulated one. */
function nearLine(nearNote: string): string {
  return nearNote ? '<div class="sub" style="margin-bottom:6px">' + nearNote.trim() + "</div>" : "";
}

/* The sketch + table half of `springSection`, shared with the inch path (v0.9.50), which builds
 * its dims in inches and so cannot go through `mmSpec`. */
function springDims(dims: DimensionSpec[]): string {
  const keys = dims.map((d) => d.key);
  const symbols: Record<string, string> = {};
  for (const d of dims) if (d.symbol) symbols[d.key] = d.symbol;
  const labels = calloutLabels("spring-pin", keys, symbols);
  const useSymbols = keys.every((k) => labels[k] === symbols[k]);
  const withCallouts = dims.map((d) => {
    const spec = { ...d, callout: labels[d.key]! };
    // Dropped when it IS the callout — showing it twice was the confusion this replaces.
    if (useSymbols) delete (spec as { symbol?: string }).symbol;
    return spec;
  });
  /* Sketch and table get THE SAME label map — the single-source-of-truth rule from sketch.ts §11.
   * Passing them separately is how the drawing and the table drifted apart in the first place. */
  return renderSketch("spring-pin", keys, labels) + renderDimensions(withCallouts);
}

/* Coiled-pin length. Sourced 2026-08-05 (SPIROL + amironic, see pinLength.ts) after Niv asked why
 * 91612A221 showed a diameter tolerance and no length — it had never had one.
 * ⚠ COILED ONLY. Slotted pins (ISO 8752 / ISO 13337) get `null` and therefore a WITHHELD ROW, not
 * a number: neither source states a slotted length tolerance. */
function coiledLength(
  duty: CoiledDuty = "standard", nominalDiaMm?: number,
): { spec: DimensionSpec | null; note: string } {
  const lengthMm = detectLengthMm();
  if (lengthMm == null) return { spec: null, note: "" };
  const r = iso8750Length(lengthMm, duty, nominalDiaMm);
  /* ⚠ N2, and this branch is REACHABLE now in a way it barely was before. A sourced duty whose
   * LENGTH falls outside its own tabulated range must still show a visible withheld row — silence
   * reads as a broken extension. Light duty makes this common: its floor is 4 mm where standard
   * duty's is 1 mm, so an ordinary 3 mm light pin lands here. */
  if (!r) {
    return {
      spec: withheldLength("This pin's length is outside the range our sources tabulate for " +
        "this duty — light-duty coiled pins are listed from 4 mm, standard and heavy from 1 mm, " +
        "and none beyond 200 mm. I'm not extrapolating a band to reach it.", "mm",
        "Length outside the range tabulated for this duty."),
      note: "",
    };
  }
  return {
    // ⚠ r.standard, not ISO8750_STANDARD — one standard per page, the N1 rule (§0a-12).
    spec: mmSpec("length", "Length", round(lengthMm, 2), r.min, r.max,
      { symbol: "l", source: r.standard }),
    note: " Length tolerance is <b>±" + r.plusMinus + " mm</b> — symmetric, stepping by length " +
      "band (±0.25 to 10 mm, ±0.5 to 50 mm, ±0.75 above). McMaster prints the nominal only.",
  };
}

/* A length we cannot source is a VISIBLE ROW, not silence — the N2 rule, extended to spring pins.
 * ⭐ Niv has now asked "where is the length?" twice: once about a metric screw (which produced N2
 * in session 8) and once about a slotted-pin page. Silence reads as a bug in the extension, so
 * absence has to be legible as a DECISION. Shows the nominal, which we do know, and em-dashes. */
/* 🐞 LIVE FIX 2026-08-07 (session 12) — `unit` exists because this row shipped a number in the
 * WRONG UNIT on a real page, and it was found by looking at the panel, not by any test.
 *
 * On `92865A172` (1/4"-20 × 7/16") the hex table rendered `Length 11.11` — millimetres — in a
 * table whose columns are headed with the FIRST dimension's unit, which on an inch page is
 * INCHES. So a 7/16" screw read as an 11-inch one, directly beneath four correct inch rows.
 * ⚠ The withhold made it *look* safe: no tolerance was claimed, so nothing flagged it. But the
 * NOMINAL is not withheld — `dimensions.ts` shows it deliberately ("that much is on the page and
 * is not in doubt") — and a nominal in the wrong unit is a wrong number, which is the one thing
 * this project says is worse than no number.
 * 📌 `dimensions.ts` had already written the rule this broke: "families should not mix units in
 * one group." The rule was there; nothing enforced it. See the guard in dimensions.dom.test.ts.
 *
 * Defaults to mm so the four PIN families (all genuinely metric) are untouched. */
/* ⭐ SESSION 39 — one short visible line, the full explanation behind "Why?" (Niv: "too much
 * information and explanation below the table, we need to reduce it dramatically … for all").
 * `briefFirst` shows the explanation's first sentence and folds the rest; `brief` takes a
 * hand-written short line when the first sentence doesn't stand on its own. */
function brief(short: string, full: string): string {
  return '<div class="sub">' + short + "</div>" + whyBlock(full);
}
function briefFirst(full: string): string {
  const m = /^[\s\S]*?[.!?](?:<\/b>)?(?=\s|$)/.exec(full.trim());
  const first = m ? m[0] : full;
  return brief(first, full.trim().slice(first.length).trim());
}

export function withheldLength(reason: string, unit: "mm" | "in" = "mm", short?: string): DimensionSpec | null {
  if (unit === "in") {
    const lengthIn = detectLengthInch();
    if (lengthIn == null) return null;
    return {
      key: "length", callout: "", label: "Length", symbol: "l", unit: "in", dp: inchDp(lengthIn),
      nominal: lengthIn, max: lengthIn, min: lengthIn, upperUm: 0, lowerUm: 0,
      source: "not sourced", withheld: reason, ...(short ? { withheldShort: short } : {}),
    };
  }
  const lengthMm = detectLengthMm();
  if (lengthMm == null) return null;
  return {
    key: "length", callout: "", label: "Length", symbol: "l", unit: "mm", dp: 2,
    nominal: round(lengthMm, 2), max: lengthMm, min: lengthMm, upperUm: 0, lowerUm: 0,
    source: "not sourced", withheld: reason, ...(short ? { withheldShort: short } : {}),
  };
}

const LENGTH_CLASS = "js14";
const LENGTH_SOURCE = "DIN 6325 (length js14)";
/* Both designations are named because both appear on these pages and in the sources: McMaster
 * prints `DIN 7979D-m6`, and ISO 8735 is the standard the number now actually comes from.
 * ⚠⚠ THIS STRING CHANGED TWICE IN ONE DAY AND THE SECOND CHANGE UNDID THE FIRST. It read
 * "DIN 7979D / ISO 8735 (length js15)" for four versions; v0.9.36 dropped "js15" on the belief the
 * rule was ISO 8735's band; v0.9.37 restored js15 AND dropped "ISO 8735", because DIN 7979's own
 * Table 1 says `l js15` and ISO 8735 says something different. ⇒ It now names ONE document — the
 * one McMaster's page cites, in the page's own designation (N1) — and the rule that document
 * actually states. Naming two standards that disagree, as it did for four versions, hid a real
 * divergence behind a slash. The TABLE reference lives in the note, where there is room for it. */
/* 🔴 SESSION 34 — was the constant "DIN 7979D (length js15)", which told the 25 vented pins
 * citing `DIN 7979C-m6` that their rule came from Type D. DIN 7979 (1977) Table 1 is one table for
 * BOTH types (d1 m6, l js15, same tapped hole; C unhardened, D hardened), so C is sourced — the
 * label just has to carry the type the page prints. No letter printed ⇒ plain "DIN 7979". */
function din7979LengthSource(): string {
  const type = /DIN\s?7979\s?([CD])\b/i.exec(getSpecs()["Specifications Met"] || "")?.[1];
  return "DIN 7979" + (type ? type.toUpperCase() : "") + " (length js15)";
}

function dowelLength(): { spec: DimensionSpec | null; note: string } {
  const lengthMm = detectLengthMm();
  if (lengthMm == null) return { spec: null, note: "" };
  const std = detectDowelLengthStandard();

  // DIN 6325 — js14, an ISO 286 class, so the shipped engine computes it.
  if (std === "din6325") {
    try {
      const r = compute(lengthMm, LENGTH_CLASS);
      return {
        // No callout letter here on purpose: the render site assigns it via calloutLetters(),
        // because which letter length gets depends on whether diameter is on screen too.
        spec: mmSpec("length", "Length", round(lengthMm, 2), r.lower_mm, r.upper_mm,
          { symbol: "l", source: LENGTH_SOURCE }),
        note: "Length tolerance is <b>js14</b> per DIN 6325 — symmetric, and it widens with " +
          "length (IT14). McMaster prints the nominal only.",
      };
    } catch { return { spec: null, note: "" }; }
  }

  /* ISO 2338 — RESOLVED session 11 from the standard's own Table 1 (see pinLength.ts).
   * ⚠ Its band VALUES match ISO 8734's but its DOMAIN is 2–200 mm, not 3–100. Deliberately a
   * separate call: routing this through iso8734Length() would silently withhold at l=2 and across
   * l=120–200, all of which ISO 2338 tabulates. */
  if (std === "iso2338") {
    const r = iso2338Length(lengthMm);
    if (r) {
      return {
        spec: mmSpec("length", "Length", round(lengthMm, 2), r.min, r.max,
          { symbol: "l", source: ISO2338_STANDARD }),
        note: "Length tolerance is <b>±" + r.plusMinus + " mm</b> per ISO 2338 — symmetric, and " +
          "it steps by length band (±0.25 to 10 mm, ±0.5 to 50 mm, ±0.75 to 200 mm). " +
          "⚠ ISO 2338 measures length <b>including</b> the crowns; DIN 7 excludes them. " +
          "McMaster prints the nominal only.",
      };
    }
    /* C3 — a row, not a floating sentence, so every branch of this family answers in one shape. */
    return {
      spec: withheldLength("This pin's length is outside the 2–200 mm range ISO 2338 tabulates. " +
        "Above 200 mm the standard gives only a 20 mm step and no tolerance."),
      note: "This pin cites <b>ISO 2338</b>, but its length is outside the " +
        "2–200 mm range that standard tabulates — above 200 mm it gives only a 20 mm step and no " +
        "tolerance, so I'm not extrapolating one.",
    };
  }

  /* 🔴🔴 THE LENGTH NIV KEPT ASKING FOR — DIN 7979D = js15, SHIPPED 2026-09-06.
   *
   * Niv, on the v0.9.31 shots: *"not happy about the results, in most of the SKU's we dont show the
   * length, even though we have a reference to a standard."* He was right, and §F of the audit only
   * made the refusal LEGIBLE — it did not remove it. `97355A571` / `98432A286` cite DIN 7979D-m6,
   * we have held `js15` since session 5, and it sat withheld purely on the second-source rule.
   *
   * ⭐ NOW TRIPLE-SOURCED, which is the same bar DIN 6325 = js14 shipped on (see pinLength.ts §20):
   *   1. intafast.com Dowel_pin_specifications.pdf — held since session 5.
   *   2. **Elesa+Ganter's own DIN 7979 datasheet**, table header, verbatim: `d1 m6 | l1 js15`.
   *   3. **Rubix / NF E27-475 datasheet**, in prose: *"The tolerance class of outer diameter d is
   *      m6. The nominal length (L tolerance class js15) includes the rounded ends."*
   * Sources 2 and 3 also cite **ISO 8735** as the equivalent, and 3 lists `ISO 8735 A` and
   * `DIN 7979 D` on one part — so the two designations are the same article on length.
   *
   * ⭐⭐ AND THE PAIRING IS CORROBORATED BY McMASTER'S OWN PRINTED NUMBER — the strongest evidence
   * available here, and it costs nothing. Both new sources give the DIAMETER as `m6` in the same
   * breath as the length as `js15`. McMaster prints `Diameter Tolerance: 0.007 mm to 0.018 mm` on
   * `97355A571`, and our ISO 286 engine computes m6 at Ø16 as **+18/+7 µm** — the same numbers,
   * from a document that does not cite McMaster and a vendor that does not cite the datasheets.
   * ⇒ The half of each source we CAN check against data we did not write is exactly right, on
   * every one of these pages. That is the §0a-37 standard applied to a transcription.
   *
   * ⛔ SCOPE: `din7979` only. DIN 7 and ASME B18.8.2 (inch) remain single-sourced and remain
   * withheld below — this change removes one name from that list, it does not relax the rule.
   * ⚠ The "including the rounded ends" note is source 3's, verbatim in substance, and it is a real
   * measurement convention — the same kind of trap as ISO 2338-vs-DIN 7 on crowns. */
  /* 🔴🔴 CORRECTED 2026-09-16 — js15 WAS THE WRONG SHAPE, AND THE STANDARD ITSELF SAYS SO.
   * Everything above this comment is the v0.9.32 reasoning and it is kept deliberately: it is an
   * honest record of shipping a wrong number for the right-looking reasons. Niv supplied the
   * ISO 8735:1997 preview, and its Table 1 tabulates `l` as nom./min./max. — a BAND, not an ISO 286
   * class. The two agree at 5 of 27 tabulated lengths (32–50 mm) and differ everywhere else, by up
   * to 30 % tight at l=16 and 23 % loose at l=200. See `pinLength.ts` for the full comparison.
   * ⇒ The three vendor datasheets were one error propagated three times, the same way the js14
   * consensus was in §0a-6 — and on the same pin family, one thread apart.
   * ⚠ NIV'S CALL, taken knowingly: these pages cite DIN 7979D and DIN 7979 itself is not in hand,
   * so this serves the ISO rule for a DIN designation. The alternatives were put to him.
   * ⭐ What survives from v0.9.32 intact: the DIAMETER m6 corroboration above (McMaster's printed
   * +18/+7 µm at Ø16) — that half was checked against data we did not write and it was right. It
   * is also why this page's pin is confidently the article ISO 8735 tabulates. */
  /* ⭐⭐⭐ RESTORED TO js15 IN v0.9.37, AND THE ROUND TRIP IS THE LESSON. Read the whole of it
   * before touching this branch again.
   *
   * v0.9.32 shipped js15 on three vendor datasheets. v0.9.36 REPLACED it with ISO 8735's banded
   * table, on the reasoning that the vendors were one error propagated three times — ISO 8735 is
   * the international equivalent of DIN 7979, its Table 1 gives a band, and §0a-6 had already
   * caught exactly that error one thread away on ISO 8734. That reasoning was careful, it was
   * checked against the primary standard, and **it was wrong**, because it rested on the one
   * assumption §0a-6 exists to forbid: that the DIN and the ISO agree on LENGTH.
   *
   * 🔴 THEY DO NOT. Niv supplied DIN 7979 (February 1977) within the hour. Its Table 1 row header
   * reads, verbatim and unmistakably at 4× zoom:  `l    js15`
   * ⇒ **DIN 7979 = js15. ISO 8735 = a band. Two standards, one article, different length rules** —
   * which is §0a-6's thesis proven a second time, in the opposite direction from the one I argued.
   * ⇒ McMaster prints `DIN 7979D-m6` on every one of these 90 products, so js15 is THEIR rule and
   * the vendor datasheets were right about the DIN all along. `iso8735Length()` stays in
   * `pinLength.ts` as the sourced record of the divergence; nothing routes to it today.
   *
   * ⚠⚠ WHAT ACTUALLY WENT WRONG, because the value was never the weak link: the ISO 8735 band was
   * read correctly off the render, and the arithmetic showing js15 differs from it at 22 of 27
   * lengths was right. The error was applying a document the PAGE DOES NOT CITE. A primary source
   * for the wrong standard beats no source at all only when the two standards agree, and whether
   * they agree is a fact to be checked, never a premise.
   * 📌 Rubix's datasheet — which names `ISO 8735 A` and `DIN 7979 D` on one part and claims js15
   * for both — is still wrong, but only about the ISO half. It was right about the DIN. */
  if (std === "din7979") {
    try {
      const nom = round(lengthMm, 2);
      const r = compute(nom, "js15");
      const pm = r.upper_mm - nom;
      return {
        spec: mmSpec("length", "Length", nom, r.lower_mm, r.upper_mm,
          { symbol: "l", source: din7979LengthSource() }),
        note: "Length tolerance is <b>js15</b> (±" + pm.toFixed(2) + " mm) per <b>DIN 7979</b>, " +
          "Table 1 — symmetric, and it widens with length (IT15). ⚠ The length is measured " +
          "<b>including the rounded ends</b>. McMaster prints the nominal only.",
      };
    } catch { return { spec: null, note: "" }; }
  }

  /* ⭐ ISO 8744 — the grooved length, SOURCED 2026-09-16 from the standard Niv supplied. This is
   * the 199-product withhold of `SCREENSHOT_AUDIT_v0.9.30.md` §J, and the panel said for five
   * sessions that no grooved length table was held. It is held now — for THIS standard only.
   * ⛔ The other grooved standards (ISO 8739/8740/8741/8745/8746/8747, DIN 1470–1477) fall through
   * to the `grooved` withhold below, which names them. They are different pin types. */
  if (std === "iso8744") {
    const r = iso8744Length(lengthMm);
    if (r) {
      return {
        spec: mmSpec("length", "Length", round(lengthMm, 2), r.min, r.max,
          { symbol: "l", source: ISO8744_STANDARD }),
        note: "Length tolerance is <b>±" + r.plusMinus + " mm</b> per <b>ISO 8744</b> — symmetric, " +
          "and it steps by length band (±0.25 mm to 10 mm, ±0.5 mm to 50 mm, ±0.75 mm to 120 mm). " +
          "McMaster prints the nominal only.",
      };
    }
    return {
      spec: withheldLength("This pin's length is outside the 8–120 mm range ISO 8744 tabulates, " +
        "so there is no published tolerance to quote for it.", "mm", "Length outside ISO 8744's 8–120 mm range."),
      note: "This pin's <b>length</b> falls outside the range ISO 8744 tabulates, so I'm not " +
        "quoting a tolerance for it. Its <b>diameter</b> tolerances are on the page above.",
    };
  }

  // ISO 8734 — a banded ±, NOT js14. Different standard, different rule (see pinLength.ts).
  if (std === "iso8734") {
    const r = iso8734Length(lengthMm);
    if (r) {
      return {
        spec: mmSpec("length", "Length", round(lengthMm, 2), r.min, r.max,
          { symbol: "l", source: ISO8734_STANDARD }),
        note: "Length tolerance is <b>±" + r.plusMinus + " mm</b> per ISO 8734 — symmetric, and " +
          "it steps by length band (±0.25 to 10 mm, ±0.5 to 50 mm, ±0.75 to 100 mm). " +
          "McMaster prints the nominal only.",
      };
    }
    // Off the tabulated 3–100 mm range. Withhold rather than extrapolate the top band.
    /* C3 — a row, not a floating sentence, so every branch of this family answers in one shape. */
    return {
      spec: withheldLength("This pin's length is outside the 3–100 mm range ISO 8734 tabulates, " +
        "and I'm not extrapolating its top band to reach it.", "mm", "Length outside ISO 8734's 3–100 mm range."),
      note: "This pin cites <b>ISO 8734</b>, but its length is outside the " +
        "3–100 mm range that standard tabulates — so I'm not extrapolating a number for it.",
    };
  }

  /* ⭐ C3 (no silence) — CLOSED 2026-08-08, and it was the last gate standing between this family
   * and its closure record. Every branch below now returns a VISIBLE WITHHELD ROW rather than a
   * bare note or, in the null case, nothing at all.
   *
   * 🔴 THE BUG THIS FIXES: `detectDowelLengthStandard()` returns null whenever the page carries no
   * `Specifications Met` row — which is TWO of the five dowel fixtures (`98381A374`, `98105A077`).
   * Those pages have a Length, so the panel had a length it could not rule on, and said NOTHING:
   * no row, no sentence. ⚠ Silence is indistinguishable from a broken extension, and it hid this
   * gap from US for six sessions — which is exactly why "no silence" is a closure gate and not a
   * nicety. The din7 / asme-inch branches were half-compliant (a visible note, but no row); they
   * are folded in here so the family has ONE shape of answer. */
  /* ⚠ UNIT-AWARE FROM 2026-08-09 (session 16). Both branches below used the default `mm`, so an
   * INCH pin's withheld Length row rendered `25.40` for a 1" pin — a converted nominal on a page
   * whose every other number is a fraction of an inch. Not the §0a-21 defect (the header matched),
   * but the same family of it, and the fix is the one `withheldLength()` was built for. */
  const units = detectUnits();

  /* ⭐⭐ ASME B18.8.2 INCH LENGTH — SHIPS FROM 2026-08-09 (v0.9.6), double-sourced at last.
   *
   * This was the last unsourced dimension in McMaster's dowel-pin leaf and by far the most
   * consequential: McMaster prints NO length tolerance on ANY of that category's 270 rows, and 116
   * of them cite ASME B18.8.2 — so 43% of the leaf rendered a withheld row on the one dimension the
   * extension exists to supply. See `pinLength.ts` for the two independent sources and the scope
   * check (B18.8.2 covers hardened ground machine, hardened ground production AND unhardened ground
   * dowel pins; all three statements give ±0.010 in).
   *
   * ⚠ INCH-NATIVE, deliberately. `detectLengthInch()` parses the fraction directly rather than
   * round-tripping through millimetres — the same reasoning as the ASME B18.3 length bands, and the
   * reason the tolerance is not simply converted to a mm spec. A 2 1/2" pin must stay 2.5.
   * ⚠ Falls through to the withheld row when the page prints a millimetre length while citing
   * B18.8.2 — a shape we have never seen, and one where guessing the unit is the wrong move. */
  if (std === "asme-inch") {
    const lengthIn = detectLengthInch();
    const r = lengthIn == null ? null : asmeB1882Length(lengthIn);
    if (r) {
      return {
        spec: dimSpec("length", "Length", "in", 4, r.nominalIn, r.minIn, r.maxIn,
          ASME_B1882_STANDARD, "l"),
        note: "Length tolerance is <b>±" + r.plusMinusIn.toFixed(3) + '"</b> per ASME B18.8.2 — a ' +
          "flat constant, the same for <b>every</b> diameter and every length, which is why it does " +
          "not widen the way the metric pins' does. McMaster prints the nominal only.",
      };
    }
  }

  /* 🔴 CLASS B (screenshot audit v0.9.24) — a GROOVED pin (ISO 8739–8747) names a standard, and it
   * is not one of the plain-dowel length rules below. McMaster prints its diameter tolerances, so
   * the diameter defers and the panel collapses to "nothing to add"; the LENGTH must say why
   * honestly — naming the grooved standard — not fall through to "this page names no standard."
   * `98400A722` (ISO 8745), `5429N113` (ISO 8740). */
  if (std === "grooved") {
    const named = detectStandard() || "ISO 8739–8747";
    return {
      spec: withheldLength("This is a grooved pin, per " + named + ". McMaster prints its diameter " +
        "tolerance on the page; a grooved pin's length tolerance isn't a table I hold, so there's " +
        "nothing to add for it beyond the page.", units === "inch" ? "in" : "mm",
        "No grooved-pin length table held."),
      note: "This is a <b>grooved</b> pin, per <b>" + named + "</b>. Its diameter tolerance is on " +
        "the page above; I don't hold a length-tolerance table for grooved pins, so I'm not " +
        "quoting one.",
    };
  }

  /* ⛔ `din7979` LEFT THIS LIST 2026-09-06 — it is triple-sourced now and computes above.
   * DIN 7 is the only standard still withheld here for want of a second source. */
  if (std === "din7") {
    return {
      spec: withheldLength("This pin's length tolerance follows DIN 7, and I have that " +
        "table from only one source. Shipping a single-sourced number is the one thing this " +
        "extension won't do.", units === "inch" ? "in" : "mm", "DIN 7 length table is single-sourced."),
      note: "This pin's <b>length</b> tolerance follows DIN 7" +
        ", which I haven't confirmed against a second source yet — so I'm not showing a number for it.",
    };
  }

  /* 🔴 `asme-inch` LEFT THE SINGLE-SOURCE LIST TOO — corrected 2026-09-11 (session 28).
   * It was sharing DIN 7's message, which told the user *"I have that table from only one source."*
   * That has been false since session 16: B18.8.2's ±0.010″ is double-sourced AND verified against
   * the standard, and it SERVES in the `asme-inch` branch above. Reaching here means the serve
   * declined — the page printed no length, or printed one in millimetres while citing an inch
   * standard — so the honest reason is the UNIT, not the sourcing. ⇒ A withhold message is a
   * claim; when the reason it names stops being the real reason, it becomes a false one. */
  if (std === "asme-inch") {
    return {
      spec: withheldLength("This pin cites ASME B18.8.2, whose length tolerance is ±0.010\" — but " +
        "this page doesn't print a length in inches for me to apply it to, so I'm not going to " +
        "guess the unit.", units === "inch" ? "in" : "mm", "No inch length on the page to apply ±0.010\" to."),
      note: "This pin cites <b>ASME B18.8.2</b> (length ±0.010\"), but the page prints no length " +
        "in inches — so I'm not quoting a band for it.",
    };
  }

  /* ── No standard named at all ──────────────────────────────────────────────────────────────
   *
   * ⭐⭐ REWRITTEN 2026-08-09 (session 16), after Niv asked what a blank `Specs. Met` actually
   * means. The category sweep answered it: in the `dowel-pins-1~~` leaf, 19 of 270 rows cite no
   * standard, and 18 of those 19 are INCH pins at a diameter absent from the series McMaster cites
   * ASME B18.8.2 for — 1/64, 1/32, 3/64, 7/64, 7/32, and 9/16 (×7) and 11/16 (×6), while the
   * spec'd sizes run 1/16 · 5/64 · 3/32 · 1/8 · 5/32 · 3/16 · 1/4 · 5/16 · 3/8 · 7/16 · 1/2 · 5/8 ·
   * 3/4 · 7/8 · 1 · 1-1/4. ⇒ A blank is not "McMaster forgot"; it tracks the size being off the
   * standard's series. That makes the withhold a FINAL answer, not a pending sourcing job.
   *
   * 🔴 AND IT EXPOSED A LIVE DEFECT: the old copy named DIN 6325, ISO 8734 and ISO 2338 — three
   * METRIC standards — on inch pages, where not one of them could apply, and framed the withhold
   * as caution ("I'm not choosing one for you"), which implies the number exists and we are
   * holding it back. On a 9/16" pin both halves were false.
   *
   * ⚠ HONEST LIMIT, and it is why neither branch claims the size is off the standard's series: a
   * blank is McMaster declining to make a claim, NOT an affirmative "no standard exists". The
   * correlation above is strong evidence from the vendor's own data; the series itself is not
   * sourced from ASME B18.8.2, so the panel does not assert it. (Nor do we infer the reverse from
   * these rows printing the same 0.0001"–0.0003" band as the spec'd ones — that is §0a-13's trap
   * running backwards.) */
  /* 🔴 …AND THE PARAGRAPH ABOVE IS ONLY TRUE WHEN NO OTHER COLUMN NAMES ONE. Niv, 2026-08-11, on
   * `98105A055`: this leaf's stainless rows carry `MIL-P-21143/2-xx` in a **`Mil. Spec.` column we
   * never read**, so "this page names no standard" was a false statement about the page, printed
   * with confidence, on rows where a standard is named in plain sight.
   * ⇒ Different KIND of nothing, therefore a different sentence — the distinction the `no spec`
   * badge exists to preserve. **"We have not sourced it" is a debt; "no standard exists" is an
   * answer.** Calling a debt an answer is the one thing this project has been most careful never
   * to do, and it did it here for two weeks. */
  const mil = detectMilSpec();
  if (mil) {
    /* ✅ SOURCED 2026-08-11, so this branch now SHIPS a number instead of explaining a debt.
     * `milP21143Length()` covers the `/2` undersize series; anything else in that column is still
     * an honest withhold, which is the shape this branch was born in.
     * ✅ MS16555 joined it 2026-09-16 — the press-fit sibling, 89 CRES rows on the big leaf, its
     * ±.010 read off the row header of the sheet's own dash tables. Both sheets carry the SAME
     * flat ±0.010", but they are asked separately and credited separately: a number is only ever
     * as good as the document it is quoted from, and borrowing one across sheets is the move this
     * project refuses everywhere else (the inch ±0.01" is still not lent to the ISO grooved
     * series). ⇒ Adding a third series here means adding a third `…Length()`, not widening a regex. */
    const lengthIn = detectLengthInch();
    const milBand = lengthIn != null
      ? (milP21143Length(mil, lengthIn) ?? ms16555Length(mil, lengthIn))
      : null;
    if (milBand) {
      const tolIn = milBand.standard === MS16555_STANDARD
        ? MS16555_LENGTH_TOL_IN : MIL21143_2_LENGTH_TOL_IN;
      return {
        spec: {
          key: "length", callout: "", label: "Length", symbol: "l", unit: "in",
          dp: inchDp(lengthIn!, milBand.min, milBand.max),
          nominal: lengthIn!, max: milBand.max, min: milBand.min,
          upperUm: Math.round(tolIn * 25400),
          lowerUm: -Math.round(tolIn * 25400),
          source: milBand.standard,
        },
        note: "",
      };
    }
    return {
      spec: withheldLength("This page names " + mil + ", a military specification this extension " +
        "has not sourced. There is a governing standard here — we just don't hold its numbers " +
        "yet, so quoting a length tolerance would be a guess.", units === "inch" ? "in" : "mm",
        mil + " isn’t sourced yet."),
      note: "This page names <b>" + mil + "</b>, a military specification we have <b>not " +
        "sourced</b>. So there is a standard behind this pin's length — we simply don't hold its " +
        "numbers, and won't quote what we haven't verified.",
    };
  }
  if (units === "inch") {
    return {
      spec: withheldLength("This page names no standard for this pin, so there is no published " +
        "length tolerance to quote for it. The metric pin standards don't apply to an inch pin, " +
        "and McMaster prints the nominal length only.", "in", "No standard named — no published length tolerance."),
      note: "This page names <b>no standard</b> for this pin — so there is no published length " +
        "tolerance to quote. That is the answer, not a gap I'm holding back: without a standard " +
        "behind it, the length is whatever the manufacturer holds, and McMaster prints only the " +
        "nominal. Its <b>diameter</b> tolerance is on the page above.",
    };
  }
  /* Metric, no standard. ⚠ Genuinely NOT guess-able: the three rules we hold disagree in SHAPE —
   * DIN 6325 is an ISO 286 class (js14), ISO 8734 and ISO 2338 are banded ±. */
  return {
    spec: withheldLength("This page doesn't name a standard for the pin's length, and the rule " +
      "depends on which one: DIN 6325 gives js14, while ISO 8734 and ISO 2338 give a banded ±. " +
      "Picking one would be a guess.", "mm", "Length standard not named — DIN 6325 and ISO differ."),
    note: "This page names <b>no standard</b> for the pin's length. DIN 6325 (js14), ISO 8734 and " +
      "ISO 2338 (banded ±) all set it differently, so I'm not choosing one for you. The " +
      "<b>diameter</b> above is unaffected — it comes from the fit class, not from the standard.",
  };
}

/* ⭐⭐⭐ THE DIAMETER ROW BUILT FROM McMASTER'S OWN PRINTED BAND — Niv, 2026-08-10:
 *
 *   "for metric we print a diagram with diameter and length tolerances while for inch we display
 *    only the length, should be the same, each one with its own unit system."
 *
 * He is right, and it was an asymmetry in SHAPE, not in data. When the page prints its own
 * tolerance the panel deferred to it **as a sentence** and then rendered a length-only table, so an
 * inch pin lost the drawing's diameter callout and its limits — while a metric pin, whose class is
 * cited and therefore computed, got the full two-row table. Same part, two different layouts,
 * for a reason that is invisible to the person reading it.
 * ⇒ McMaster's printed deviations become a first-class `DimensionSpec` like any other, so both
 * units render one shape. **The number is unchanged; only its place on screen is.**
 * 📌 `source: "McMaster"` is deliberate and is Niv's split rule (see `undersizedCategory` tests):
 * on these pages the diameter is the VENDOR's claim and the length is the STANDARD's. Attributing
 * this row to the cited standard would be the exact misattribution those tests forbid. */
export function printedDiameterSpec(nominalMm: number, printed: string): DimensionSpec | null {
  const p = parsePrintedDeviationsUm(printed);
  if (!p) return null;
  const minMm = nominalMm + p.lo / 1000;
  const maxMm = nominalMm + p.hi / 1000;
  const inch = displayUnit() === "in";
  const nomIn = nominalMm / MM_PER_IN, maxIn = maxMm / MM_PER_IN, minIn = minMm / MM_PER_IN;
  return {
    key: "diameter", callout: "", label: "Diameter",
    unit: inch ? "in" : "mm", dp: inch ? inchDp(nomIn, maxIn, minIn) : 3,
    nominal: inch ? nomIn : nominalMm,
    max: inch ? maxIn : maxMm,
    min: inch ? minIn : minMm,
    upperUm: p.hi, lowerUm: p.lo,
    source: "McMaster",
  };
}

/* ⭐⭐ THE ONE LINE OF ATTRIBUTION THAT SURVIVED THE TRIM — Niv, 2026-08-10, choosing it over both
 * a SOURCE column and nothing at all. He marked a screenshot down to the drawing and the table and
 * said delete the rest; this is the single exception, and it exists because of the split rule:
 * **the diameter and the length on these pages come from DIFFERENT authorities** (the vendor and the
 * standard), and a panel that shows two numbers without saying that is making one silent claim.
 * ⚠ Built from each row's own `source`, so it cannot disagree with the row above it — the failure
 * mode of the paragraph it replaced, which sat near a number without being tied to it.
 * ⛔ Withheld rows are skipped: naming a source for a number we are refusing to give is a lie. */
function sourceLine(dims: DimensionSpec[]): string {
  const parts = dims
    .filter((d) => !d.withheld && d.source)
    .map((d) => esc(d.label) + ": <b>" + esc(d.source) + "</b>");
  if (!parts.length) return "";
  return '<div class="sub mtol-sources" style="margin-top:8px">' + parts.join(" · ") + "</div>";
}

/* ⭐ WHICH KIND OF NOTHING IS THIS PAGE? (Niv, 2026-09-05.) The old single headline — "McMaster
 * prints the tolerance it has, and cites no standard for the rest" — implied *we looked and came up
 * empty* on every §4b page. That is right for an echo page (a standard cited, the numbers printed);
 * it is imprecise for a page that cites nothing, and false in spirit for a plastic or wooden pin,
 * where the question does not apply at all: no fit standard governs a moulded polymer. Three kinds
 * of nothing, three sentences — the same distinction the `no spec` badge exists to preserve
 * (§0a-9: the badge says WHAT, the sentence says WHY).
 * ⚠ ORDER MATTERS: the material test must come first — a wooden pin's page also cites no standard,
 * and "cites no governing standard" would be true but not the reason. Returning undefined keeps
 * the original echo sentence, so every other family's wording is untouched. */
function nothingToAddHeadline(dims: DimensionSpec[] = []): string | undefined {
  const nonMetal = detectNonMetallicMaterial();
  if (nonMetal) {
    // "a pin made of X" sidesteps a/an agreement with whatever material the page prints.
    return "Fit-class standards like ISO 286 govern precision <b>metal</b> pins — they don’t " +
      "apply to a pin made of <b>" + esc(nonMetal) + "</b>. What McMaster prints here is a " +
      "manufacturing tolerance, not a fit class, so there is no governed tolerance to add.";
  }
  const named = detectStandard() || detectMilSpec();
  if (!named) {
    return "This page cites no governing standard — McMaster’s printed dimensions are the only spec for this pin.";
  }
  /* 🔴 THE FOURTH KIND OF NOTHING, AND THE DEFAULT SENTENCE WAS LYING ABOUT IT — Niv, 2026-09-05,
   * on `5429N112`: *"no spec even though the page refer to ISO 8744."* (`SCREENSHOT_AUDIT_v0.9.30.md`
   * §E.) The old default read *"McMaster prints the tolerance it has, and cites no standard for the
   * rest"* — written when every echo page cited nothing, and **false on every echo page that names
   * one**: the grooved leaves, the ASME-inch dowels, the MIL rows of the undersized leaf. On
   * `5429N112` the why-line below it named ISO 8744 correctly while the headline above denied it.
   * ⇒ Same shape as the `Mil. Spec.` bug (`detect.ts` §165): a false statement about the page,
   * printed with confidence, where the standard is in plain sight. The true half of the old
   * sentence is kept verbatim; only the clause that denied the citation is replaced by naming it.
   * ⚠ This changes the wording on closed leaves deliberately — the clause was false there too. */
  /* 🔴🔴 THE FIFTH KIND OF NOTHING, AND THE HEADLINE CONTRADICTED THE PANEL'S OWN NEXT SENTENCE.
   * Found 2026-09-16 on Niv's live shot of `98380A470`, which read, in this order:
   *   "…McMaster prints the tolerance it has — so every number this panel could show is already
   *    on the page."
   *   "This page names MS16555-625, a military specification this extension has not sourced …
   *    quoting a length tolerance would be a guess."
   * The first sentence says there is no gap. The second says there is one and names it. They
   * cannot both be true, and `nothingToAddBlock()` prints them one under the other.
   *
   * ⭐ THE CAUSE IS A CONFLATION `addsNothingBeyondThePage()` MAKES DELIBERATELY: it returns true
   * for `source === "McMaster"` (an ECHO — we genuinely have nothing to add) and for
   * `withheld != null` (a DEBT — we have something to add and are refusing to guess it) alike.
   * That is right for deciding whether to draw a TABLE; it is wrong for choosing a SENTENCE. The
   * distinction is the oldest one in this project — **"we have not sourced it" is a debt; "no
   * standard exists" is an answer** (`detect.ts` §165) — and the headline flattened it.
   * ⇒ So the headline now asks which it is. The echo wording is unchanged, because on an echo page
   * it was always true; a page carrying a withheld row gets a sentence that admits the gap and
   * hands off to the why-line below, which already names it.
   * ⚠ This is the §E defect of `SCREENSHOT_AUDIT_v0.9.30.md` one layer down: that fix stopped the
   * headline DENYING a cited standard, and this one stops it denying a withhold. `5429N112` (ISO
   * 8744, grooved length still unheld) shows the same contradiction and is fixed by the same
   * change — it was never about MS16555. */
  const owed = dims.some((d) => d.withheld != null);
  if (owed) {
    return "This page cites <b>" + esc(named) + "</b>. McMaster prints the tolerances it has, and " +
      "the one number that is missing is one we won't guess at — why, below.";
  }
  return "This page cites <b>" + esc(named) + "</b>, and McMaster prints the tolerance it has — so " +
    "every number this panel could show is already on the page.";
}

/* 🔴 AUDIT §G — WHICH PIN IS THIS A PICTURE OF? Niv, 2026-09-05, on `97355A571` / `98432A286`:
 * *"sketch do not fit the product."* A pull-out dowel is a dowel in every dimension the panel
 * quotes, so it took the plain `dowel-pin` drawing — a smooth cylinder, on a pin whose defining
 * feature is a tapped extraction hole the panel itself describes further down the page.
 *
 * ⭐ CHOSEN AT ONE PLACE, and that is the point: all four dowel sketch call sites now ask this
 * function, so the drawing cannot diverge from the part on one path while being right on another.
 * That is the §0a-13 discipline the sketch module already applies to LETTERS (`calloutLetters()`
 * exists so the drawing and the table cannot drift); the ARCHETYPE needed the same treatment.
 * ⛔ `detectIsPullOutDowel()` is the same predicate that gates the thread block, so the picture and
 * the thread section can never disagree about whether this pin has a tapped hole. */
function dowelArchetype(): Archetype {
  return detectIsPullOutDowel() ? "pull-out-pin" : "dowel-pin";
}

/* Diameter + length in one table, for pages where McMaster prints the diameter tolerance itself.
 * Mirrors `iso286Result`'s shape exactly — same sketch, same callout lettering, same renderer —
 * so the two paths cannot drift apart on screen again. */
function printedDimsSection(nominalMm: number, printed: string): string {
  const dia = printedDiameterSpec(nominalMm, printed);
  const len = dowelLength();
  if (!dia) return lengthOnlySection(len);
  const keys = len.spec ? ["diameter", "length"] : ["diameter"];
  const L = calloutLetters(dowelArchetype(), keys);
  const dims: DimensionSpec[] = [{ ...dia, callout: L["diameter"]! }];
  if (len.spec) dims.push({ ...len.spec, callout: L["length"]! });
  // ⭐ The drawing and the attribution line go with the numbers. A sketch whose callouts point at a
  // table that isn't there reads as a broken panel, and crediting a source for a number we have
  // chosen not to show is the same lie `sourceLine()` already refuses for withheld rows.
  if (addsNothingBeyondThePage(dims)) return renderDimensions(dims, nothingToAddHeadline(dims));
  return renderSketch(dowelArchetype(), keys) + renderDimensions(dims) + sourceLine(dims);
}

/* Length rendered on its own, for pages where the DIAMETER is withheld but the length is still
 * derivable. The two dimensions are governed by different things — the diameter needs a fit class,
 * the length only needs the standard — so gating them together suppresses a number we can stand
 * behind. Found by live testing on 2026-07-31 (see MEMORY §0a). */
/* `drawSketch` false suppresses the plain-cylinder schematic while keeping the length LIMITS table.
 * Used by the Class-C headed-pin withhold: drawing the plain `dowel-pin` archetype under a
 * rounded-head pin is the exact "wrong diagram" Niv flagged, so the length is shown as numbers only
 * until the grooved/headed archetype lands. Empty callout is a supported renderDimensions() pattern
 * (the pull-out thread block uses it), so the limits row renders correctly with no sketch to letter. */
function lengthOnlySection(
  len: { spec: DimensionSpec | null; note: string }, drawSketch = true,
): string {
  if (!len.spec) {
    return len.note ? '<div class="sub" style="margin-top:10px">' + len.note + "</div>" : "";
  }
  const keys = ["length"];
  const L = calloutLetters(dowelArchetype(), keys);
  return '<div class="mtol-section-title" style="margin-top:12px">Length tolerance — not on the page</div>' +
    (drawSketch ? renderSketch(dowelArchetype(), keys) : "") +
    renderDimensions([{ ...len.spec, callout: drawSketch ? L["length"]! : "" }], undefined, len.note);
}

/* ── Socket head cap screws (PLAN S3/S4) ──────────────────────────────────────────────────────
 * The reframe's payload: these are the dimensions McMaster prints as bare nominals and that set
 * the buyer's counterbore diameter and depth. Rendered ABOVE the pitch-Ø block, which is demoted
 * to a collapsed "advanced" section (PLAN D1) — the thread class already specifies the thread.
 *
 * ⚠ Two caveats are surfaced deliberately rather than smoothed over, both from MEMORY §0a-7:
 *   - head Ø max is quoted for a KNURLED head, the larger permitted max, because a counterbore
 *     has to clear the worst case;
 *   - single-sourced inch rows (#12, 9/16) are WITHHELD, not shown.
 */
/* 📌 There is deliberately no SC_KEYS constant any more. The key list is derived from the dims
 * actually built, because the set is no longer fixed — length is present on inch screws and absent
 * on metric ones. A hardcoded list would letter the sketch for dimensions the table doesn't have,
 * which is the exact drift the sketch module owns calloutLetters() to prevent. */

/* Length tolerance for an inch socket head cap screw (ASME B18.3).
 *
 * ⚠ Unilateral NEGATIVE — `0 to −x`. The screw may be short, never long. `dimSpec` takes
 * (nominal, min, max), so max is passed as the NOMINAL itself, which is what makes the rendered
 * deviation read `0 / −762 µm` rather than a symmetric pair. Do not "tidy" that into a ±.
 *
 * Inch only. The metric case is handled by the caller, which withholds it: ISO 4762 defers its
 * length tolerance to ISO 4759-1 grade A, and our only source for that table is Unbrako —
 * single-sourced, so it is NAMED and WITHHELD, the same discipline as ISO 2338 length. */
/* METRIC socket head cap screw length — GATED ON THE STANDARD THE PART IS SOLD TO.
 *
 * ⭐ This is the feature the gate exists for, and the gate is not a formality: the two standards
 * disagree by up to ~3x and disagree in SHAPE (SOURCING_ISO4759.md §4).
 *   ISO 4762 / DIN 912 → ISO 4759-1 grade A → `js15`, a pure ISO 286 class on LENGTH ALONE, so
 *     the shipped iso286 engine computes it — no table, nothing new to drift.
 *   ASME B18.3.1M      → a 2-D diameter x length table, looser almost everywhere.
 * M12 x 100: ISO ±0.70 vs ASME ±1.0. Picking the wrong one is a wrong number, not a rounding.
 *
 * ⚠ When the page names NEITHER we withhold and say so, naming both candidates. That is Guiding
 * Principle 1 applied to the CHOICE OF STANDARD rather than to the digits — the same call as
 * ISO 2338 length. A metric socket head cap screw is not enough information on its own.
 *
 * @param size the tabulated thread designation, e.g. "M5" / "M2.5" — parsed for the ASME diameter
 *        band. Exact by construction (it is the table key), so no unit inference is involved.
 */
function metricScrewLength(size: string): { spec: DimensionSpec | null; note: string } {
  const lengthMm = detectLengthMm();
  if (lengthMm == null) return { spec: null, note: "" };
  const std = detectMetricScrewLengthStandard();

  /* ⚠ A SERVED or WITHHELD row says nothing in prose (Niv, session 39: "the tolerance is on the table,
   * why do we need to explain it also below in words?"). The renderer prints a withheld row's reason
   * once; only the no-row case below still needs a sentence. */

  if (std === "iso4759") {
    /* js15 straight off the ISO 286 engine — the same move DIN 6325 = js14 uses for dowel pins.
     * A second copy of the js15 numbers as a lookup table is exactly the drift we avoid. */
    try {
      const r = compute(round(lengthMm, 2), "js15");
      return {
        spec: mmSpec("length", "Length", round(lengthMm, 2), r.lower_mm, r.upper_mm,
          { symbol: "l", source: ISO_4759_1_LENGTH_STANDARD }),
        note: "",
      };
    } catch { return { spec: null, note: "" }; }
  }

  if (std === "asme-b18-3-1m") {
    const dia = Number(size.replace(/^M/i, ""));
    const r = asmeB1831mLength(dia, lengthMm);
    if (!r) {
      // The one untabulated cell: over M20 and 16 mm or shorter. Withhold, don't guess.
      return { spec: null, note: " At this diameter <b>ASME B18.3.1M</b> doesn't tabulate a length " +
        "tolerance for screws 16 mm or shorter — so I'm not inferring one." };
    }
    return {
      spec: mmSpec("length", "Length", round(lengthMm, 2), r.min, r.max,
        { symbol: "l", source: ASME_B18_3_1M_LENGTH_STANDARD }),
      note: "",
    };
  }

  /* Neither standard named ⇒ WITHHELD ROW naming both. Not silence (N2), and not a guess. */
  return {
    spec: {
      key: "length", callout: "", label: "Length", symbol: "l", unit: "mm", dp: 2,
      nominal: round(lengthMm, 2), max: lengthMm, min: lengthMm, upperUm: 0, lowerUm: 0,
      source: "standard not stated",
      withheld: "This page doesn't say whether the screw is sold to ISO 4762/DIN 912 or to "
        + "ASME B18.3.1M, and the two set different length tolerances.",
      withheldShort: "Standard not named — ISO 4762 and ASME B18.3.1M lengths differ.",
    },
    note: "",
  };
}

function screwLengthDim(nominalInch: number): { spec: DimensionSpec | null; note: string } {
  /* ⚠ Deliberately NOT gated on detectUnits(). That helper defaults to "metric" when nothing on
   * the page carries a unit marker, and an inch page whose Thread Size reads "#10-32" carries
   * none — it would have withheld the inch number on exactly the size we most want to show.
   * The caller has already matched the inch table, which is direct evidence of the unit system
   * rather than an inference from page text. */
  const lengthIn = detectLengthInch();
  if (lengthIn == null) return { spec: null, note: "" };

  const r = asmeB183Length(nominalInch, lengthIn);
  if (!r) {
    // The one untabulated cell: over 1 1/2" diameter and 1" or shorter. Withhold, don't guess.
    return { spec: null, note: "At this diameter <b>ASME B18.3</b> doesn't tabulate a length " +
      "tolerance for screws 1\" or shorter — so I'm not inferring one." };
  }
  return {
    spec: dimSpec("length", "Length", "in", 4, r.nominal, r.min, r.max,
      ASME_B18_3_LENGTH_STANDARD, "L"),
    note: "",
  };
}

/** A toleranced hex-socket row from `hexSocket.ts`, or null when the socket isn't encoded. */
function socketRow(s: SocketLimits | null, symbol: string): DimensionSpec | null {
  return s ? dimSpec("socket-size", "Hex socket", s.unit, s.unit === "in" ? 4 : 3, s.nominal, s.min, s.max, s.standard, symbol) : null;
}

function dimSpec(
  key: string, label: string, unit: "mm" | "in", dp: number,
  nominal: number, min: number, max: number, source: string, symbol?: string,
): DimensionSpec {
  return {
    key, callout: "", label, ...(symbol ? { symbol } : {}), unit, dp,
    nominal, max, min,
    // Deviations stay in µm regardless of display unit, per the DimensionSpec contract.
    upperUm: Math.round((max - nominal) * (unit === "in" ? 25400 : 1000)),
    lowerUm: Math.round((min - nominal) * (unit === "in" ? 25400 : 1000)),
    source,
  };
}

/* ⭐⭐ THE BODY-DIAMETER GATE (2026-08-07, §0a-22) — a fully threaded screw has no body, and we
 * were quoting one on THREE live-verified SKUs across TWO families.
 *
 * Sourced from ASME B18.2.1 itself (§4.6 for screws, §3.4 for bolts, differently worded, same
 * structure — see `detectFullyThreaded`): on a full-length-threaded fastener the E/D/ds band is
 * the wrong rule. The real limits are minimum pitch diameter → nominal, which for 1/4"-20 means
 * 0.2127 where we were printing 0.2450.
 *
 * ⚠ APPLIED TO EVERY FAMILY THAT RENDERS A BODY DIAMETER, not just the hex one that exposed it.
 * That is the §0a-13 lesson, which has now recurred seven times: a guard scoped to its motivating
 * case proves only that case. `91251A242` — the live capture that CLOSED Gate G-S3/4 — is itself
 * `Fully Threaded`, so the socket-head family had the same defect and nobody had looked.
 *
 * ⛔ WITHHELD RATHER THAN CORRECTED, deliberately — and session 13 SOURCED WHY, from each
 * standard itself (§0a-23). ⭐⭐ THE FOUR FAMILIES DO NOT AGREE, and that is the finding:
 * ASME B18.2.1 REDEFINES the dimension (min pitch Ø → nominal), while the other three DELETE it.
 * There is no number being hidden on those three; the standards state no limits at all. The min
 * pitch diameter is already on screen in the pitch-Ø block for anyone who needs it.
 *
 * `null` (page doesn't say) is treated as NOT fully threaded: every screw page seen so far prints
 * the field, and withholding on silence would blank the dimension for the whole partially-threaded
 * majority on the strength of a missing row. */

/* Per-standard explanation, each sourced from THAT standard rather than borrowed from B18.2.1.
 * ⚠ The old single text quoted B18.2.1's min-pitch-Ø rule on ISO 4762 and ISO 4014 pages too,
 * which told the reader a foreign standard's rule as though it were their part's. */
const NO_BODY_REASON: Record<string, string> = {
  /* ASME B18.2.1-2010 §4.6 (screws) and §3.4 (bolts) — the §0a-22 sourcing. */
  "ASME B18.2.1":
    "ASME B18.2.1 gives a different rule for full-length-threaded screws: the unthreaded length " +
    "under the head runs from the thread's MINIMUM PITCH DIAMETER up to the nominal diameter, a " +
    "much wider band than the body limits (at 1/4\"-20, 0.2127 rather than 0.2450). I'm not " +
    "showing the body figure, because it would understate how much the part may vary.",
  /* ASME B18.3-2012 Table 1 note (14), and the Table 2 / Table 3 split. */
  "ASME B18.3":
    "ASME B18.3 defines \"body\" as the unthreaded cylindrical portion of the shank FOR THOSE " +
    "SCREWS NOT THREADED TO THE HEAD (Table 1, note 14), and tabulates the body diameter D only " +
    "in Table 3, which covers screws WITH an unthreaded length of body diameter. Screws threaded " +
    "to the head are covered by Table 2 instead, which has no body diameter at all. So B18.3 " +
    "states no body-diameter limits for this screw.",
  /* ISO 4762:2004, Figure 1, note d. */
  "ISO 4762":
    "ISO 4762 scopes this dimension out: Figure 1, note d says d_s applies only if a minimum " +
    "shank length l_s is specified. A screw threaded to the head has no shank length, so " +
    "ISO 4762 states no d_s limits for it.",
  /* ISO 4014 is by definition the PARTIALLY threaded product; ISO 4017 is the fully threaded one
   * and tabulates no d_s (its figure note gives the shank as roughly the pitch diameter). */
  "ISO 4014":
    "ISO 4014 covers PARTIALLY threaded hex bolts, and is where d_s is tabulated. A metric hex " +
    "screw threaded up to the head is ISO 4017, which tabulates no d_s at all — its shank sits " +
    "at roughly the thread's pitch diameter. So there is no ISO body-diameter band to show here.",
};

export function gateBodyDia(d: DimensionSpec, standard: string): DimensionSpec {
  if (detectFullyThreaded() !== true) return d;
  const why = NO_BODY_REASON[standard];
  return {
    ...d,
    source: "not sourced",
    withheldShort: "Fully threaded — no body Ø limits.",
    withheld: "This screw is FULLY THREADED, so it has no plain body for " + standard +
      "'s body-diameter limits to apply to. " +
      /* No entry means a family was added without sourcing its rule — say so rather than
       * borrowing another standard's sentence, which is the bug this map exists to fix. */
      (why || "I have not sourced what " + standard + " requires in that case, so I'm not " +
        "showing the body figure."),
  };
}

/* Resolve the inch row, preferring McMaster's unambiguous decimal field over its size string.
 *
 * ⚠ The ORDER is load-bearing and must not be flipped. "10-24" and "2-56" both strip to a bare
 * integer, and for 1/2/3 that integer is a valid WHOLE-INCH key — so the string path can resolve
 * confidently to the wrong row. The decimal equivalent cannot. See socketcap.lookupInchByNominal. */
function resolveInchRow(sizeRaw: string) {
  const dec = detectScrewNominalInch();
  if (dec != null) {
    const byNominal = lookupSocketCapInchByNominal(dec);
    if (byNominal) return byNominal;
  }
  return lookupSocketCapInch(sizeRaw);
}

function socketCapSection(): string {
  if (detectHeadStyle() !== "socket-head-cap") return "";
  const sizeRaw = specValue("Thread Size") || "";
  // A missing Thread Size is no longer fatal: the decimal equivalent can carry the size alone.
  if (!sizeRaw && detectScrewNominalInch() == null) return "";

  let dims: DimensionSpec[] = [];
  let source = "";
  let note = "";
  /* Set by whichever branch matched. The metric side has no shippable length rule, so it stays a
   * note; the inch side gets a real dimension. */
  let len: { spec: DimensionSpec | null; note: string } = { spec: null, note: "" };

  const met = lookupSocketCap(sizeRaw);
  if (met) {
    source = SC_STANDARD;
    dims = [
      dimSpec("head-dia", "Head diameter", "mm", 2, met.dkMax, met.dkMin, met.dkMaxKnurled, source, "dk"),
      dimSpec("head-height", "Head height", "mm", 2, met.kMax, met.kMin, met.kMax, source, "k"),
      dimSpec("socket-size", "Hex socket", "mm", 3, met.sNominal, met.sMin, met.sMax, source, "s"),
      gateBodyDia(dimSpec("body-dia", "Body diameter", "mm", 2, met.dsMax, met.dsMin, met.dsMax, source, "ds"), "ISO 4762"),
    ];
    note = "Head Ø max is the <b>knurled-head</b> limit (" + met.dkMaxKnurled +
      " mm) — size a counterbore to that, not to the plain-head " + met.dkMax + " mm.";
    /* ⚠ The socket's whole band sits ABOVE its own nominal (s min > s nominal), so the nominal
     * reads as falling outside its own limits. That is correct, not a bug: `s` is the width across
     * flats and it is cut oversize so a nominal key always enters. Judged on the live page
     * 2026-08-05 (91290A254, s 4.000 → 4.020–4.095): the "+95 / +20" tol column already makes the
     * sign explicit, so the NUMBERS stay as they are — what a buyer cannot infer from the table is
     * the WHY, so only that is added. Guarded rather than always-on, because the inch side's `J`
     * is a bare nominal with no band and this sentence would be false there. */
    if (met.sMin > met.sNominal) {
      note += " The hex socket's limits sit <b>above</b> its " + met.sNominal.toFixed(3) +
        " mm nominal on purpose — the socket is made oversize so a nominal key always enters.";
    }
    if (met.sMaxRevisionSensitive) {
      note += " ⚠ At this size the 1997 and 2004 revisions of ISO 4762 disagree on the socket max, " +
        "and McMaster doesn't say which it meets — the 2004 value is shown.";
    }
    len = metricScrewLength(met.size);
  } else {
    const inch = resolveInchRow(sizeRaw);
    if (!inch) return "";
    if (!inch.doubleSourced) {
      /* ⭐ The HEAD table is single-sourced at this size, but the LENGTH table is not — it is
       * double-sourced and keyed only on nominal diameter and length, both of which we know.
       * So the length still renders. This is the session-5 lesson applied before it can bite
       * again: withholding one dimension must never swallow another that is governed by a
       * different table (MEMORY §0a — "the diameter gate swallowed the length"). */
      const only = screwLengthDim(inch.nominal);
      const withheld = '<div class="mtol-section-title">' + NO_SPEC + "Head dimensions</div>" +
        brief("Size " + inch.size + " is in only one of my sources — not shown.",
          "This is an <b>ASME B18.3</b> socket head cap screw in size <b>" + inch.size +
          "</b>, but that row appears in only one of my two sources — so I'm not showing numbers for " +
          "it. Every other size in the standard is double-sourced.");
      if (!only.spec) {
        return withheld + (only.note ? '<div class="sub" style="margin-top:8px">' + only.note + "</div>" : "");
      }
      const oneKey = ["length"];
      const OL = calloutLabels("socket-head-cap", oneKey, { length: only.spec.symbol ?? "" });
      const oneSpec = { ...only.spec, callout: OL["length"]! };
      if (OL["length"] === only.spec.symbol) delete (oneSpec as { symbol?: string }).symbol;
      return withheld +
        '<div class="mtol-section-title" style="margin-top:12px">Length tolerance — not on the page</div>' +
        renderSketch("socket-head-cap", oneKey, OL) +
        renderDimensions([oneSpec], undefined, only.note);
    }
    source = SC_INCH_STANDARD;
    dims = [
      dimSpec("head-dia", "Head diameter", "in", 4, inch.aMax, inch.aMin, inch.aMax, source, "A"),
      dimSpec("head-height", "Head height", "in", 4, inch.hMax, inch.hMin, inch.hMax, source, "H"),
      /* J — the head table gives the KEY SIZE; B18.3's socket table tolerances the socket width for
       * that key (hexSocket.ts, session 40). Until then this row was a bare nominal ("nominal
       * only"), which was wrong: the limits exist, they are just in a different table. */
      socketRow(b183Socket(inch.j), "J") ?? {
        ...dimSpec("socket-size", "Hex socket", "in", 4, inch.j, inch.j, inch.j, source, "J"),
        nominalOnly: "ASME B18.3's socket-width limits for this key size aren't in my sources.",
      },
      gateBodyDia(dimSpec("body-dia", "Body diameter", "in", 4, inch.dMax, inch.dMin, inch.dMax, source, "D"), "ASME B18.3"),
    ];
    note = "Minimum key engagement <b>T = " + inch.tMin + '"</b>. The hex socket is made oversize ' +
      "so a nominal key always enters.";
    len = screwLengthDim(inch.nominal);
  }

  /* Length joins the same table and the same sketch rather than getting a section of its own:
   * it is one more dimension of the same screw, and the callout letters have to be assigned over
   * the WHOLE set at once or the drawing and the table would letter them differently. */
  if (len.spec) dims = [...dims, len.spec];
  if (len.note) note += " " + len.note;

  const keys = dims.map((d) => d.key);
  /* Callouts are the STANDARD's symbols (dk/k/s/ds, or A/H/J/D on the inch side) rather than
   * positional letters — one letter system instead of two. The symbol is dropped from the label
   * because it IS the callout now; showing it twice was the confusion this replaced. */
  const symbols: Record<string, string> = {};
  for (const d of dims) if (d.symbol) symbols[d.key] = d.symbol;
  const L = calloutLabels("socket-head-cap", keys, symbols);
  const useSymbols = keys.every((k) => L[k] === symbols[k]);
  const withCallouts = dims.map((d) => {
    const spec = { ...d, callout: L[d.key]! };
    if (useSymbols) delete (spec as { symbol?: string }).symbol;
    return spec;
  });
  const title = len.spec ? "Tolerances — not on the page" : "Head tolerances — not on the page";
  return '<div class="mtol-section-title">' + title + "</div>" +
    renderSketch("socket-head-cap", keys, L) +
    renderDimensions(withCallouts, undefined, note);
}

/* ── FLAT, BUTTON AND PAN HEADS (v0.9.60) ─────────────────────────────────────────────────────
 *
 * Which table applies is decided by the STANDARD THE PAGE CITES — never inferred from the head
 * shape alone — and then CHECKED against the head nominals McMaster prints, which on every page
 * seen equal the table's max. A mismatch means a different variant (or a different standard than
 * the citation suggests), so the section withholds instead of quoting a neighbouring table.
 * ⭐ The check is what settles `92125A130`: it cites BOTH DIN 7991 and ISO 10642, whose heads
 * differ (M3 dk 6 vs 6.72, k 1.7 vs 1.86), and prints 6 / 1.7 — so it is DIN 7991.
 * Same precedent as DIN 934: serve only the row whose printed nominal equals the table's max. */
const B18_3_CITED = /ASME\s?B18\.3\b(?!\.\d)|ASTM\s?F835\b(?!M)/i;

function headCandidates(kind: RoundFlatHeadKind, metric: boolean, spec: string, drive: string): {
  families: HeadFamily[]; why: string;
} {
  if (kind === "button") {
    if (metric) return /ISO\s?7380(?!-2)/i.test(spec) ? { families: ["iso7380"], why: "" }
      : { families: [], why: "This page names no ISO 7380 head standard for this button head." };
    return B18_3_CITED.test(spec) ? { families: ["b183-button"], why: "" }
      : { families: [], why: "This page names no ASME B18.3 head standard for this button head." };
  }
  if (kind === "flat") {
    if (metric) {
      const f: HeadFamily[] = [];
      if (/DIN\s?7991/i.test(spec)) f.push("din7991");
      if (/ISO\s?10642/i.test(spec)) f.push("iso10642");
      return { families: f, why: f.length ? "" : "This page names neither DIN 7991 nor ISO 10642 for this flat head." };
    }
    if (/ASME\s?B18\.6\.3/i.test(spec)) {
      return /^(phillips|slotted)$/i.test(drive) ? { families: ["b1863-flat"], why: "" }
        : { families: [], why: "ASME B18.6.3 head tables are encoded for slotted and Phillips drives only — this one is " + (drive || "unstated") + "." };
    }
    return B18_3_CITED.test(spec) && /^hex$/i.test(drive) ? { families: ["b183-flat"], why: "" }
      : { families: [], why: "This page names no head standard I hold for this flat head." };
  }
  /* Metric pan (session 40): the page's ISO standard, matched to its drive — ISO 7045 is a cross
   * recess, ISO 14583 hexalobular, ISO 1580 slotted. DIN 7985 / DIN 85 alone are not encoded. */
  if (metric) {
    const byDrive: Array<[RegExp, RegExp, HeadFamily]> = [
      [/ISO\s?7045\b/i, /^(phillips|pozidriv)$/i, "iso7045"],
      [/ISO\s?14583\b/i, /^(torx|hexalobular|6-lobe)$/i, "iso14583"],
      [/ISO\s?1580\b/i, /^slotted$/i, "iso1580"],
    ];
    const cited = byDrive.filter(([std]) => std.test(spec));
    if (!cited.length) {
      return { families: [], why: /DIN\s?(7985|85)\b/i.test(spec)
        ? "This page cites DIN " + spec.match(/DIN\s?(7985|85)\b/i)![1] + ", whose pan head isn’t encoded — ISO 7045, ISO 14583 and ISO 1580 are."
        : "This page names no metric pan head standard I hold (ISO 7045, ISO 14583, ISO 1580)." };
    }
    const hit = cited.find(([, drv]) => drv.test(drive));
    return hit ? { families: [hit[2]], why: "" }
      : { families: [], why: "The page cites " + cited.map(([, , f]) => HEAD_STANDARD[f]).join(" and ") +
        ", which doesn’t cover a " + (drive || "unstated") + " drive." };
  }
  if (!/ASME\s?B18\.6\.3/i.test(spec)) {
    return { families: [], why: "This page names no ASME B18.6.3 head standard for this pan head." };
  }
  if (/^phillips$/i.test(drive)) return { families: ["b1863-pan-recessed"], why: "" };
  if (/^slotted$/i.test(drive)) return { families: ["b1863-pan-slotted"], why: "" };
  return { families: [], why: "ASME B18.6.3 pan heads are encoded for slotted and Phillips drives only — this one is " + (drive || "unstated") + "." };
}

/** A printed head nominal in the table's unit, or null when the page doesn't print one in it. */
function printedHeadValue(field: string, unit: "mm" | "in"): number | null {
  const v = specValue(field);
  if (!v) return null;
  if ((unit === "mm") !== /\bmm\b/i.test(v)) return null;
  const m = v.match(/(\d*\.?\d+)/);
  return m ? parseFloat(m[1]!) : null;
}

function headMatchesPage(h: HeadDims): boolean {
  const eps = h.unit === "mm" ? 0.005 : 0.0005;
  const dia = printedHeadValue("Head Diameter", h.unit);
  const ht = printedHeadValue("Head Height", h.unit);
  return (dia == null || Math.abs(dia - h.headDiaMax) <= eps) && (ht == null || Math.abs(ht - h.headHeightMax) <= eps);
}

const HEAD_ARCHETYPE: Readonly<Record<RoundFlatHeadKind, Archetype>> = {
  button: "button-head", flat: "flat-head", pan: "pan-head",
};

/* ── FLAT, BUTTON AND PAN HEAD LENGTH (session 39) ─────────────────────────────────────────────
 * Niv: "the standards give tolerances for … general screw length?" — they do, and two of the three
 * rules were already in this file for other families:
 *   ISO 7380-1, ISO 10642 → product grade A per the standards' own scope clause → ISO 4759-1 grade A
 *     → js15 on the length alone (the iso286 engine, as for ISO 4762).
 *   DIN 7991             → its own length column IS js15: 15/15 lengths, 8–100 mm, equal to the
 *     IT15 half-width (fasteners.eu DIN 7991; SOURCING_HEADS.md §7).
 *   ASME B18.3 button/flat → the SAME values as the socket-cap length table, cell for cell, but over
 *     a SHORTER range: button heads to 2" long, flat heads to 6" (Unbrako guide pp.14–15 + Fastener
 *     Superstore's B18.3-2012 sheets). Beyond that a withheld row, not the cap table's next column.
 *   ASME B18.6.3 → not sourced here (yet).
 * ⚠ The REFERENCE FACE differs and is the standard's own: a countersunk head is measured OVERALL
 * (top of head to point), a button or pan head from UNDER the head. The note and the sketch say which. */
function headLength(
  h: HeadDims, kind: RoundFlatHeadKind, metric: boolean,
): { spec: DimensionSpec | null; note: string } {
  /* ⚠ No prose that repeats the row (Niv, session 39: "the tolerance is on the table, why do we need to
   * explain it also below in words?"). The reference face is on McMaster's page and in the sketch's L
   * mark; a withheld row carries its own reason. Only "not covered" — no row at all — says anything. */
  if (metric) {
    const lengthMm = detectLengthMm();
    if (lengthMm == null) return { spec: null, note: "" };
    /* Metric pan heads (session 40): js15 only as far as the standard's own length column holds it. */
    const js15Max = METRIC_PAN_JS15_MAX_MM[h.family];
    if (js15Max != null && lengthMm > js15Max + 1e-9) {
      return {
        spec: withheldLength(h.standard + "’s own length column departs from js15 above " + js15Max +
          " mm, and I hold no second source for it there.", "mm"),
        note: "",
      };
    }
    try {
      const l = round(lengthMm, 2);
      const r = compute(l, "js15");
      return {
        spec: mmSpec("length", "Length", l, r.lower_mm, r.upper_mm, { symbol: "l", source: ISO_4759_1_LENGTH_STANDARD }),
        note: "",
      };
    } catch { return { spec: null, note: "" }; }
  }
  const lengthIn = detectLengthInch();
  const dia = HEAD_INCH_NOMINAL[h.size];
  if (lengthIn == null || dia == null) return { spec: null, note: "" };
  if (h.standard === "ASME B18.6.3") {
    const m = asmeB1863Length(dia, lengthIn);
    if (!m) {
      return {
        spec: withheldLength("ASME B18.6.3 tabulates no length tolerance for this size at this length.", "in"),
        note: "",
      };
    }
    return {
      spec: dimSpec("length", "Length", "in", 3, m.nominal, m.min, m.max, ASME_B18_6_3_LENGTH_STANDARD, "L"),
      note: "",
    };
  }
  if (h.standard !== "ASME B18.3") return { spec: null, note: "Length isn’t covered for this head style yet." };
  const ceiling = kind === "button" ? 2 : 6;
  if (lengthIn > ceiling + 1e-9) {
    return {
      spec: withheldLength("ASME B18.3 tabulates " + kind + " head length tolerances to " + ceiling +
        "\" long; this screw is longer.", "in"),
      note: "",
    };
  }
  const r = asmeB183Length(dia, lengthIn);
  if (!r) return { spec: null, note: "" };
  return {
    spec: dimSpec("length", "Length", "in", 3, r.nominal, r.min, r.max, ASME_B18_3_LENGTH_STANDARD, "L"),
    note: "",
  };
}

/* Hex socket row for a button or flat head (session 40, `hexSocket.ts`). Null — no row — for a
 * non-hex drive, an unencoded standard (DIN 7991: one source), or a page whose printed Drive Size
 * isn't the socket the standard gives this size. */
function headSocket(h: HeadDims, kind: RoundFlatHeadKind, drive: string): DimensionSpec | null {
  if (!/^hex$/i.test(drive) || kind === "pan") return null;
  const s = h.unit === "mm" ? metricSocket(h.standard, h.size) : b183HeadSocket(kind, h.size);
  if (!s) return null;
  const raw = specValue("Drive Size") || "";
  const printed = parseDriveSize(raw, s.unit);
  if (raw && (printed == null || Math.abs(printed - s.nominal) > (s.unit === "mm" ? 0.005 : 0.0007))) return null;
  return socketRow(s, s.symbol);
}

function roundFlatHeadSection(): string {
  const head = detectRoundFlatHead();
  if (!head) return "";
  const sizeRaw = (specValue("Thread Size") || "").trim();
  const metric = /^M\d/i.test(sizeRaw);
  const spec = specValue("Specifications Met") || "";
  const noun = head.kind + " head";

  /* A non-standard profile (low, undercut) or the wrong countersink angle is a DIFFERENT table in
   * every one of these standards — say so rather than fall through to the standard one. */
  const gap = (why: string) => '<div class="mtol-section-title">' + NO_SPEC + "Head dimensions</div>" + briefFirst(why);
  /* ⭐ EVERY reason, not the first one found (Niv's live look, 99926A109: a 100° UNDERCUT flat head
   * citing NO standard was told only "undercut" — true, but it read as the one thing missing). */
  const reasons: string[] = [];
  if (!/^standard$/i.test(head.profile)) {
    const prof = head.profile.toLowerCase();
    reasons.push("It has " + (/^[aeiou]/.test(prof) ? "an" : "a") + " <b>" + prof + "</b> profile; only the standard profile’s head table is encoded.");
  }
  const wantAngle = head.kind === "flat" ? (metric ? 90 : 82) : null;
  if (wantAngle != null && head.angle != null && head.angle !== wantAngle) {
    reasons.push("It is countersunk at <b>" + head.angle + "°</b>; the tables I hold are for " + wantAngle + "° heads.");
  }
  const { families, why } = headCandidates(head.kind, metric, spec, head.drive);
  if (!families.length && why) reasons.push(why);
  if (reasons.length) {
    const dia = specValue("Head Diameter"), ht = specValue("Head Height");
    return gap("I have no head table for this " + noun + ". " + reasons.join(" ") +
      (dia || ht ? " McMaster prints its head as " + [dia && "Ø " + dia, ht && "height " + ht].filter(Boolean).join(", ") +
        ", without a tolerance." : ""));
  }
  if (!families.length) return "";

  const key = metric ? metricKey(sizeRaw) : (() => {
    const dec = detectScrewNominalInch();
    return (dec != null ? inchKeyByNominal(dec) : null) ?? inchKeyFromThreadSize(sizeRaw);
  })();
  const rows = families.map((f) => (key ? lookupHead(f, key) : null)).filter((h): h is HeadDims => !!h);
  const stdNames = families.map((f) => HEAD_STANDARD[f]).join(" and ");
  if (!rows.length) {
    return gap("This " + noun + " follows <b>" + stdNames + "</b>, but its size " +
      (sizeRaw ? "<b>" + sizeRaw + "</b> " : "") + "isn’t in the table I hold.");
  }
  const matching = rows.filter(headMatchesPage);
  if (matching.length !== 1) {
    const dia = specValue("Head Diameter"), ht = specValue("Head Height");
    return gap(rows.length > 1 && matching.length !== 1
      ? "This page cites both <b>" + stdNames + "</b>, whose heads differ at this size, and its printed head " +
        (dia ? "(Ø " + dia + (ht ? ", height " + ht : "") + ") " : "") + "doesn’t settle which one it is — so I’m not quoting either."
      : "The page prints this head as Ø " + (dia || "—") + (ht ? ", height " + ht : "") + ", which isn’t <b>" +
        rows[0]!.standard + "</b>’s " + rows[0]!.size + " row — it may be a different variant, so I’m not quoting the table.");
  }
  const h = matching[0]!;
  if (!h.doubleSourced) {
    return gap("This is an <b>" + h.standard + "</b> " + noun + " in size <b>" + h.size + "</b>, but that row appears in only " +
      "one of my sources — so I’m not showing numbers for it.");
  }

  const unit = h.unit, dp = unit === "mm" ? 2 : 3;
  const diaSym = metric ? "dk" : "A", htSym = metric ? "k" : "H";
  const dims: DimensionSpec[] = [
    dimSpec("head-dia", "Head diameter", unit, dp, h.headDiaMax, h.headDiaMin, h.headDiaMax, h.standard, diaSym),
    h.heightKind === "range"
      ? dimSpec("head-height", "Head height", unit, dp, h.headHeightMax, h.headHeightMin!, h.headHeightMax, h.standard, htSym)
      : {
        ...dimSpec("head-height", "Head height", unit, dp, h.headHeightMax, h.headHeightMax, h.headHeightMax, h.standard, htSym),
        nominalOnly: h.heightKind === "max-only"
          ? h.standard + " tabulates the head height as a maximum only — it states no minimum."
          : h.standard + " gives the flat head’s height as a reference value, not a toleranced limit.",
        singleLabel: h.heightKind === "max-only" ? "max only" : "reference",
      },
  ];
  /* Hex socket (session 40) — the head standard's own socket limits, and only when McMaster's printed
   * `Drive Size` (if any) is that socket's nominal: a different key means a different variant. */
  const sock = headSocket(h, head.kind, head.drive);
  if (sock) dims.push(sock);
  const notes: string[] = [];
  /* The row's "max only" / "reference" is a tooltip on the row — Niv had to ask what both meant
   * (session 39), so say it in the visible note too, the way the socket-cap J row does. */
  if (h.heightKind === "max-only") {
    notes.push("<b>Max only</b>: " + h.standard + " gives the head height " + htSym + " as a maximum and states " +
      "no minimum — it isn’t missing data.");
  } else if (h.heightKind !== "range") {
    notes.push("<b>Reference</b>: " + h.standard + " gives the flat head’s height " + htSym + " as a reference " +
      "value with no tolerance — it follows from the head Ø and the countersink angle, so the standard " +
      "controls those instead.");
  }
  if (h.headDiaMaxIsSharp) {
    notes.push("Head Ø max is the <b>theoretical sharp</b> diameter — the size of the countersink’s gauge, not a " +
      "number a caliper reads on the part, whose edge is rounded off. Size the countersink to it.");
  }
  if (h.family === "b1863-pan-recessed") notes.push("Recessed (Phillips) pan heads are taller than slotted ones; this is the recessed table.");
  if (h.family === "b1863-pan-slotted") notes.push("Slotted pan heads are lower than recessed (Phillips) ones; this is the slotted table.");
  if (rows.length > 1) notes.push("The page cites both " + stdNames + "; its printed head matches <b>" + h.standard + "</b>.");
  /* A co-cited DIN predecessor whose head isn't encoded (session 40): the page claims the ISO standard
   * too, and its printed head is the ISO row's max, so the ISO limits are a claimed spec — say so. */
  const din = /^ISO (7045|14583|1580)$/.test(h.standard) ? spec.match(/DIN\s?(7985|85)\b/i) : null;
  if (din) notes.push("The page also cites DIN " + din[1] + ", whose head isn’t encoded; its printed head matches <b>" + h.standard + "</b>.");
  if (!/ASME\s?B18\.3\b/i.test(spec) && h.standard === "ASME B18.3") {
    notes.push("The page cites <b>ASTM F835</b>, whose socket button and flat head screws are dimensioned to ASME B18.3.");
  }
  if (h.revisionNote) notes.push("⚠ " + h.revisionNote);
  /* Head angle — a TABLE ROW and a sketch mark, not a note (Niv, session 39: "add the head angle and
   * the tolerance to the table and the sketch"). Unit "deg": it labels itself and leaves the table's
   * length unit alone. B18.3's 82° is a withheld row — its tolerance is single-sourced. */
  const ang = HEAD_ANGLE[h.family];
  if (ang) {
    const base: DimensionSpec = {
      key: "head-angle", callout: "", label: "Head angle", symbol: "α", unit: "deg", dp: 0,
      nominal: ang.nominal, max: ang.max ?? ang.nominal, min: ang.min ?? ang.nominal, upperUm: 0, lowerUm: 0,
      source: h.standard,
    };
    dims.push(ang.min != null && ang.max != null ? base : {
      ...base, source: "not sourced",
      withheld: h.standard + "’s tolerance on the head angle is in only one of my sources, so I’m not quoting a range.",
    });
  }
  const len = headLength(h, head.kind, metric);
  if (len.spec) dims.push(len.spec);
  if (len.note) notes.push(len.note);

  const arch = HEAD_ARCHETYPE[head.kind];
  const keys = dims.map((d) => d.key);
  const symbols: Record<string, string> = {
    "head-dia": diaSym, "head-height": htSym, "head-angle": "α", "socket-size": metric ? "s" : "J", length: metric ? "l" : "L",
  };
  const L = calloutLabels(arch, keys, symbols);
  const withCallouts = dims.map((d) => {
    const s = { ...d, callout: L[d.key]! };
    if (L[d.key] === d.symbol) delete (s as { symbol?: string }).symbol;
    return s;
  });
  /* 🔴 SESSION 39 (Niv's live look): every section title read "<X> dimensions — not on the page",
   * but McMaster DOES print the nominals (head Ø, height, width, length) — what it omits is the
   * TOLERANCE. A reader who sees 0.188" in McMaster's spec table under a heading saying it isn't
   * there stops trusting the panel. Titles now name the tolerance, system-wide. */
  return '<div class="mtol-section-title">Head tolerances — not on the page</div>' +
    renderSketch(arch, keys, L, { drive: head.drive }) +
    renderDimensions(withCallouts, undefined, notes.join(" "));
}

/* ── HEX LENGTH (v0.9.0) — the last `not sourced` row in the hex panel, now closed ────────────
 *
 * ⭐ Both halves were EVIDENCE-COMPLETE before a line was written; this was an encoding job, not a
 * sourcing one, and §0a-25 says so explicitly. Do not re-source either side.
 *
 * ⚠⚠ THE UNIT MUST MATCH THE HEAD ROWS ABOVE IT. The dimension table carries ONE unit header,
 * taken from the first dimension, so a metric number in an inch table is rendered under an inch
 * header — which is exactly the 🐞 that shipped `Length 11.11` on a 7/16" screw (§0a-21, the
 * comment on `withheldLength`). Each branch below computes its own unit and they never cross.
 */

/* METRIC — ISO 4014:2022 / ISO 4017:2022 both normatively reference ISO 4759-1 and tabulate no
 * length tolerance of their own. ISO 4759-1 clause 3.1.4.4 sets it from the PRODUCT GRADE and the
 * LENGTH ALONE, with no diameter dependence: grade A -> js15, grade B -> js17. Both are ISO 286
 * classes, so the shipped engine computes them and there is no new table to drift.
 *
 * ⭐ THE GRADE GATE IT DEPENDS ON ALREADY EXISTS AND IS LIVE-VERIFIED (§0a-24). This is the
 * blocker `SOURCING_ISO4759.md` §7.2 named when it parked grade B — "nothing detects product grade
 * on a McMaster page, so there is no way to select them yet". `pickHexGrade()` closed it. */
function hexMetricLength(grade: "A" | "B"): { spec: DimensionSpec | null; note: string } {
  const lengthMm = detectLengthMm();
  if (lengthMm == null) return { spec: null, note: "" };
  const l = round(lengthMm, 2);
  const cls = ISO_4759_1_LENGTH_CLASS[grade];
  try {
    const r = compute(l, cls);
    return {
      spec: mmSpec("length", "Length", l, r.lower_mm, r.upper_mm, {
        symbol: "l",
        source: grade === "A" ? ISO_4759_1_LENGTH_STANDARD : ISO_4759_1_GRADE_B_LENGTH_STANDARD,
      }),
      // Only what the row can't show: how much looser grade B is than grade A at this length.
      note: grade === "B"
        ? " ⚠ <b>Grade B</b> length — a grade A part of this length would be held to ±" +
          (compute(l, "js15").upper_mm - l).toFixed(2) + " mm."
        : "",
    };
  } catch { return { spec: null, note: "" }; }
}

/* INCH — ASME B18.2.1's own Table 5 (bolts) and Table 13 (screws).
 *
 * ⚠⚠ TRAP 1, IN THE LENGTH DIMENSION. The two tables share their lower deviations exactly and
 * differ in the UPPER: a bolt runs +0.02 … +0.24, a cap screw is +0.00 throughout. So the caller
 * must already have RESOLVED the product — this function takes it, never guesses it, and the one
 * call site reaches it only after `resolveInchProductByHeadHeight()` or an explicit page style. */
function hexInchLength(
  product: "hex-bolt" | "hex-cap-screw", nominalInch: number,
): { spec: DimensionSpec | null; note: string } {
  const lengthIn = detectLengthInch();
  if (lengthIn == null) return { spec: null, note: "" };

  const r = asmeB1821Length(product, nominalInch, lengthIn);
  /* N2 — a length we cannot compute is a VISIBLE withheld row, not silence. Two distinct reasons
   * reach here and the buyer is told which, because they mean different things: one is a size the
   * standard never covers, the other a combination it deliberately leaves blank. */
  if (!r) {
    const reason = nominalInch < 0.25
      ? "ASME B18.2.1 tabulates length tolerances only from 1/4\" up — it states none for a " +
        "hex fastener this small, so I'm not borrowing the 1/4\" band for it."
      : "ASME B18.2.1 leaves this cell blank: at 7/8\" and larger it tabulates no length " +
        "tolerance for fasteners 1\" or shorter. I'm not interpolating one from its neighbours.";
    return { spec: withheldLength(reason, "in"), note: "" };
  }

  /* ⭐ The bolt/screw asymmetry (a hex BOLT may run long, a cap screw never) is visible in the row's
   * Tol cell — `+0.0200 / -0.0300` vs `0.0000 / -0.0300` — so it is not repeated in prose. */
  return {
    spec: dimSpec("length", "Length", "in", 4, r.nominal, r.min, r.max, r.standard, "L"),
    note: "",
  };
}

/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * S5 — HEX HEAD BOLTS / SCREWS.
 *
 * ⏳⏳ **NOT ONE LINE OF THIS HAS BEEN SEEN ON A REAL McMASTER PAGE.** The engine tables behind it
 * are the best-sourced in the project (ISO 4014:2022's own table), but the DETECTION and this
 * rendering are reasoned from how the socket-head path turned out, not observed. Session 8's
 * lesson stands over this whole block: 240 tests passed while the socket-head feature worked on
 * zero real pages, because the fixtures were invented to match the code. **The first live hex page
 * should be treated as a debugging session, not a verification.**
 *
 * Things are deliberately WITHHELD rather than guessed, and each is a gate, not a gap:
 *   1. the DIN/ISO wrench-size divergence at M10/M12/M14/M22 (Trap 2 in hexbolt.ts);
 *   2. the ISO 4014 product grade when the length is unknown — grade A is tighter, so assuming it
 *      would understate the permitted variation;
 *   3. ⭐ the length tolerance USED to be listed here as "not sourced for this family at all".
 *      That is FALSE as of v0.9.0 and was already false when §0a-25 was written — both halves
 *      were evidence-complete and only the encoding was missing. It now ships; what remains
 *      withheld is only the six cells ASME genuinely leaves blank, and the inch product when
 *      `resolveInchProductByHeadHeight()` cannot decide it (Trap 1 reaches length too).
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */
function hexBoltSection(): string {
  const style = detectHeadStyle();
  if (style !== "hex-bolt" && style !== "hex-cap-screw" && style !== "hex-external") return "";
  const sizeRaw = specValue("Thread Size") || "";
  const spec = specValue("Specifications Met") || "";
  const isMetric = /ISO\s?401[47]|DIN\s?93[13]/i.test(spec) || /^M/i.test(sizeRaw.trim());

  /* ⚠ `hex-external` on a METRIC page is withheld outright, and deliberately so. Detection only
   * reaches this style when the page did NOT cite ISO 4014 / DIN 931 (that citation returns
   * "hex-bolt" outright), so a metric page landing here has a standard external hex head and no
   * governing standard we hold a table for. Showing ISO 4014 numbers would break the project's
   * core rule in the worst direction: the page never claimed that standard.
   * 🔴 SESSION 33 — but withheld must not mean SILENT (gate C3). Live `91180A141` (M10×1.25, cites
   * DIN 960) rendered the thread block and nothing else: no head rows, no length, no reason. */
  if (style === "hex-external" && isMetric) {
    /* specValue() runs multi-value cells together ("DIN 960ISO 898-1"), so pick the designations
     * out rather than split. ISO 898-1 is the property class, not a dimensional standard. */
    /* The trailing `M` keeps metric ASME designations whole (live 94453A335 cites "ASME B18.6.7M";
     * without it the panel said "B18.6.7", a different standard). `(?!IL)` stops a run-together
     * "…B18.2.1MIL-…" cell from swallowing a MIL spec's M. */
    const cited = (spec.match(/(?:ISO|DIN|EN|ASME|SAE|ASTM)\s?[A-Z]?\d[\d.]*(?:M(?!IL))?(?:-\d+)?/g) || [])
      .filter((s) => !/^ISO\s?898/i.test(s)).join(", ");
    /* Session 50: since 0.9.64 a FLANGE head that lands here was refused by the ISO 4162 /
     * B18.2.3.4M gate (wrong standard, or printed head not the row's), so name those tables, not
     * the plain-hex ones — live 94036A221 (DIN 6921) said "I hold ISO 4014 / 4017 tables only". */
    const flanged = /flange/i.test(specValue("Fastener Head Type") || "");
    const held = flanged ? "ISO 4162 / ASME B18.2.3.4M flange" : "ISO 4014 / 4017";
    return '<div class="mtol-section-title">' + NO_SPEC + "Head tolerances — not on the page</div>" +
      brief((cited ? "Cites <b>" + esc(cited) + "</b>" : "No dimensional standard named") +
        " — I hold " + held + " tables only.",
        (cited
          ? "This page cites <b>" + esc(cited) + "</b> for this metric " + (flanged ? "flange" : "hex") + " head"
          : "This page names no dimensional standard for this metric " + (flanged ? "flange" : "hex") + " head") +
        (flanged
          ? ". The flange-head tables I hold are ISO 4162 and ASME B18.2.3.4M, served only when the page cites " +
            "one of them and prints that row's width, height and flange Ø — this page doesn't, so I'm not " +
            "showing their numbers."
          : ". The head and length tables I hold are ISO 4014 / 4017 (and DIN 931 / 933 where they agree " +
            "with ISO), and this page claims neither — so I'm not showing their numbers.") +
        " The head width and height McMaster prints are the only figures for it here.");
  }

  let dims: DimensionSpec[] = [];
  let source = "";
  let note = "";
  /* Set by whichever branch matched — the length rule differs by unit system in SHAPE, not just in
   * numbers (ISO is symmetric and length-keyed, ASME is a 2-D table and asymmetric for bolts), so
   * it cannot be computed once after the branches the way the old withheld row was. */
  let len: { spec: DimensionSpec | null; note: string } = { spec: null, note: "" };

  if (isMetric) {
    const key = normaliseHexMetricSize(sizeRaw);
    if (!key) return "";
    const lengthMm = detectLengthMm();
    const grade = pickHexGrade(key, lengthMm);
    /* ⚠ No grade ⇒ no numbers. ISO 4014 grade A and B differ on every limit, and the gate is
     * length-dependent, so a page without a length genuinely does not determine them. Naming both
     * candidates beats silence — the §0a-14 pattern. */
    if (!grade) {
      return '<div class="mtol-section-title">' + NO_SPEC + "Head tolerances — not on the page</div>" +
        brief("No length on the page, so the product grade (A or B) is unknown.",
          "This is an <b>ISO 4014 / DIN 931</b> hex bolt in size <b>" + key +
          "</b>, but ISO 4014 tolerances depend on the <b>product grade</b>, and the grade depends on " +
          "the LENGTH (grade A up to 10× the diameter or 150 mm, grade B beyond). This page doesn't " +
          "give me a length I can read, and grade A is the tighter of the two — so I'd be " +
          "understating how much the part may vary if I guessed.");
    }
    const m = lookupHexMetric(key, grade);
    /* 🔴🔴 THE SILENCE BUG, FIXED 2026-09-05. This line was `if (!m) return "";` — and it is the
     * failure this project fears most, sitting NINE LINES BELOW a comment congratulating itself for
     * avoiding it ("Naming both candidates beats silence"). The no-GRADE case was handled with a
     * careful explanation; the no-TABLE case dropped the entire section on the floor.
     *
     * ⚠⚠ AND IT IS FAR WIDER THAN THE ONE SIZE `FAMILY_CLOSURE.md` RECORDED. That file calls it "a
     * long M10 renders SILENCE". Measured: `METRIC_B` holds M16–M27, while `pickGrade()` returns B
     * for ANY size once l > min(10d, 150). So EVERY metric hex bolt M1.6–M14 above that threshold
     * was silent — M6×70, M8×100, M10×120, M12×150, M14×200. Those are ordinary parts, not corners.
     *
     * ⭐ THE LENGTH STILL SHIPS, and that is the point of fixing it this way rather than with a bare
     * message. `hexMetricLength()` reads ISO 4759-1, which sets the length band from the GRADE and
     * the LENGTH alone with no dependence on thread diameter — so it is unaffected by the missing
     * head table. This is the §0a split rule the dowel pages already follow: two dimensions from two
     * different authorities must not be gated together, or a number we can stand behind is
     * suppressed by one we cannot.
     *
     * 🔄 v0.9.39 → v0.9.40, SAME DAY (2026-09-30): an "answer" that lasted one release.
     * v0.9.39 read ISO 4014:1988 (and DIN 931-1:1987 agrees): dashes in every grade-B cell below
     * M16, so it told the user such a bolt was "outside ISO 4014". Then ISO 4014:1999 arrived and
     * TABULATES those rows — the 1999 revision added them. The 1988 reading was right about 1988
     * and wrong about the standard McMaster means. ⇒ The rows now ship (`hexbolt.ts` METRIC_B).
     * ⭐ Lesson worth keeping: an answer read from ONE EDITION is an answer about that edition.
     * What still lands here: M7 (not in 1999), named by `METRIC_B_GAP_REASON` (M5 landed here
     * until v0.9.42 — 1999 misprints it; it now ships from ISO 4014:2011); the non-preferred M33/M39/M45/M52/M60 (no row in 1999);
     * and anything past M64. (M30–M64 preferred sizes landed here until v0.9.41; they now ship.)
     * ⛔ And do not substitute grade A's numbers: they are a different product grade and
     * TIGHTER, which understates permitted variation in the direction that hurts a buyer. */
    if (!m) {
      const bLen = hexMetricLength(grade);
      const dia = parseFloat(key.replace(/^M/i, ""));
      const gate = isFinite(dia) ? Math.min(10 * dia, 150) : null;
      const gap = METRIC_B_GAP_REASON[key] ??
        (isFinite(dia) && dia > 64
          ? "ISO 4014 stops at <b>M64</b>, so there are no grade B numbers for " + key
          : "the ISO 4014 edition I hold (1999) has no grade B row for " + key + " (above M27 it " +
            "tabulates only M30, M36, M42, M48, M56 and M64), so I don't have grade B numbers for it");
      return '<div class="mtol-section-title">' + NO_SPEC + "Head dimensions — not held at this size</div>" +
        brief("Grade B at this length, and I hold no grade B row for " + key + ".",
          "This is an <b>ISO 4014 / DIN 931</b> hex bolt in size <b>" + key +
          "</b>. Because it is longer than " + (gate != null ? "<b>" + gate + " mm</b> (10× the " +
            "diameter, capped at 150)" : "the grade-A limit") +
          ", ISO 4014 puts it in <b>product grade B</b> — and " + gap + ". " +
          "⚠ I won't substitute the grade A row: A and B are " +
          "different product grades and A is the <b>tighter</b> of the two, so quoting it here would " +
          "understate how much this part may legally vary — the direction that hurts you if you're " +
          "machining to it.") +
        lengthOnlySection(bLen, false);
    }
    source = HEX_METRIC_STANDARD;
    /* ⚠⚠ TRAP 2. A page citing only DIN 931/933 does not determine the WRENCH SIZE at these four
     * sizes — DIN says 17 where ISO says 16 at M10, and the two designations are used
     * interchangeably in the trade. Withhold the flats rather than pick, and name both numbers so
     * the buyer can resolve it from the part in their hand. */
    const dinOnly = /DIN\s?93[13]/i.test(spec) && !/ISO\s?401[47]/i.test(spec);
    /* 🔴 SESSION 33 — citing ISO does not settle it when the page PRINTS DIN's width. Live
     * `91280A661` cites DIN 931 + ISO 4014 and prints 17 mm across flats at M10; the ISO band
     * (15.57–16.00) excludes the part's own printed size. A band the page contradicts is worse than
     * no band — withhold, and say which number the page printed. */
    const printsDinFlats = m.dinIsoDivergent && /DIN\s?93[13]/i.test(spec) &&
      detectHeadWidthMm() === DIN_S_AT_DIVERGENT[key];
    /* ⭐ SESSION 34 — DIN 931-1:1987 IS IN HAND (`DIN_931_HEAD`). When the page cites DIN 931 and
     * prints DIN's width, the part's standard is no longer ambiguous on the wrench size: serve DIN's
     * own s band and e minimum. Only where DIN tabulates them — its grade B cells are dashes at
     * M10–M14 — and only for DIN 931: DIN 933 almost certainly shares the head, but is not in hand. */
    const dinHead = printsDinFlats && /DIN\s?931/i.test(spec) ? DIN_931_HEAD[key] : undefined;
    const dinSMin = dinHead ? (grade === "A" ? dinHead.sMinA : dinHead.sMinB) : null;
    const dinEMin = dinHead ? (grade === "A" ? dinHead.eMinA : dinHead.eMinB) : null;
    const dinServed = dinHead != null && dinSMin != null && dinEMin != null;
    const ambiguousFlats = (dinOnly || printsDinFlats) && m.dinIsoDivergent && !dinServed;
    const printedReason = dinHead
      ? "DIN 931-1:1987 has no grade B row for " + key + " (it prints dashes below M16, like ISO " +
        "4014:1988), so there is no DIN band to show either."
      : /DIN\s?933/i.test(spec)
      ? "This page cites DIN 933, whose own table I don't hold."
      : "I don't hold a DIN table for the standard this page cites.";
    /* 🔴 SESSION 34, found live on `91280A661`: this row's nominal was `m.sMax` — ISO's 16 — under
     * a page printing 17. A withheld row still shows its nominal as the one cell "on the page and
     * not in doubt" (`dimensions.ts`), so it must be the page's number. ⚠ A DIN-only page that
     * prints no width still falls back to ISO's value here; that case is not yet seen live. */
    const flatsNominal = printsDinFlats ? DIN_S_AT_DIVERGENT[key]! : m.sMax;
    const flats: DimensionSpec = ambiguousFlats
      ? {
        key: "across-flats", callout: "", label: "Width across flats", symbol: "s", unit: "mm",
        dp: 2, nominal: flatsNominal, max: flatsNominal, min: flatsNominal, upperUm: 0, lowerUm: 0,
        source: "not sourced",
        withheld: dinOnly
          ? "This page cites DIN 931/933 only, and at " + key + " DIN tabulates " +
            DIN_S_AT_DIVERGENT[key] + " mm across flats where ISO 4014 tabulates " + m.sMax +
            " mm. I can't tell which this part was made to."
          : "This page prints " + DIN_S_AT_DIVERGENT[key] + " mm across flats — DIN's value at " +
            key + ". ISO, which it also cites, tabulates " + m.sMax + " mm, so the ISO band " +
            "would exclude the part's own printed size. " + printedReason,
      }
      : dinServed
      ? dimSpec("across-flats", "Width across flats", "mm", 2, dinHead!.s, dinSMin!, dinHead!.s,
        DIN_931_STANDARD, "s")
      : dimSpec("across-flats", "Width across flats", "mm", 2, m.sMax, m.sMin, m.sMax, source, "s");
    dims = [
      flats,
      dimSpec("head-height", "Head height", "mm", 2, m.kNominal, m.kMin, m.kMax, source, "k"),
      gateBodyDia(dimSpec("body-dia", "Body diameter", "mm", 2, m.dsMax, m.dsMin, m.dsMax, source, "ds"), "ISO 4014"),
    ];
    note = "Product <b>grade " + grade + "</b> (ISO 4014 sets the grade from diameter and length). " +
      (ambiguousFlats
        /* e and dw are sized from the wrench size (e ≈ 1.13·s, dw ≈ 0.9–0.95·s), so ISO's minima
         * for a 16 mm hex say nothing reliable about a 17 mm one. Withheld with s. */
        ? "Width across corners e and bearing-face diameter d<sub>w</sub> follow from the wrench " +
          "size, so they are withheld along with it."
        : dinServed
        ? "Width across corners <b>e ≥ " + dinEMin + " mm</b> (DIN 931, a minimum only). Bearing-face " +
          "diameter d<sub>w</sub> is left out: DIN 931 gives one, but it follows from no other " +
          "dimension, so I have no second check on it."
        : isFinite(m.dwMin)
        ? "Width across corners <b>e ≥ " + m.eMin + " mm</b> and bearing-face diameter <b>d" +
          "<sub>w</sub> ≥ " + m.dwMin + " mm</b> — the standard gives both as minima only, so they " +
          "are quoted here rather than shown as toleranced rows."
        : "Width across corners <b>e ≥ " + m.eMin + " mm</b> — a minimum only, so it is quoted here " +
          "rather than shown as a toleranced row. (Bearing-face diameter d<sub>w</sub> is left out: " +
          "ISO 4014:2022 changed it at this size, and I only hold the older grade B value.)");
    if (grade === "B" && METRIC_B_FROM_1999.includes(key)) {
      note += parseFloat(key.slice(1)) > 27
        ? " 📌 Grade B head values above M27 are from <b>ISO 4014:1999</b>; the 2022 edition's " +
          "table for this size is not in hand (its M16–M24 grade B rows match 1999 exactly)."
        : " 📌 Grade B head values below M16 are from <b>ISO 4014:1999</b>; the 2022 edition's " +
          "grade B table for this size is not in hand.";
    } else if (grade === "B" && METRIC_B_FROM_2011.includes(key)) {
      note += " 📌 Grade B head values for " + key + " are from <b>ISO 4014:2011</b> — the 1999 edition " +
        "misprints this row's head height, and 2011 corrects it.";
    }
    if (dinServed) {
      note += " 📌 The wrench size above is <b>DIN 931-1:1987</b>'s: this page prints <b>" + dinHead!.s +
        " mm</b>, DIN's width, not ISO 4014's <b>" + m.sMax + " mm</b>. Head height and body " +
        "diameter are the same in both standards at this size.";
    } else if (printsDinFlats && !dinOnly) {
      note += " ⚠ The wrench size is withheld above: this page cites both standards, but the " +
        "<b>" + DIN_S_AT_DIVERGENT[key] + " mm</b> it prints is DIN 931's, not ISO 4014's <b>" + m.sMax +
        " mm</b> — so on the wrench size, at least, the part follows DIN.";
    } else if (ambiguousFlats) {
      note += " ⚠ The wrench size is withheld above: <b>DIN 931 says " + DIN_S_AT_DIVERGENT[key] +
        " mm, ISO 4014 says " + m.sMax + " mm</b> at this size. Measure the part, or check which " +
        "standard the supplier actually built to.";
    } else if (m.dinIsoDivergent) {
      note += " 📌 " + key + " is one of only four sizes (M10, M12, M14, M22) where DIN 931 and " +
        "ISO 4014 disagree on the wrench size; this page cites ISO, so the ISO value is shown.";
    }
    /* The grade is already resolved above — `pickHexGrade` returned non-null or we returned early,
     * so the length uses the SAME grade as the head rows rather than re-deciding it. */
    len = hexMetricLength(grade);
  } else {
    /* ⭐⭐ TRAP 1, RESOLVED FROM THE PAGE (live `92240A539`, session 12).
     *
     * When the page NAMES its product, detection returns it and we use that. When it does not —
     * McMaster titles this one "Hex Head Screw" — detection returns `hex-external` and the product
     * is decided HERE, from the head height McMaster prints, because the two ASME products' basic
     * head heights differ at every one of the 14 tabulated sizes.
     *
     * ⚠ The core rule still binds: require the page to actually CITE ASME B18.2.1. Detection
     * identified the head STYLE from McMaster's own fields, which is not the same as the page
     * claiming the standard whose numbers we are about to show.
     * ⚠ And `resolveInchProductByHeadHeight()` returns null unless EXACTLY one product matches —
     * no nearest-fit, no default. Null here means UNDETERMINED, which is named, not defaulted. */
    let product: "hex-bolt" | "hex-cap-screw";
    if (style === "hex-external") {
      const nominal = detectScrewNominalInch();
      const printedH = detectHeadHeightInch();
      if (!/ASME\s?B18\.2\.1/i.test(spec)) return "";
      const resolved = nominal != null && printedH != null
        ? resolveInchProductByHeadHeight(nominal, printedH)
        : null;
      if (!resolved) {
        return '<div class="mtol-section-title">Head dimensions — which ASME product?</div>' +
          brief("Can’t tell a hex bolt from a hex cap screw on this page.", "This page has a <b>standard external hex head</b> and cites " +
          "<b>ASME B18.2.1</b>, but B18.2.1 tabulates <b>two different products</b> — a hex " +
          "<b>bolt</b> and a hex <b>cap screw</b> — with different head heights and different " +
          "body diameters. This page doesn't name which, and " +
          (printedH == null
            ? "doesn't print a head height I can read it from"
            : "the head height it prints (" + printedH.toFixed(4) +
              '") doesn\'t match either product\'s basic value at this size') +
          ". Picking one would be a coin flip on the number you'd size a wrench clearance from, " +
          "so I'm not showing head dimensions.");
      }
      product = resolved;
    } else {
      product = style; // "hex-bolt" | "hex-cap-screw" — never defaulted, see Trap 1.
    }
    const dec = detectScrewNominalInch();
    const inch = (dec != null ? lookupHexInchByNominal(dec, product) : null)
      ?? lookupHexInch(sizeRaw, product);
    if (!inch) return "";
    if (!inch.doubleSourced) {
      return '<div class="mtol-section-title">Head dimensions</div>' +
        brief("Size " + inch.size + " is in only one of my sources — not shown.",
          "This is an <b>ASME B18.2.1</b> " + product.replace("-", " ") +
          " in size <b>" + inch.size + "</b>, but that row appears in only one of my two sources — " +
          "so I'm not showing numbers for it.");
    }
    source = HEX_INCH_STANDARD;
    dims = [
      dimSpec("across-flats", "Width across flats", "in", 4, inch.fMax, inch.fMin, inch.fMax, source, "F"),
      dimSpec("across-corners", "Width across corners", "in", 4, inch.gMax, inch.gMin, inch.gMax, source, "G"),
      dimSpec("head-height", "Head height", "in", 4, inch.hMax, inch.hMin, inch.hMax, source, "H"),
      gateBodyDia(dimSpec("body-dia", "Body diameter", "in", 4, inch.eMax, inch.eMin, inch.eMax, source, "E"), "ASME B18.2.1"),
    ];
    note = "ASME B18.2.1 tabulates a <b>" + product.replace("-", " ") + "</b>. ";
    /* Session 46 — `94705A711`: tagged Heavy, printing the regular head (see heavyTaggedRegularHead). */
    if (/^heavy$/i.test((specValue("Hex Head Profile") || "").trim())) {
      note += "McMaster lists this as <b>heavy</b>, but the head it prints is the <b>regular</b> " +
        product.replace("-", " ") + "’s, so those are the numbers shown. ";
    }
    /* ⭐ The single most useful sentence on the inch side, and the reason Trap 1 is worth all the
     * care: an unfinished hex BOLT's body is permitted to run OVER its nominal diameter, which is
     * exactly the number a buyer sizes a clearance hole from. A cap screw's is not. */
    note += product === "hex-bolt"
      ? "⚠ A hex <b>bolt</b> is the unfinished product: its body may run <b>over</b> nominal (" +
        inch.eMax + '" against a ' + inch.nominal + '" nominal), so size clearance holes to the ' +
        "max, not the nominal. A hex <b>cap screw</b> of the same size has a smaller head and a " +
        "body that never exceeds nominal — they are different products in the same standard."
      /* ⚠ jMin is null on the three rows where only one source carries it (§0a-18) — the four
       * dimensions above are double-sourced and ship, J alone is withheld. Guarding on null
       * rather than on the size list keeps the withhold in ONE place, in the engine. */
      : (inch.jMin != null
          ? "Minimum wrenching height <b>J = " + inch.jMin + '"</b>. '
          : "Minimum wrenching height <b>J</b> is not shown at this size — only one of my " +
            "sources tabulates it. ") +
        "A hex cap screw is the finished product — a hex <b>bolt</b> of the same size has a " +
        "taller head and a body permitted to run over nominal.";
    /* ⚠ `inch.nominal` is the TABLE's basic diameter, not a value inferred from page text — exact
     * by construction, so no unit guessing enters the length lookup. `product` was resolved above
     * and is never defaulted (Trap 1). */
    len = hexInchLength(product, inch.nominal);
  }

  /* Length joins the same table and the same sketch rather than getting a section of its own — one
   * more dimension of the same fastener, and the callout letters must be assigned over the WHOLE
   * set at once or the drawing and the table would letter them differently. */
  if (len.spec) dims = [...dims, len.spec];
  if (len.note) note += len.note;

  const keys = dims.map((d) => d.key);
  const symbols: Record<string, string> = {};
  for (const d of dims) if (d.symbol) symbols[d.key] = d.symbol;
  const L = calloutLabels("hex-bolt", keys, symbols);
  const useSymbols = keys.every((k) => L[k] === symbols[k]);
  const withCallouts = dims.map((d) => {
    const s = { ...d, callout: L[d.key]! };
    if (useSymbols) delete (s as { symbol?: string }).symbol;
    return s;
  });
  return '<div class="mtol-section-title">Tolerances — not on the page</div>' +
    renderSketch("hex-bolt", keys, L) +
    renderDimensions(withCallouts, undefined, note);
}

/* ⭐ HEX NUTS — width and height as VISIBLE withheld rows (Niv, 2026-10-16, option A).
 *
 * McMaster prints a nut's `Width` (across flats) and `Height` as bare nominals, and neither DIN 934 /
 * ISO 4032 nor ASME B18.2.2 dimensions are encoded — so until v0.9.49 the panel rendered NOTHING for
 * them, not even a withheld row. That was silence, which the N2 rule forbids, and pinned as a known
 * gap in captures.dom.test.ts. Now each is a named row with the standard the page cites, and the
 * pitch Ø — the one number we DO compute here — collapses into "Thread fit — advanced", exactly as
 * on a bolt. ⛔ No numbers: rows carry the page's nominal and a reason, never a borrowed band. */
function parseNutValue(v: string, unit: "mm" | "in"): number | null {
  if (!v) return null;
  if (unit === "mm") {
    const m = v.match(/([\d.]+)\s*mm/i);
    return m ? parseFloat(m[1]!) : null;
  }
  if (/\bmm\b/i.test(v)) return null;
  let m = v.match(/(\d+)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)/);
  if (m) return parseInt(m[1]!, 10) + parseInt(m[2]!, 10) / parseInt(m[3]!, 10);
  m = v.match(/(\d+)\s*\/\s*(\d+)/);
  if (m) return parseInt(m[1]!, 10) / parseInt(m[2]!, 10);
  m = v.match(/([\d.]+)/);
  return m ? parseFloat(m[1]!) : null;
}

function hexNutSection(): string {
  if (detectThreadRole() !== "internal") return "";
  if (!/^hex$/i.test((specValue("Nut Type") || "").trim())) return "";
  const unit: "mm" | "in" = /^M\d/i.test((specValue("Thread Size") || "").trim()) ? "mm" : "in";
  const spec = specValue("Specifications Met") || "";
  /* Same pick-out as the metric hex-external branch: specValue() runs multi-value cells together,
   * and ISO 898-2 / SAE J995 / ASTM A563 are property classes, not dimensional standards. */
  const cited = (spec.match(/(?:ISO|DIN|EN|ASME|ANSI)\s?[A-Z]?\d[\d.]*(?:-\d+)?/g) || [])
    .filter((x) => !/^ISO\s?898/i.test(x)).join(", ");
  /* ONE reason for both rows — they are withheld for the same cause, and two near-identical
   * sentences under the table read as a glitch (Niv, 2026-10-16). `withheldReasons()` dedupes. */
  const reason = cited
    ? "This nut's width and height tolerances are set by " + cited + ", and that table isn't " +
      "encoded yet — McMaster prints the nominals only."
    : "This page names no dimensional standard for this nut, so there are no width or height " +
      "tolerances to look up — McMaster prints the nominals only.";
  /* ⭐ DIN 934 SERVE (session 35). Only when the page CITES DIN 934 and the size is tabulated, and
   * only a row whose printed nominal EQUALS the table's max (McMaster prints s max / m max) — a
   * mismatch means a different variant (ISO 4032 wrench sizes differ at M10/M12/M14/M22), so that
   * row stays withheld rather than show a band that doesn't contain the part on the page. */
  const din = unit === "mm" && /DIN\s?934\b/i.test(cited)
    ? lookupDin934(specValue("Thread Size") || "") : null;
  /* ⭐ ISO 4032 SERVE (session 43). Same shape as DIN 934 — own table (taller nuts, and 16/18/21/34
   * wrench sizes at M10/M12/M14/M22), same rule: the printed nominal must EQUAL the table max. A cell
   * the three sources disagree on is null and that row is withheld, naming the disagreement. */
  const iso = !din && unit === "mm" && /ISO\s?4032\b/i.test(cited)
    ? lookupIso4032(specValue("Thread Size") || "") : null;
  /* ⭐ ASME B18.2.2 SERVE (session 35). Regular hex nuts only: the page must cite B18.2.2, the size
   * must be tabulated, and BOTH printed nominals must sit inside that size's regular-series F and H
   * ranges — a thick, jam or heavy nut shares the standard but not the table, and a height outside
   * the range is exactly how that shows up. All-or-nothing: no half-served nut. */
  const asmeCited = unit === "in" && /ASME\s?B18\.2\.2(?![\d.])/i.test(cited);
  const asmeNut = asmeCited ? lookupAsmeHexNut(parseNutValue(specValue("Thread Size") || "", "in") ?? -1) : null;
  const asmePage = {
    f: parseNutValue(specValue("Width"), "in"), h: parseNutValue(specValue("Height"), "in"),
  };
  const asmeServe = !!asmeNut && asmePage.f != null && asmePage.h != null &&
    hexNutWidthMatches(asmeNut, asmePage.f) && hexNutHeightMatches(asmeNut, asmePage.h);
  const reasonOut = asmeNut && !asmeServe
    ? "This page cites " + ASME_B18_2_2_STANDARD + ", but its printed width or height doesn't fall in the " +
      "regular hex nut table for this size — jam, thick and heavy hex nuts are different tables, so " +
      "no tolerance is shown. McMaster prints the nominals only."
    : reason;
  const row = (key: string, label: string, symbol: string, raw: string): DimensionSpec | null => {
    const n = parseNutValue(raw, unit);
    if (n == null) return null;
    if (asmeServe && asmeNut) {
      /* F's nominal is the table MAX (0.563 for the page's 9/16 = 0.5625): the standard states limits,
       * not a basic, so the band reads 0 / −x instead of a rounding artefact on both sides. */
      return key === "across-flats"
        ? dimSpec(key, label, "in", 3, asmeNut.fMax, asmeNut.fMin, asmeNut.fMax, ASME_B18_2_2_STANDARD, symbol)
        : dimSpec(key, label, "in", 3, n, asmeNut.hMin, asmeNut.hMax, ASME_B18_2_2_STANDARD, symbol);
    }
    const tab = din && (key === "across-flats"
      ? { max: din.sMax, min: din.sMin } : { max: din.mMax, min: din.mMin });
    if (tab && n === tab.max) {
      return dimSpec(key, label, "mm", 2, n, tab.min, tab.max, DIN_934_STANDARD, symbol);
    }
    const isoTab = iso && (key === "across-flats"
      ? { max: iso.sMax, min: iso.sMin } : { max: iso.mMax, min: iso.mMin });
    if (isoTab && n === isoTab.max) {
      if (isoTab.min == null) {
        return {
          key, callout: "", label, symbol, unit, dp: 2, nominal: n, max: n, min: n, upperUm: 0, lowerUm: 0,
          source: "not sourced", withheldShort: "Sources disagree — withheld.",
          withheld: "Our three ISO 4032 sources (torqbolt, Engineers Edge, AMES) disagree on this " +
            "size's minimum, so no band is shown rather than pick one.",
        };
      }
      return dimSpec(key, label, "mm", 2, n, isoTab.min, isoTab.max, ISO_4032_STANDARD, symbol);
    }
    return {
      key, callout: "", label, symbol, unit, dp: unit === "in" ? inchDp(n) : 2,
      nominal: n, max: n, min: n, upperUm: 0, lowerUm: 0,
      source: "not sourced", withheld: reasonOut,
    };
  };
  const dims = [
    row("across-flats", "Width across flats", unit === "mm" ? "s" : "F", specValue("Width")),
    row("nut-height", "Nut height", unit === "mm" ? "m" : "H", specValue("Height")),
  ].filter((d): d is DimensionSpec => d != null);
  if (!dims.length) return "";
  /* Letters/symbols assigned over the WHOLE set so the drawing and the table agree (same as bolts). */
  const keys = dims.map((d) => d.key);
  const symbols: Record<string, string> = {};
  for (const d of dims) if (d.symbol) symbols[d.key] = d.symbol;
  const L = calloutLabels("hex-nut", keys, symbols);
  const useSymbols = keys.every((k) => L[k] === symbols[k]);
  const withCallouts = dims.map((d) => {
    const s = { ...d, callout: L[d.key]! };
    if (useSymbols) delete (s as { symbol?: string }).symbol;
    return s;
  });
  return '<div class="mtol-section-title">Tolerances — not on the page</div>' +
    renderSketch("hex-nut", keys, L) + renderGapRows(withCallouts);
}

/* ⭐⭐ THE UNIT RULE, STATED BY NIV 2026-08-09 AND NOW ENFORCED HERE:
 *   *"this page is in inches for all sizes why do give tolerances in mm? we set a rule tolerance
 *    numbers according to the product units, when metric use mm, when inch use inch."*
 *
 * The ISO 286 engine is metric internally — IT grades are defined on millimetre diameter steps, and
 * that does not change. But what the engine computes IN and what the panel answers IN are different
 * questions, and this path had been conflating them: an inch dowel page rendered `Ø6.35 mm`, `µm`
 * deviation columns and millimetre limits, directly beneath a length row correctly in inches.
 * ⚠ On the `iso286Result` path that also meant a table with a MILLIMETRE diameter row and an INCH
 * length row — the mixed-unit shape §0a-21 shipped a wrong number for. The renderer survives it by
 * labelling each value, but "survivable" is not "right".
 *
 * 📌 The unit follows the panel's own unit SELECT, which is seeded from the page. So it tracks the
 * product by default and follows the user if they deliberately switch — which is the whole point of
 * the control. `detectUnits()` is the fallback for when the panel is not built yet. */
function displayUnit(): "mm" | "in" {
  const sel = $("mtol-unit") as HTMLSelectElement | null;
  if (sel && (sel.value === "in" || sel.value === "mm")) return sel.value;
  return detectUnits() === "inch" ? "in" : "mm";
}

const MM_PER_IN = 25.4;
/** µm -> inches. ⚠ 4 dp deliberately: it is McMaster's own precision on these pages
 *  (`0.0001" to 0.0003"`), so our rows and theirs can be read against each other. */
function umToIn(um: number): string {
  const v = um / (MM_PER_IN * 1000);
  // `> 0` mirrors `fmtUm`: zero renders bare. See the note on `fmtTolCell` in dimensions.ts.
  return (um > 0 ? "+" : "") + v.toFixed(4);
}

function iso286Result(nominal: number, cls: string, banner = ""): string {
  try {
    const r = compute(nominal, cls);
    const unit = displayUnit();
    // Two dimensions the moment a length is derivable — which is what flips renderDimensions()
    // from the max/min pair to the callout table, and makes the sketch draw callout B.
    const len = dowelLength();
    const keys = len.spec ? ["diameter", "length"] : ["diameter"];
    const L = calloutLetters(dowelArchetype(), keys);
    /* ⚠ `upperUm`/`lowerUm` stay in µm whatever the display unit — that is the DimensionSpec
     * contract (see `dimSpec`), and the renderer converts for display. Only `unit`, `dp` and the
     * three lengths change. */
    const dims: DimensionSpec[] = [
      unit === "in"
        ? {
          key: "diameter", callout: L["diameter"]!, label: "Diameter", unit: "in",
          dp: inchDp(nominal / MM_PER_IN, r.upper_mm / MM_PER_IN, r.lower_mm / MM_PER_IN),
          nominal: nominal / MM_PER_IN, max: r.upper_mm / MM_PER_IN, min: r.lower_mm / MM_PER_IN,
          upperUm: r.upper_um, lowerUm: r.lower_um, source: "ISO 286-1",
        }
        : {
          key: "diameter", callout: L["diameter"]!, label: "Diameter", unit: "mm", dp: 3,
          nominal, max: r.upper_mm, min: r.lower_mm,
          upperUm: r.upper_um, lowerUm: r.lower_um, source: "ISO 286-1",
        },
    ];
    if (len.spec) dims.push({ ...len.spec, callout: L["length"]! });
    const size = unit === "in"
      ? "Ø" + (nominal / MM_PER_IN).toFixed(4) + '"'
      : "Ø" + nominal + " mm";
    /* The deviation line follows the same rule. ⚠ The IT width is named in µm in BOTH, because IT14
     * *is* a micrometre quantity defined by ISO 286 — converting it would misname the standard's
     * own term. It is labelled as such rather than folded into the inch figures. */
    const devs = unit === "in"
      ? 'deviations: ' + umToIn(r.upper_um) + " / " + umToIn(r.lower_um) +
        '" (IT' + r.grade + " width " + r.IT + " µm)"
      : "deviations: " + fmtUm(r.upper_um) + " / " + fmtUm(r.lower_um) +
        " µm (IT" + r.grade + " width " + r.IT + " µm)";
    /* ⚠⚠ TRIMMED 2026-08-10 (v0.9.16) TO THE DRAWING AND THE TABLE, plus one source line.
     * `banner`, the `big` class/size headline, the `devs` deviation line and `len.note` all used to
     * render here. Niv marked a screenshot down to the sketch and the table: *"we print too much
     * information… delete anything else."*
     * 📌 `devs` and `size` are deliberately left computed above rather than deleted — every number
     * in them is already in the table, so removing the VARIABLES would be the only real change, and
     * the next person to want a debug view will want exactly these two strings.
     * ⛔ Do not reinstate the length note: its content is on the withheld row's `title`, which is
     * where it belongs — attached to the row it explains rather than floating under the table. */
    void banner; void size; void devs;
    // Same rule as `lengthOnlySection()` — see the comment there.
    if (addsNothingBeyondThePage(dims)) {
      return '<div class="mtol-result">' + renderDimensions(dims, nothingToAddHeadline(dims)) + "</div>";
    }
    return '<div class="mtol-result">' +
      renderSketch(dowelArchetype(), keys) + renderDimensions(dims) + sourceLine(dims) +
      "</div>";
  } catch (e) { return '<div class="mtol-err">' + (e as Error).message + "</div>"; }
}

/* The "common fits" comparison table. ⚠ UNIT-AWARE since v0.9.8 — this was the loudest offender:
 * on an inch dowel page it printed `Ø6.35 mm` over `Upper µm / Lower µm / Limits mm`, which is what
 * Niv caught on `98381A534`. The whole point of the table is to be read against the tolerance
 * McMaster prints on that same page, and you cannot compare `0.0001"–0.0003"` with `6.356–6.365`. */
function iso286Quick(nominal: number, unit: "mm" | "in" = "mm"): string {
  const inch = unit === "in";
  const limits = (lo: number, hi: number): string => inch
    ? (lo / MM_PER_IN).toFixed(4) + "–" + (hi / MM_PER_IN).toFixed(4)
    : lo.toFixed(3) + "–" + hi.toFixed(3);
  const dev = (um: number): string => (inch ? umToIn(um) : fmtUm(um));

  const row = (label: string, r: { upper_um: number; lower_um: number; lower_mm: number; upper_mm: number }) =>
    "<tr><td>" + label + "</td><td>" + dev(r.upper_um) + "</td><td>" + dev(r.lower_um) +
    "</td><td>" + limits(r.lower_mm, r.upper_mm) + "</td></tr>";

  const rows = QUICK.map((c) => {
    try { return row(c, compute(nominal, c)); } catch { return ""; }
  }).join("");
  let hole = "";
  try { hole = row("H7 (hole)", compute(nominal, "H7")); } catch { /* ignore */ }

  const head = inch
    ? '<th>Class</th><th>Upper in</th><th>Lower in</th><th>Limits in</th>'
    : '<th>Class</th><th>Upper µm</th><th>Lower µm</th><th>Limits mm</th>';
  return '<table class="mtol-tbl"><thead><tr>' + head + "</tr></thead><tbody>" +
    rows + hole + "</tbody></table>";
}

/* ── McMaster's printed tolerance, parsed for COMPARISON against the engine ────────────────────
 *
 * ⭐⭐ ADDED 2026-08-09 (session 16) BY THE CATEGORY-PAGE ORACLE. Sweeping the whole
 * `dowel-pins-1~~` leaf — 270 rows — against this engine produced 133 exact agreements and THREE
 * disagreements: `91595A391`, `91595A400`, `91595A407`, all Ø4 mm, all citing `DIN 6325-m6`, all
 * printing `Dia. Tolerance 0 mm to 0.012 mm` where m6 at Ø4 is `+0.004 / +0.012`. (All three are
 * also Rockwell C58 with a shear rating where the other 15 pins in that diameter group are C52 and
 * unrated — they look like a different series carrying the same citation.)
 *
 * ⚠⚠ THE POINT IS NOT WHICH ONE IS RIGHT — it is that we had no way to notice. The §0b guard
 * defers to McMaster only when the class is ASSUMED. Here the class is read off the page, so we
 * skipped the guard and printed `4.004–4.012` on a page that says `4.000–4.012`: we contradicted
 * the page, in the panel's most confident voice, and said nothing about it.
 * ⇒ Same lesson as §0a-13 and the ASME B18.8.2 routing bug — a citation is evidence, not proof.
 * A page's own measured number outranks the class it names, because it is the more specific claim
 * about the SKU in front of the buyer. */
function decimalsOf(s: string): number {
  const i = s.indexOf(".");
  return i < 0 ? 0 : s.length - i - 1;
}

/* "0.002 mm to 0.008 mm" / "-0.0002" to 0"" -> DEVIATIONS in µm, plus the tightest epsilon the
 * page's own precision can justify. ⚠ McMaster prints deviations, not absolute limits. */
function parsePrintedDeviationsUm(v: string): { lo: number; hi: number; epsUm: number } | null {
  const mm = v.match(/(-?[\d.]+)\s*mm\s*to\s*(-?[\d.]+)\s*mm/i);
  const inch = mm ? null : v.match(/(-?[\d.]+)\s*"\s*to\s*(-?[\d.]+)\s*"/);
  const m = mm || inch;
  if (!m) return null;
  const scale = mm ? 1000 : 25400;              // mm->µm, in->µm
  const dec = Math.max(decimalsOf(m[1]!), decimalsOf(m[2]!));
  return {
    lo: parseFloat(m[1]!) * scale,
    hi: parseFloat(m[2]!) * scale,
    // Half the last printed digit: as tight as the page allows, never tighter.
    epsUm: 0.5 * Math.pow(10, -dec) * scale + 1e-6,
  };
}

export interface PrintedClash { pLo: number; pHi: number; cLo: number; cHi: number }

/* Null when they agree, when nothing is printed, or when the printed value can't be parsed —
 * an unparsable row must never masquerade as a disagreement. */
function printedClash(nominal: number, cls: string, printed: string): PrintedClash | null {
  const p = parsePrintedDeviationsUm(printed);
  if (!p) return null;
  let r;
  try { r = compute(nominal, cls); } catch { return null; }
  if (Math.abs(r.lower_um - p.lo) <= p.epsUm && Math.abs(r.upper_um - p.hi) <= p.epsUm) return null;
  return { pLo: p.lo, pHi: p.hi, cLo: r.lower_um, cHi: r.upper_um };
}

/* Single source of truth for the dowel fit class and whether we're guessing it.
 * `state.dowelClass` is only ever written by a user selection — mirrors effectiveThreadClass(). */
function effectiveDowelClass(): { cls: string; assumed: boolean; source: "user" | "page" | "default" } {
  if (state.dowelClass) return { cls: state.dowelClass, assumed: false, source: "user" };
  const detected = detectDowelClass();
  if (detected) return { cls: detected, assumed: false, source: "page" };
  return { cls: "m6", assumed: true, source: "default" };
}

/* ⚠ The v0.6.1 bug lived here. This branch used to render a computed fit from whatever was in the
 * dropdown, and the dropdown was hardcoded to m6 — with no check that the page gave any evidence
 * for that class. On 98105A077, a pin McMaster explicitly rates undersized/clearance, that produced
 * an *interference* fit. A wrong number is worse than no number: when the class is a guess AND
 * McMaster already prints its own tolerance, withhold and show McMaster's number instead. */
function iso286Section(nominal: number | null): string {
  return iso286SectionInner(nominal) + pullOutThreadSection() + pullOutBoreSection();
}

/* ⭐ THE BORE — Niv, 2026-09-16, on `97355A571`: *"the sketch is great but the bore length and it
 * tolerance missing."* McMaster prints `Thread Size` and nothing else about the tapped hole: not how
 * deep it is threaded, not how deep it is drilled, not how wide. DIN 7979 Table 1 gives all three.
 *
 * ⚠⚠ RENDERED AS ITS OWN TABLE, NOT THROUGH `renderDimensions()`, AND THAT IS THE POINT.
 * The dimensions table has Nominal / Tol / Limits columns, and NONE of these three dimensions has
 * limits: `t1` and `d3` are tabulated with no tolerance at all, and `t2` is a **minimum** with no
 * upper bound. Forcing them into that table would either print "+0 / +0" — which asserts a
 * zero-width tolerance, the strongest possible claim — or an em-dash that loses the word "minimum".
 * `t2 = 20` and `t2 ≥ 20` are different engineering statements and the panel must not blur them.
 * ⇒ Each value carries its own qualifier in its own cell, and the note says plainly that no
 * tolerance is quoted because the standard states none.
 * 📌 `nominalOnly` in `dimensions.ts` is the closest existing shape and was deliberately not reused:
 * it renders "— / nominal only", which is right for t1/d3 and WRONG for t2's minimum.
 *
 * ⛔ DIN 7979 ONLY, gated on the cited standard — ISO 8735 tabulates the same hole and DISAGREES
 * (t1 16 vs 12, t2 min 25 vs 20 at d1 = 16). The page cites DIN 7979D, so the DIN governs. This is
 * the same divergence that made v0.9.36 a regression; it is not theoretical. */
function pullOutBoreSection(): string {
  if (detectDowelLengthStandard() !== "din7979") return "";
  if (!detectIsPullOutDowel()) return "";
  const d1 = detectNominalMm();
  if (d1 == null) return "";
  const b = din7979Bore(d1);
  if (!b) return "";

  const row = (sym: string, label: string, value: string) =>
    "<tr><td class=\"mtol-callout\"></td><td>" + label +
    ' <span class="mtol-sym">' + symbolGlyph(sym) + "</span></td><td>" + value + "</td></tr>";

  return '<div class="mtol-section-title" style="margin-top:12px">Tapped hole — not on the page</div>' +
    '<table class="mtol-tbl mtol-dims">' +
    "<thead><tr><th></th><th>Dimension</th><th>DIN 7979 Table 1</th></tr></thead><tbody>" +
    row("d₃", "Drill diameter", b.drillDiaMm + " mm") +
    row("t₁", "Thread depth", b.threadDepthMm + " mm") +
    row("t₂", "Drilled depth", b.drilledDepthMinMm + " mm <b>min.</b>") +
    row("t₃", "Countersink", b.chamferMm + " mm") +
    "</tbody></table>" +
    '<div class="sub" style="margin-top:8px">DIN 7979 states no tolerance on these.</div>' +
    whyBlock("For a <b>Ø" + b.d1 + " mm</b> pin, DIN 7979 Table 1 " +
    "specifies a <b>" + esc(b.thread) + "</b> thread — which is what McMaster prints — and the four " +
    "dimensions above, which it does not. " +
    "⚠ <b>No tolerance is quoted because the standard states none:</b> <i>t₂</i> is given as a " +
    "minimum with no upper limit, and <i>t₁</i>, <i>d₃</i> and <i>t₃</i> carry no tolerance in the " +
    "table at all. Untoleranced dimensions fall to DIN 7168 medium, which this extension does not " +
    "hold. ⛔ These are <b>DIN 7979's</b> numbers: ISO 8735 tabulates the same hole and gives " +
    "different depths, and this page cites the DIN.");
}

/* 🔴 THE THREAD GAP, CLOSED — `pull-out-dowel-pins~~` / `vented-pull-out-dowel-pins~~`
 * (`tests/pullOutTriage.dom.test.ts`, session 20; wired session 23). Every row on both leaves
 * carries a `Thread Size` and cites a standard that tolerances it (ASME B18.8.2 or DIN 7979D), and
 * the panel never mentioned it — a C1 gap (a dimension nobody enumerated), not a C3 one (the
 * existing diameter/length answer is correct as far as it goes).
 *
 * ⭐ PURELY ADDITIVE, by construction: `detectPullOutThreadSize()` returns null for every dowel pin
 * that is not `End Type: Tapped`, which is every dowel-pin leaf already closed (undersized,
 * oversized, dowel-pins-1, partially-grooved, …) — so this appends nothing on any of them and
 * `iso286SectionInner()`'s existing output is byte-for-byte unchanged there. Rendered as its OWN
 * block below the diameter/length table rather than folded into the same `dims`/`keys`/sketch —
 * the dowel-pin archetype's sketch has no thread callout, and forcing one in risks the exact
 * drawing/table drift `calloutLetters()` exists to prevent.
 *
 * ⛔ SCOPE: pitch-diameter limits only, same limit as the rest of `thread.ts` — no major/minor
 * diameter, no 1A/1B classes. `defaultClass()` picks the dominant commercial fit (2A/6g external)
 * when the page cites no thread class, same convention the standalone thread family uses. */
function pullOutThreadSection(): string {
  const raw = detectPullOutThreadSize();
  if (!raw) return "";
  const parsed = parseThreadSize(raw);
  if (!parsed) {
    return '<div class="mtol-section-title" style="margin-top:12px">Thread — not on the page</div>' +
      '<div class="sub">This pin’s tapped hole is <b>' + esc(raw) + "</b>, but I couldn’t " +
      "parse that as a standard thread designation, so I’m not quoting a pitch-diameter " +
      "tolerance for it.</div>";
  }
  const role = "internal"; // a TAPPED hole is the internal (nut/hole) side of the thread.
  const cls = defaultClass(parsed.system, role);
  if (!isSupportedClass(cls)) return "";
  const r = lookupThread(raw, cls);
  if (!r) {
    return '<div class="mtol-section-title" style="margin-top:12px">Thread — not on the page</div>' +
      '<div class="sub">This pin’s tapped hole is <b>' + esc(raw) + "</b>, which is outside the " +
      "range I hold pitch-diameter limits for (" + esc(coverage(parsed.system)) + "). Not " +
      "extrapolating a number for it.</div>";
  }
  const unit = r.units;
  const dp = unit === "in" ? 4 : 3;
  const spec: DimensionSpec = {
    key: "thread-pd", callout: "", label: "Pitch diameter", symbol: "d₂", unit,
    dp, nominal: r.basic, max: r.max, min: r.min,
    upperUm: Math.round((r.max - r.basic) * (unit === "in" ? 25400 : 1000)),
    lowerUm: Math.round((r.min - r.basic) * (unit === "in" ? 25400 : 1000)),
    source: r.designation + " " + r.cls + " (" + r.source + ")",
  };
  return '<div class="mtol-section-title" style="margin-top:12px">Thread — not on the page</div>' +
    renderDimensions([spec], undefined, "This pin’s tapped hole is <b>" + esc(raw) +
    "</b>. McMaster prints the nominal size and omits the numbers, same as the diameter and length " +
    "above. Pitch-diameter limits shown are for class <b>" + esc(cls) + "</b> — the dominant " +
    "commercial internal-thread fit — since this page names no thread class of its own. " +
    "<b>Major/minor diameter limits are not sourced</b>, only pitch diameter, which is what the " +
    "class actually controls.");
}

/* 🔴 CLASS C, THE SERVE HALF (screenshot audit v0.9.24 §C follow-up) — round-head grooved drive stud.
 *
 * This is the sketch-archetype + head-tolerance feature that the immediate Class-C fix deferred. For a
 * pin McMaster files as grooved + rounded-head citing ASME B18.8.2, `groovedstud.ts` sources the head
 * diameter and head height LIMITS from the standard's Table 8.2.1-2 — the numbers McMaster prints only
 * as basic nominals. Rendered on the new `grooved-head-pin` archetype (a round head + grooved shank),
 * with the shank shown too (it corroborates McMaster's own printed band).
 *
 * ⭐⭐ THE LENGTH SHIPS FROM 2026-09-11 (v0.9.33), AND IT REPLACES A FALSE STATEMENT.
 * This function used to PRINT, to the user, on every stud page: *"ASME B18.8.2 states no length
 * tolerance for grooved products — its ±0.010″ is the plain-dowel clause and doesn't travel here."*
 * §8.5.2 of the standard says the opposite in one sentence, and we have owned the document since
 * session 16. See `pinLength.ts` → `asmeB1882GroovedLength()` for the clause and its second source.
 * ⇒ This is the `Mil. Spec.` class of defect, not a missing feature: the panel was not silent and
 * it was not cautious, it asserted something untrue ABOUT A DOCUMENT — the one error mode this
 * extension cannot afford, because its entire value is being right about standards.
 * ⚠ Length is still withheld when McMaster prints no length, or prints one in millimetres: a stud
 * page has never shown mm, and guessing the unit is the wrong move (same rule as the dowel path). */
function groovedStudSection(row: GroovedStudRow): string {
  const src = ASME_B1882_STUD_STANDARD;
  const round4 = (n: number): number => Math.round(n * 10000) / 10000;
  const headDiaBasic = round4((row.headDiaMaxIn + row.headDiaMinIn) / 2);
  const headHtBasic = round4((row.headHeightMaxIn + row.headHeightMinIn) / 2);
  const lengthIn = detectLengthInch();
  const len = lengthIn == null ? null : asmeB1882GroovedLength(lengthIn);
  /* 🔴 THE N1 RULE, MISSED AGAIN — and this is its THIRD occurrence (Niv, live, 2026-09-15).
   * This archetype shipped with positional `A/B/C/D` callouts while the rows beneath them were
   * head/shank DIAMETERS and a LENGTH. Niv, on the 0.9.33 screenshot: *"the letters are not suited
   * for the dimensions… length should be L…, same for diameter D for large d for small."*
   * That is the rule he already set on 2026-08-04 (see `calloutLabels()` in sketch.ts) — the
   * socket-head path has honoured it since v0.7.3 and the spring-pin path had to be fixed into it
   * on 2026-08-05 for the identical reason.
   * ⚠⚠ ALL THREE TIMES IT WAS FOUND BY LOOKING AT A LIVE PAGE, NEVER BY A TEST — because every
   * test asserts the key↔callout INVARIANT, which a positional "A" satisfies perfectly. A test can
   * only check that the drawing and the table agree; whether they agree on the RIGHT letter is a
   * question about the standard, and only a reader knows that. ⇒ When a new archetype is added,
   * wiring it to `calloutLabels()` is part of adding it, not a follow-up.
   *
   * ⚠ SYMBOLS ARE PER STANDARD, and here they are a DEPARTURE we are choosing knowingly.
   * ASME B18.8.2's own Table 8.2.1-2 figure labels these `A` (shank Ø), `O` (head Ø), `P` (head
   * height) and `L` (length). We ship `d / D / k / L` instead — Niv's call, 2026-09-15 — because
   * `O` is indistinguishable from a zero next to a column of decimals, and it is the vocabulary
   * McMaster's own vendors print for this part (globalfastener tabulates this very table as
   * `d / dk / k`). ⛔ `L` is kept EXACTLY as the standard has it, and it is not lowercased to `ℓ`:
   * B18.8.2 prints a capital L for this dimension on the figure the buyer will open. */
  const dims: DimensionSpec[] = [
    dimSpec("head-dia", "Head diameter", "in", 4, headDiaBasic, row.headDiaMinIn, row.headDiaMaxIn, src, "D"),
    dimSpec("head-height", "Head height", "in", 4, headHtBasic, row.headHeightMinIn, row.headHeightMaxIn, src, "k"),
    /* Shank: McMaster prints this band (basic to basic−0.002); shown so the drawing is complete and
     * the standard corroborates the page rather than adds to it. */
    dimSpec("body-dia", "Shank diameter", "in", 4, row.shankBasicIn, row.shankMinIn, row.shankBasicIn, src, "d"),
  ];
  /* Appended last so the TABLE ROW ORDER stays head → head → shank → length. (Callout identity no
   * longer depends on this position — it comes from the symbol — but row order still does.) */
  if (len) {
    dims.push(dimSpec("length", "Length", "in", 4, len.nominalIn, len.minIn, len.maxIn,
      ASME_B1882_GROOVED_STANDARD, "L"));
  }
  const keys = dims.map((d) => d.key);
  /* Same shape as the socket-head and hex-bolt paths: the standard's symbol IS the callout, and the
   * symbol is then dropped from the label so one dimension never carries two letters. `useSymbols`
   * detects the all-or-nothing fallback inside `calloutLabels()` — if it ever reverts to positional
   * letters, the label keeps its symbol so the row is still identified. */
  const symbols: Record<string, string> = {};
  for (const d of dims) if (d.symbol) symbols[d.key] = d.symbol;
  const L = calloutLabels("grooved-head-pin", keys, symbols);
  const useSymbols = keys.every((k) => L[k] === symbols[k]);
  const withCallouts = dims.map((d) => {
    const spec = { ...d, callout: L[d.key]! };
    if (useSymbols) delete (spec as { symbol?: string }).symbol;
    return spec;
  });
  return '<div class="mtol-result">' +
    '<div class="mtol-section-title">Head tolerances — not on the page</div>' +
    renderSketch("grooved-head-pin", keys, L) +
    renderDimensions(withCallouts, undefined, "This is a <b>round-head grooved drive stud</b> " +
    "(ASME B18.8.2, Stud No. " + row.stud + '). McMaster prints its head diameter and head height as ' +
    "single <b>basic</b> values (" + headDiaBasic.toFixed(3) + '" and ' + headHtBasic.toFixed(3) +
    '") and omits their tolerances — the limits above are the standard’s own (Table 8.2.1-2). ' +
    "The shank diameter, and the expanded over-groove diameter McMaster labels <b>Maximum</b>, are " +
    "already on the page." +
    (len
      ? " Length tolerance is <b>±" +
        len.plusMinusIn.toFixed(3) + '"</b> per <b>ASME B18.8.2 §8.5.2</b>, which states it for ' +
        "grooved pins and grooved drive studs — a flat constant, the same for every diameter and " +
        "every length. ⚠ The standard measures this length <b>from the end of the shank to the " +
        "bearing surface of the head</b> (§8.5.1), not over the dome. McMaster prints the nominal " +
        "only."
      : " ASME B18.8.2 §8.5.2 gives grooved drive studs a " +
        "length tolerance of ±0.010\", but this page doesn’t print a length in inches for me to " +
        "apply it to — so I’m not quoting a band.")) +
    "</div>";
}

function iso286SectionInner(nominal: number | null): string {
  const { cls, assumed, source } = effectiveDowelClass();
  const shown = detectShownTolerance();

  /* ⭐⭐ THE m6 DEFAULT IS A DOWEL-PIN CONVENTION AND DOES NOT TRAVEL. Added 2026-08-08 after Niv
   * asked which SUB-family of "dowel pins" had actually been closed — a question that exposed
   * this. `detectPartType()` also routes LINEAR SHAFTS here (the `shaft` name rule), and a
   * precision shaft is typically an `h` class: UNDERSIZED, a minus deviation. Assuming m6 on one
   * printed `+7 / +18 µm` at Ø12 where the truth is nearer `0 / −11`.
   * ⚠⚠ WRONG IN DIRECTION, not merely in magnitude — a clearance fit shown as interference. That
   * is §0b (the v0.6.1 bug) reappearing on the sub-family nobody had inventoried, and it slipped
   * the original guard because that guard only fires when McMaster PRINTS its own tolerance.
   * ⇒ No page evidence AND not a dowel pin ⇒ show no numbers; ask for the class. */
  if (assumed && !shown && !detectIsDowelPin()) {
    return '<div class="mtol-result"><div class="big">' + NO_SPEC + "Which fit class?</div>" +
      brief("No fit class on the page, and not a dowel pin — no m6 default.",
        "This page doesn’t cite an ISO 286 fit class, and " +
        "this isn’t a dowel pin — so I won’t apply the dowel default (<b>m6</b>) to it. " +
        "Precision shafts are usually an <b>h</b> class (undersized, a minus deviation), which points " +
        "the opposite way from m6: assuming it would turn a clearance fit into an interference one.") +
      '<div class="sub" style="margin-top:6px">Pick a <b>Fit class</b> above and I’ll compute the ' +
      "limits for this diameter.</div>" +
      lengthOnlySection(dowelLength()) + "</div>";
  }

  /* 🔴 CLASS A (screenshot audit v0.9.24) — a NON-PLAIN dowel is not the m6 article either. The
   * guard above catches things that are not dowel pins at all (linear shafts); this catches things
   * that ARE dowel pins by McMaster's `Pin Type` but are wood / plastic / knurled / barbed /
   * rounded-head — none of which the ISO 286 m6 default describes. See `detectNonPlainDowelReason()`.
   * Live on 97195A434 (wood/knurled), 98388A314 / 98388A329 (barbed): each fabricated an m6
   * tolerance and credited it to ISO 286-1, a standard the page never cites. ⛔ Gated on `!shown`,
   * so a grooved pin that DOES print its own tolerance still defers to McMaster below (guard 3). */
  const nonPlain = assumed ? detectNonPlainDowelReason() : null;
  if (assumed && !shown && nonPlain) {
    /* ⚠ Only append a length section when the length is genuinely QUOTABLE (a real, non-withheld
     * spec — e.g. a future grooved pin that cites a length standard). If the length has no standard
     * either, the message above already covers "nothing to quote," and appending `dowelLength()`'s
     * inch no-standard note would CONTRADICT it — that note ends "its diameter tolerance is on the
     * page above," which is false here, because we just withheld the diameter. */
    const len = dowelLength();
    const lengthPart = len.spec && !len.spec.withheld ? lengthOnlySection(len) : "";
    return '<div class="mtol-result"><div class="big">' + NO_SPEC + "No fit to quote</div>" +
      brief("<b>" + esc(nonPlain) + "</b> — not a plain dowel, so m6 doesn’t apply.",
        "This is <b>" + esc(nonPlain) + "</b>, not a plain " +
        "cylindrical dowel. The page cites no ISO 286 fit class and prints no tolerance of its own, and " +
        "the dowel default (<b>m6</b>) only describes a plain precision dowel — applying it here would " +
        "be a guess, credited to a standard this page doesn’t name.") +
      lengthPart + "</div>";
  }

  /* ⭐⭐ THE SAME BUG, ONE STEP FURTHER IN — the guard above gates the m6 default on "is this a
   * dowel pin?", and an UNDERSIZED dowel pin answers yes. m6 is a plus deviation; an undersized
   * pin is a minus one, so the default is wrong in DIRECTION on a part that passes every check
   * above. See detectNonStandardToleranceRating() for why the test is `!== Standard` rather than a
   * list of values: the `Undersized Dowel Pins` leaf is not captured yet, and an unseen value must
   * widen the withhold, not the guess. */
  const rating = assumed ? detectNonStandardToleranceRating() : null;
  if (assumed && !shown && rating) {
    return '<div class="mtol-result"><div class="big">' + NO_SPEC + "Which fit class?</div>" +
      brief("Rated <b>" + esc(rating) + "</b>, not Standard — no m6 default.",
        "McMaster rates this pin <b>" + esc(rating) +
        "</b>, not <b>Standard</b> — and the page cites no ISO 286 fit class and prints no tolerance " +
        "of its own. So I won’t apply the dowel default (<b>m6</b>) here. " +
        "m6 is a <b>plus</b> deviation (an interference fit). " +
        "A pin rated anything other than standard may well run <b>minus</b> — assuming m6 would show " +
        "a clearance pin as an interference one, which is the wrong direction, not just the wrong " +
        "size.") +
      '<div class="sub" style="margin-top:6px">Pick a <b>Fit class</b> above and I’ll compute the ' +
      "limits for this diameter.</div>" +
      lengthOnlySection(dowelLength()) + "</div>";
  }

  /* ⭐⭐⭐ FOURTH GUARD — THE MATERIAL, added 2026-08-30 while triaging `plastic-dowel-pins~~`.
   * The two guards above both ask whether the pin is a NON-STANDARD dowel. A plastic dowel pin
   * answers no to both — it is a dowel pin, and McMaster rates it `Standard`, truthfully — and m6
   * is still categorically wrong for it, because m6 is a hardened-steel fit class and this is a
   * moulded polymer. ⇒ The rating field cannot express this, so the guard reads the MATERIAL.
   * See detectNonMetallicMaterial() for the numbers and for why this is a latent hazard. */
  const nonMetal = assumed ? detectNonMetallicMaterial() : null;
  if (assumed && !shown && nonMetal) {
    return '<div class="mtol-result"><div class="big">' + NO_SPEC + "Which fit class?</div>" +
      brief("<b>" + esc(nonMetal) + "</b> pin — m6 is for hardened steel, so no default.",
        "This pin is <b>" + esc(nonMetal) +
        "</b>, and the page cites no ISO 286 fit class and prints no tolerance of its own. So I won’t " +
        "apply the dowel default (<b>m6</b>) here. " +
        "m6 is an ISO 286 class for a <b>hardened steel</b> " +
        "dowel. A moulded or machined non-metal pin is held to a manufacturing tolerance that is " +
        "typically an order of magnitude looser and symmetric about nominal — McMaster prints " +
        "<b>±0.005\"</b> on its plastic dowel pins, where m6 at Ø1/4\" would be about <b>±0.0002\"</b> " +
        "and plus-only. Assuming it would not be slightly wrong; it would be the wrong kind of " +
        "number.") +
      '<div class="sub" style="margin-top:6px">Pick a <b>Fit class</b> above and I’ll compute the ' +
      "limits for this diameter.</div>" +
      lengthOnlySection(dowelLength()) + "</div>";
  }

  /* 🔴 CLASS C (screenshot audit v0.9.24 §C) — a HEADED pin is not a plain cylindrical dowel, so it
   * must not reach the printed-dimension path below, which draws the plain-cylinder archetype and
   * shows a single "the pin diameter" nominal. On `98108A210` that nominal itself mis-parsed to
   * Ø0.236″ (6 mm), the head was dropped, and the picture was wrong. This guard fires on the head
   * REGARDLESS of `shown` — the defect is the picture, the missing head and the nominal, not the
   * tolerance band — and it sits AFTER the four `!shown` guards above, so a barbed/wood/knurled pin
   * that also lacks a printed tolerance keeps its Class-A message; only a pin whose disqualifier is
   * specifically its rounded/domed head (grooved-headed `98108A210`) is routed here. It draws NO
   * sketch and names the head's own printed dimensions instead of dropping them. */
  /* 🔴 CLASS C SERVE — a round-head grooved drive stud whose size ASME B18.8.2 tabulates: render the
   * head Ø/height limits it omits, on the grooved-head archetype. Sits before the generic headed
   * withhold so a stud we CAN source gets numbers, not just an honest "can't draw a plain cylinder."
   * A grooved round-head pin whose nominal isn't in the table (or a metric ISO 8746 one) falls
   * through to the withhold below. */
  if (detectIsGroovedRoundHeadStud()) {
    const inch = detectNominalInch();
    const row = inch != null ? lookupGroovedStudByNominalIn(inch) : null;
    if (row) return groovedStudSection(row);
  }

  const headed = detectHeadedPin();
  if (headed) {
    const dims: string[] = [];
    if (headed.dia) dims.push("head Ø <b>" + esc(headed.dia) + "</b>");
    if (headed.height) dims.push("head height <b>" + esc(headed.height) + "</b>");
    const headDimsSentence = dims.length
      ? " McMaster prints " + dims.join(" and ") + " on the page; this panel doesn’t draw or dimension the head yet."
      : " This panel doesn’t draw or dimension the head yet.";
    const diaSentence = shown
      ? " Its diameter tolerance (<b>" + esc(shown.value) + "</b>) is on the page above the groove data."
      : "";
    return '<div class="mtol-result"><div class="big">' + NO_SPEC + "Not a plain dowel</div>" +
      brief("A <b>" + esc(headed.head.toLowerCase()) + "-head</b> pin, not a plain dowel.",
        "This is a <b>" + esc(headed.head.toLowerCase()) +
        "-head</b> pin, not a plain cylindrical dowel — so I won’t draw one or quote a single shaft " +
        "diameter for it." + diaSentence + headDimsSentence) +
      lengthOnlySection(dowelLength(), false) + "</div>";
  }

  /* 🔴 SESSION 34 — everything below needs the pin's size; nothing above does (the grooved-stud
   * section sizes itself from the stud number). With no size on the page, withhold here rather than
   * at the top, or the guards above would lose their more specific messages. */
  if (nominal == null) return sizeNotFoundResult();

  /* ⭐ McMaster prints the diameter tolerance ⇒ render it as a DIMENSION, not as a sentence.
   * Same drawing and same table as the computed path — see printedDimsSection(). */
  if (assumed && shown) {
    return '<div class="mtol-result">' + printedDimsSection(nominal, shown.value) + "</div>";
  }

  /* ⭐⭐ THIRD GUARD — the page's own class contradicts the page's own printed tolerance.
   * See printedClash() for the three SKUs that produced this. McMaster's measured band wins: it is
   * the more specific claim about this SKU, and we cannot tell from the page which is in error. */
  const clash = shown ? printedClash(nominal, cls, shown.value) : null;
  if (clash && source === "page") {
    return '<div class="mtol-result"><div class="big">This page contradicts itself</div>' +
      brief("Its fit class and its printed tolerance disagree — showing McMaster’s.",
        "It cites <b>" + cls + "</b>, which at Ø" + nominal +
        " mm is <b>" + fmtUm(clash.cLo) + " / " + fmtUm(clash.cHi) + " µm</b> — but the same page prints " +
        "<b>" + shown!.label + ": " + shown!.value + "</b>. Those are different numbers. " +
        "I’m showing <b>McMaster’s</b>, because it is the " +
        "more specific claim about this part number. I can’t tell from this page alone which is the " +
        "error — if the fit class is what your drawing calls for, pick it above and I’ll compute it.") +
      lengthOnlySection(dowelLength()) + "</div>";
  }

  const clashBanner = clash
    ? '<div class="sub" style="color:#9a6a00;margin-bottom:6px">⚠ McMaster prints <b>' +
      shown!.value + "</b> for this pin, which is <b>not</b> " + cls + " at this diameter. " +
      "Showing your class as asked — the page’s own number disagrees.</div>"
    : "";

  const banner = source === "page"
    ? '<div class="sub" style="margin-bottom:6px">Class on page: <b>' + cls + "</b>.</div>"
    : source === "user"
      ? '<div class="sub" style="margin-bottom:6px">Your selection: <b>' + cls + "</b>.</div>"
      : '<div class="sub" style="color:#9a6a00;margin-bottom:6px">No fit class on this page — assuming <b>' + cls +
        "</b> (the common dowel-pin fit). Change it above if the drawing says otherwise.</div>";

  return iso286Result(nominal, cls, clashBanner + banner);
}

/* Point the fit-class dropdown at the effective class, adding the page's own class as an option
 * if it isn't one of the common ones. Preserves the user's choice. */
function syncDowelClasses(): void {
  const sel = $("mtol-class") as HTMLSelectElement | null;
  if (!sel) return;
  const { cls } = effectiveDowelClass();
  if (!Array.from(sel.options).some((o) => o.value === cls)) {
    const opt = document.createElement("option");
    opt.value = cls;
    opt.textContent = cls + (cls === cls.toUpperCase() ? " (hole)" : " (shaft)");
    sel.appendChild(opt);
  }
  sel.value = cls;
}

/* Threaded fasteners: ASME B1.1 / ISO 965 pitch-diameter limits.
 * Pitch diameter is the dimension the thread class actually controls, and the number
 * McMaster omits. Major/minor diameters and head dims are NOT shipped yet — we say so
 * rather than implying the panel covers every dimension. */
/* ⚠ Every caller of this is a FAILURE case — an unparsable size, or a class we hold no table for.
 * It therefore always carries the `no spec` badge (Niv's rule, 2026-08-09). */
function threadNote(msg: string, title = "Threaded fastener"): string {
  return noSpecResult(title, msg);
}

/* `served` is true only when the thread limits were actually computed — every other return is a
 * no-spec dead end, which still leads when there is nothing else to show (see `recompute()`). */
function threadResult(): { html: string; served: boolean } {
  const std = detectStandard();
  const stdTxt = std ? "This page cites <b>" + std + "</b> and omits the numeric thread tolerance. " : "";
  const sizeRaw = specValue("Thread Size");
  const parsed = parseThreadSize(sizeRaw);
  if (!parsed) {
    return { served: false, html: threadNote(stdTxt + (sizeRaw
      ? "I couldn’t read the thread designation “" + sizeRaw + "”. "
      : "I couldn’t find a “Thread Size” on this page. ") +
      "Covered: " + coverage("unified") + " and " + coverage("metric") + ". " +
      "Don’t apply the ISO 286 dowel-fit numbers to a threaded fastener.") };
  }

  const detectedCls = detectThreadClass();
  /* 🔴 Only a FASTENER gets an assumed class (2A/6g for a screw, 2B/6H for a nut). On a helical
   * insert, standoff, rod end or plunger we can't tell an internal thread from an external one, so
   * a female standoff was printed 2A EXTERNAL limits. Withhold unless the page states the class —
   * its letter then says which side the thread is on. (2026-10-18 family sweep.) */
  if (!detectedCls && !state.threadClass && !detectIsThreadedFastener()) {
    return { served: false, html: noSpecResult("Thread class not stated",
      stdTxt + "This part has a <b>" + parsed.label + "</b> thread, but the page doesn’t state its class, " +
      "and on a part that isn’t a screw, bolt or nut I can’t assume one — not even whether the thread " +
      "is external or internal. ⚠ I won’t guess: the limits would belong to a different thread.") };
  }
  const { cls, assumed } = effectiveThreadClass(parsed.system);
  const r = lookupThread(sizeRaw, cls);
  if (!r) {
    const unsupported = detectedCls && !isSupportedClass(detectedCls)
      ? "The page cites class <b>" + detectedCls + "</b>, which isn’t in the shipped data yet. "
      : "";
    return { served: false, html: threadNote(stdTxt + unsupported + "<b>" + parsed.label + "</b> isn’t in the tables I hold. " +
      "Covered: " + coverage(parsed.system) + ".") };
  }

  const dp = r.units === "in" ? 4 : 3;
  /* ⭐ Metric 6g/4g/6h external → major Ø; 6H internal → minor Ø (session 35). Inch and the other
   * classes stay pitch-only, and the closing sentence below says exactly which. */
  /* Session 43: inch 2A/3A external → major Ø too, for the sizes Engineers Edge confirms (thread.ts). */
  const extra = r.units === "mm" ? metricControlledDiameter(sizeRaw, cls) : unifiedControlledDiameter(sizeRaw, cls);
  const xu = r.units === "in" ? 25400 : 1000;
  const tolTxt = r.units === "in"
    ? r.tol.toFixed(4) + '" (' + Math.round(r.tol * 25400) + " µm)"
    : r.tol.toFixed(3) + " mm (" + Math.round(r.tol * 1000) + " µm)";
  const clsNote = assumed
    ? '<div class="sub" style="color:#9a6a00;margin-bottom:6px">No thread class on the page — assuming <b>' + cls +
      "</b> (the common commercial fit). Change it above if the drawing says otherwise.</div>"
    : '<div class="sub" style="margin-bottom:6px">Class on page: <b>' + cls + "</b> (" + r.role + " thread).</div>";

  return { served: true, html: '<div class="mtol-result">' + clsNote +
    '<div class="big">Pitch Ø ' + r.min.toFixed(dp) + "–" + r.max.toFixed(dp) + (r.units === "in" ? '"' : " mm") + "</div>" +
    /* 🐞 This line used to add "This is the dimension the class controls — and the number the page
     * leaves out." — true of the thread, but it sold pitch Ø as THE answer on parts bought by other
     * dimensions (tester, 2026-10-19: "pitch not relevant for this product"). Neutral now. */
    '<div class="sub">' + r.designation + " · class " + cls + " · basic pitch Ø " + r.basic.toFixed(dp) + "</div>" +
    renderDimensions([{
      key: "pitch-dia", callout: "", label: "Pitch diameter",
      ...(r.units === "in" && extra ? {} : { symbol: "Pitch Ø" }),
      unit: r.units, dp, nominal: r.basic, max: r.max, min: r.min,
      upperUm: Math.round((r.max - r.basic) * (r.units === "in" ? 25400 : 1000)),
      lowerUm: Math.round((r.min - r.basic) * (r.units === "in" ? 25400 : 1000)),
      source: r.source,
    }, ...(extra ? [{
      key: extra.kind === "major" ? "major-dia" : "minor-dia", callout: "",
      /* Inch pages letter their head tables with ASME's A/H/J/D/L, so the inch major Ø carries no
       * symbol — a "d" here would sit beside the head's "D" (one letter system per page). */
      label: extra.label, ...(r.units === "in" ? {} : { symbol: extra.symbol }), unit: r.units, dp,
      nominal: extra.basic, max: extra.max, min: extra.min,
      upperUm: Math.round((extra.max - extra.basic) * xu),
      lowerUm: Math.round((extra.min - extra.basic) * xu),
      source: extra.source,
    }] : [])]) +
    '<div class="sub" style="margin-top:8px">Tolerance width: ' + tolTxt + " · " + r.source + "</div>" +
    /* 🐞🐞🐞 THIS ONE STRING HAS NOW GONE STALE THREE TIMES, and each fix was scoped to the case
     * that motivated it — it is the single best example in the codebase of the §0a-13 lesson.
     *   1. D5 finding F4 (2026-08-03): `.mtol-note` said head dims "aren’t included yet" after
     *      v0.7.0 shipped them. Fixed — but only in `.mtol-note`.
     *   2. Found LIVE 2026-08-04: this second copy still denied head dims, directly above a head
     *      table. The guard test had checked only `.mtol-note`, so it was invisible. The test was
     *      widened to scan the whole panel.
     *   3. S5 (2026-08-05): it said head dims cover "socket head cap screws ONLY" — false the
     *      moment hex heads shipped, and again rendered directly beneath a hex head table. The
     *      widened test still only ever opened a SOCKET-HEAD page, so it could not see it.
     * ⇒ The guard now sweeps every head family (tests/attribution.dom.test.ts). ⚠ If you add a
     * third head family, add it to that sweep IN THE SAME CHANGE — that is the whole lesson. */
    '<div class="sub" style="margin-top:6px;color:#9a6a00">' + (extra
      ? (extra.kind === "major" ? "External major Ø" : "Internal minor Ø") + " is shown with the pitch Ø; "
        + (extra.kind === "major" ? "the minor Ø" : "the major Ø") + (r.units === "in"
          ? " isn’t included for inch threads yet."
          : " isn’t included, because ISO 965 and ASME B1.13M define it differently.")
      : "Pitch diameter only — major and minor Ø aren’t included for this thread.") + " Head dims are covered for socket head cap screws, external hex heads, " +
      "and flat, button and pan heads whose page cites a head standard I hold, and are shown above when the page is one.</div></div>" };
}

/* We have no data -> say so, never guess an ISO 286 fit that may not apply. */
/* ⭐⭐ EVERY SECTION-LEVEL DEAD END WEARS THE SAME BADGE — Niv, 2026-08-09:
 *   *"any page, any product, where there is no spec or relevant standard or we don't have the info
 *    to deliver, our message should be NO SPEC, or something nicer."*
 *
 * Before this there were six different ways of saying "nothing here": "Part not identified", "Inch
 * spring pin (X)", "No light-duty pin < 1.5 mm", a bare withheld row, and two bespoke sentences.
 * Each was accurate; together they gave the user nothing to recognise. ⇒ One badge, one shape.
 *
 * ⚠⚠ THE BADGE IS A LABEL, NOT A COLLAPSE OF THE REASONING. `reason` always says which kind of
 * nothing this is — no standard named · the standard tabulates no value here · size off its table ·
 * single-sourced and withheld · part not identified. Those distinctions cost this project six
 * sessions to get right and they stay.
 * ⚠ `action` is for the cases the USER can resolve (pick a part type, pick a fit class). A dead end
 * the user can walk out of is still a dead end, but it must say so. */
function noSpecResult(title: string, reason: string, action = ""): string {
  return '<div class="mtol-result"><div class="big">' + NO_SPEC + title + "</div>" +
    '<div class="sub" style="margin-top:6px">' + reason + "</div>" +
    (action ? '<div class="sub" style="margin-top:6px">' + action + "</div>" : "") +
    "</div>";
}

function sizeNotFoundResult(): string {
  return noSpecResult("Size not found on this page",
    "Every tolerance here depends on the part's nominal size, and I couldn't read one from this " +
    "page. ⚠ I won't assume a size: the numbers would belong to a different part.");
}

/* The thread-mode headline when no family section of ours renders (0.9.60). It names the family and
 * says in one line what the page gives us to work with. ⛔ No number of ours: `90278A334` (shoulder
 * screw) cites no standard and its head height and thread length match no ISO 7379 row, so any
 * standard's head tolerance would be a guess.
 * Session 43 (Niv): 0.9.60 also listed the `… Tolerance` rows McMaster prints ("McMaster already
 * prints these tolerances on this page"). That is the page read back to itself — the 2026-08-11 rule
 * says an echo is worse than no panel — so the list is gone; a page citing no standard gets the same
 * one line as every other no-standard family (`noStandardLine()`). */
function threadedFamilyHeadline(): string {
  const family = detectThreadedFamily();
  const std = detectStandard() || detectMilSpec();
  const cls = detectThreadClass();
  return noSpecResult(family + " dimensions — not covered yet",
    (!std
      ? noStandardLine(family.toLowerCase())
      : shoulderGapLine() ||
        "This page cites <b>" + esc(std) + "</b>, and I hold no " + family.toLowerCase() + " dimension table for it.") +
    whyBlock(cls
      ? "The thread class on the page (<b>" + cls + "</b>) fully specifies the thread; its gaging " +
        "limits are under Thread fit — advanced."
      : "The page states no thread class; Thread fit — advanced shows the gaging limits for the " +
        "assumed commercial class."));
}

function unknownResult(): string {
  const family = detectOutOfScopeFamily();
  if (family) {
    const std = detectStandard();
    const nonScrew = detectNonScrewThreadType();
    /* Session 43 (5972K242, ball bearing, no standard cited): the title already names the family,
     * so the one line says what is true of the page — see `noStandardLine()`. */
    const none = !std && !detectMilSpec();
    return noSpecResult(family + " — not covered yet",
      (none
        ? noStandardLine(family.toLowerCase())
        : "This looks like a " + family.toLowerCase() + (std ? " (<b>" + std + "</b>)" : "") + " — not covered yet.") +
      whyBlock((none ? "Its tolerances aren’t in this extension yet, so I add nothing to the page. "
        : "Its tolerances aren’t in this extension yet, so there is nothing I can quote for it. ") +
      (nonScrew
        ? "⚠ An " + nonScrew + " thread isn’t a Unified or metric screw thread, so the screw-thread tables don’t apply."
        : family === "Tool"
          ? "⚠ A thread tool has its own tolerances — the screw thread’s limits aren’t the tool’s."
          : "⚠ It isn’t a threaded fastener, so the screw-thread tables don’t apply.")));
  }
  return noSpecResult("Part not identified",
    "I couldn’t confidently match this page to a standard I hold data for, so there is nothing I " +
    "can quote for it. ⚠ I won’t guess an ISO 286 fit that might belong to a different part.",
    "If you know what it is, pick a <b>Part type</b> above (dowel/shaft, spring pin, coiled pin, " +
    "or screw/thread) and I’ll show that standard’s tolerance.");
}

/* Inch spring pins (ASME B18.8.2 / B18.8.4): different standard, data not included yet. */
function inchSpringGuard(std: string): string {
  return noSpecResult("Inch spring pin (" + std + ")",
    "This pin follows <b>" + std + "</b> (inch), whose tolerances differ from the ISO 8752 / " +
    "DIN 1481 metric data in this extension. That inch data isn’t included yet — so there is " +
    "nothing here I can quote without giving you a number from the wrong standard.");
}

/* ⭐ INCH SPRING PINS — ASME B18.8.2-2020, served from v0.9.50 (Niv, 2026-10-16). Before this,
 * every inch spring pin got `inchSpringGuard()`: correct (never the metric table), but empty.
 * ⚠ Only a page that cites B18.8.2 itself is served. B18.8.4 is a different document we do not
 * hold, so a page citing only it keeps the guard. */
function citesB1882(): boolean {
  return /ASME\s?B18\.8\.2\b/i.test(getSpecs()["Specifications Met"] || "");
}

function inchSpringResult(type: SpringType): string {
  const nominalIn = detectNominalInch();
  if (nominalIn == null) return sizeNotFoundResult();
  const typeLabel = type === "slotted" ? "slotted" : "coiled";
  /* Duty: coiled only. McMaster's own `Duty Rating` field first (the 95755A481 lesson), else
   * standard duty — said out loud, exactly as the metric coiled path does. */
  const fromField = type === "coiled" ? detectDutyRating() : null;
  const duty: InchCoiledDuty = fromField ?? "standard";
  const d = springDiameter(type, nominalIn, duty);
  const fmtIn = (x: number) => x.toFixed(3);
  /* Spring pins run in 64ths (5/64, 7/64, 9/64) — finer than the shared fraction list — so reduce
   * an exact 64th here before falling back to the decimal (0.039, 0.052 are decimal-only sizes). */
  const in64 = Math.round(nominalIn * 64);
  const g = (a: number, b: number): number => (b ? g(b, a % b) : a);
  const sizeTxt = inchFraction(nominalIn) ??
    (Math.abs(in64 - nominalIn * 64) < 1e-6 ? in64 / g(in64, 64) + "/" + 64 / g(in64, 64) : fmtIn(nominalIn));
  if (!d) {
    if (type === "coiled" && coiledSizeExists(nominalIn)) {
      return noSpecResult("No " + duty + "-duty coiled pin at " + sizeTxt + '"',
        "ASME B18.8.2 Table 9.4.4-2 lists this size, but not in <b>" + duty + " duty</b> — so it " +
        "states no diameter for this pin.");
    }
    return noSpecResult("Not a tabulated " + typeLabel + " pin size",
      "ASME B18.8.2 lists " + typeLabel + " spring pins in fixed sizes (" +
      (type === "slotted" ? '1/16" to 3/4"' : '1/32" to 3/4"') + "), and " +
      fmtIn(nominalIn) + '" is not one of them — so I’m not rounding it onto a neighbour.');
  }
  const od = dimSpec("free-od", "Free outside diameter", "in", 3, d.basic, d.min, d.max,
    ASME_SPRING_STANDARD, "A");
  const lengthIn = detectLengthInch();
  const len = lengthIn != null ? springLength(type, d.basic, lengthIn) : null;
  const lenSpec = len
    ? dimSpec("length", "Length", "in", inchDp(lengthIn!), len.nominalIn, len.minIn, len.maxIn,
        ASME_SPRING_STANDARD + " (length)", "L")
    : null;
  const dutyNote = type === "slotted"
    ? '<div class="sub" style="margin-bottom:6px">Standard on page: ASME B18.8.2 (slotted).</div>'
    : fromField
      ? '<div class="sub" style="margin-bottom:6px">Standard on page: ASME B18.8.2 (coiled, <b>' +
        fromField + "</b> duty — from the page’s Duty Rating).</div>"
      : '<div class="sub" style="color:#9a6a00;margin-bottom:6px">Standard on page: ASME B18.8.2 ' +
        "(coiled). Assuming <b>standard duty</b> — the page doesn’t give a duty. Heavy and light " +
        "duty differ by a few thousandths; confirm the duty on the page.</div>";
  const printedHole = specValue("For Hole Diameter");
  const holeTxt = printedHole
    ? '<div class="sub" style="margin-top:8px">Recommended hole: ' + esc(printedHole) +
      ' <span class="sub">(McMaster’s own figure for this pin)</span></div>'
    : "";
  const lenNote = len
    ? " Length tolerance is <b>±" + len.plusMinusIn.toFixed(3) + '"</b> (Table 9.4.2-1, ' +
      len.row + " pins, by length band). McMaster prints the nominal only."
    : "";
  /* Session 40 (Niv, 95755A404): no "Free Ø …" headline — row A says the same thing. */
  return '<div class="mtol-result">' + dutyNote +
    springDims(lenSpec ? [od, lenSpec] : [od]) + holeTxt +
    whyBlock("Max by GO ring gage, min per the standard's own method. Oversized on purpose so it " +
      "grips the hole." + lenNote) + "</div>";
}

/* ISO 13337 / DIN 7346 light duty. Free OD equals the heavy-duty table (verified against two
 * independent sources); the duties differ in wall thickness and shear, not in free OD. */
function lightResult(nominal: number): string {
  const b = lightBounds();
  if (nominal < b.min - 0.05) {
    return noSpecResult("No light-duty pin &lt; " + b.min + " mm",
      "ISO 13337 light-duty slotted pins start at " + b.min + " mm, so the standard states nothing " +
      "for Ø" + nominal + " mm.",
      "For that size use ISO 8752 heavy duty (from 1 mm) or a coiled pin (ISO 8750, from 0.8 mm).");
  }
  if (nominal > b.max + 0.05) {
    return noSpecResult("No light-duty pin &gt; " + b.max + " mm",
      "ISO 13337 light-duty slotted pins stop at " + b.max + " mm, so the standard states nothing " +
      "for Ø" + nominal + " mm.");
  }
  const r = lightLookup(nominal);
  if (!r) return '<div class="mtol-err">No ISO 13337 size near Ø' + nominal + " mm.</div>";
  let holeTxt = "";
  try { const h = compute(r.nominal, "H12"); holeTxt = "Ø" + r.nominal + " mm, H12 (" + h.lower_mm.toFixed(3) + "–" + h.upper_mm.toFixed(3) + " mm)"; }
  catch { holeTxt = "Ø" + r.nominal + " mm, H12"; }
  const nearNote = r.exact
    ? ""
    : ' <span class="sub">(nearest standard size to Ø' + nominal + " — note ISO 13337 has no 32 or 38 mm size)</span>";
  return '<div class="mtol-result">' +
    '<div class="sub" style="margin-bottom:6px">Standard on page: ' + LIGHT_STANDARD + ".</div>" +
    nearLine(nearNote) +
    springSection("d", r.nominal, r.dmin, r.dmax, LIGHT_STANDARD,
      withheldLength("ISO 13337 doesn't state a length tolerance in either source we have, and the "
        + "coiled-pin band must not be borrowed for a slotted pin.", "mm",
        "ISO 13337 states no length tolerance in my sources.")) +
    '<div class="sub" style="margin-top:8px">Recommended hole: ' + holeTxt + "</div>" +
    whyBlock("Oversized on purpose so it grips the hole. Light duty shares the heavy-duty free OD — the standards differ in " +
      "wall thickness and shear strength, not outside diameter.") + "</div>";
}

function springResult(nominal: number): string {
  const fam = detectSpringStandard();
  if (fam === "asme-inch") return citesB1882() ? inchSpringResult("slotted") : inchSpringGuard("ASME B18.8.4");
  if (fam === "light") return lightResult(nominal);
  const slottedMin = Math.min(...Object.keys(SLOTTED_TABLE).map(Number));
  if (nominal < slottedMin - 0.05) {
    return noSpecResult("No standard slotted pin &lt; " + slottedMin + " mm",
      "Slotted spring pins don’t go below " + slottedMin + " mm (ISO 8752 starts at 1 mm, " +
      "ISO 13337 at 2 mm), so no standard states a size for Ø" + nominal + " mm.",
      "Use a <b>coiled spring pin (ISO 8750, down to 0.8 mm)</b> — switch <b>Part type</b> to " +
      "“Coiled spring pin” above. Below 0.8 mm, a solid/precision dowel pin (ISO 286) or a custom pin.");
  }
  const r = slottedLookup(nominal);
  if (!r) return '<div class="mtol-err">No ISO 8752 size near Ø' + nominal + " mm.</div>";
  const famNote = fam === "heavy" ? "" : '<div class="sub" style="color:#9a6a00;margin-bottom:6px">Assuming ISO 8752 / DIN 1481 (heavy duty) — confirm the standard on the page.</div>';
  let holeTxt = "";
  try { const h = compute(r.nominal, "H12"); holeTxt = "Ø" + r.nominal + " mm, H12 (" + h.lower_mm.toFixed(3) + "–" + h.upper_mm.toFixed(3) + " mm)"; }
  catch { holeTxt = "Ø" + r.nominal + " mm, H12"; }
  const nearNote = r.exact ? "" : ' <span class="sub">(nearest standard size to Ø' + nominal + ")</span>";
  return '<div class="mtol-result">' + famNote +
    nearLine(nearNote) +
    springSection("d₂", r.nominal, r.d2min, r.d2max, "ISO 8752 / DIN 1481",
      withheldLength("ISO 8752 doesn't state a length tolerance in either source we have — the "
        + "amironic catalogue prints one on its ISO 8750 pages and none on its ISO 8752 pages.", "mm",
        "ISO 8752 states no length tolerance in my sources.")) +
    '<div class="sub" style="margin-top:8px">Recommended hole: ' + holeTxt + "</div>" +
    whyBlock("Oversized on purpose so it grips the hole.") + "</div>";
}

function coiledResult(nominal: number): string {
  const raw = detectCoiledStandard();
  if (raw === "asme-inch") return citesB1882() ? inchSpringResult("coiled") : inchSpringGuard("ASME B18.8.4");
  /* ⭐ When no ISO standard is cited, fall back to McMaster's OWN `Duty Rating` field before
   * assuming standard duty. `95755A481` prints `Duty Rating: Heavy` while we said "Assuming
   * ISO 8750 (STANDARD duty) — confirm the duty on the page": the page had already said it.
   * ⚠ A citation and a McMaster field are NOT equal evidence, so they stay distinguishable —
   * `known` remains false for the field path and the note below names where the duty came from. */
  const fromField = raw == null ? detectDutyRating() : null;
  const known = raw != null;
  const duty = (raw ?? fromField ?? "standard") as "standard" | "heavy" | "light";
  const b = coiledBounds(duty);
  const label = COILED_LABELS[duty];

  if (nominal < b.min - 0.05) {
    if (duty === "standard") {
      return noSpecResult("No standard coiled pin &lt; " + b.min + " mm",
        "Coiled spring pins (ISO 8750) don’t go below " + b.min + " mm, so there is no standard " +
        "spring pin at Ø" + nominal + " mm at all.",
        "Use a solid/precision dowel pin (ISO 286 — switch <b>Part type</b> to “Dowel / shaft”) " +
        "or a custom pin.");
    }
    return noSpecResult("No " + label + " &lt; " + b.min + " mm",
      label + " coiled pins start at " + b.min + " mm, so the standard states nothing for Ø" +
      nominal + " mm.",
      "Standard-duty ISO 8750 goes down to 0.8 mm — or use a solid dowel pin (ISO 286).");
  }
  if (nominal > b.max + 0.05) {
    /* 🐞 COPY FIX 2026-08-09, caught by LOOKING at the badged panel: this used to advise "use
     * standard duty (ISO 8750) or heavy duty (ISO 8748), both up to 20 mm" on EVERY duty — which on
     * a standard-duty pin at Ø30 is circular ("use the thing you are already using") and, worse,
     * implies a coiled pin exists at that size. Above 20 mm NO coiled duty has one.
     * ⚠ Only LIGHT duty has a lower ceiling than its siblings (8 mm vs 20), so it is the only case
     * where pointing at another duty is real advice. */
    const alt = duty === "light"
      ? "Standard duty (ISO 8750) and heavy duty (ISO 8748) both go up to 20 mm."
      : "No coiled spring pin of any duty is tabulated above 20 mm — use a solid/precision dowel " +
        "pin (ISO 286 — switch <b>Part type</b> to “Dowel / shaft”) or a custom pin.";
    return noSpecResult("No " + label + " &gt; " + b.max + " mm",
      label + " coiled pins stop at " + b.max + " mm, so the standard states nothing for Ø" +
      nominal + " mm.", alt);
  }

  const r = coiledLookup(nominal, duty);
  if (!r) return '<div class="mtol-err">No ' + label + " size near Ø" + nominal + " mm.</div>";
  const dutyNote = known
    ? '<div class="sub" style="margin-bottom:6px">Standard on page: ' + label + ".</div>"
    : fromField
      ? '<div class="sub" style="color:#9a6a00;margin-bottom:6px">This page doesn’t cite a coiled-pin ' +
        'standard, but its <b>Duty Rating</b> field says <b>' + fromField + "</b> — so these are " +
        label + " values. Confirm against the drawing.</div>"
      : '<div class="sub" style="color:#9a6a00;margin-bottom:6px">Assuming ' + label + " — confirm the duty on the page.</div>";
  /* 🔴🔴 COILED PINS DO NOT TAKE AN H12 HOLE. Fixed 2026-08-08 (§0a-31) after the regression oracle
   * caught us contradicting McMaster on its own page.
   *
   * This line used to compute `H12` exactly as the SLOTTED paths above still do. On BOTH Ø10
   * captures — `91612A323` (ISO 8748 heavy) and `91612A326` (ISO 8750 standard) — McMaster prints
   * `For Hole Diameter: 10.000 mm to 10.100 mm` where H12 gives 10.000–10.150. **We were 50 µm
   * wide, on the dimension the buyer actually drills.**
   * ⭐ The inch capture `95755A404` settles WHY it can never be an H class: its hole runs
   * `0.247"–0.256"`, i.e. it STRADDLES nominal. An H hole starts AT nominal by definition. The
   * coiled standards specify a bespoke per-size hole; H12 was borrowed from the slotted family,
   * where §0a-26 verified it against McMaster on `91611A079` and where it IS correct.
   * ⇒ §0a-13 inverted: a rule VERIFIED for one family, silently BORROWED by another.
   *
   * ⛔ WE DO NOT SUBSTITUTE OUR OWN NUMBER — SPIROL's table is not sourced yet, and one nominal
   * size seen twice is a finding, not a table. ⭐ And we need not: **McMaster PRINTS this field on
   * every coiled page seen so far**, so it is not in-gap. Quote the page, attributed to the page;
   * if it is ever absent, name what is missing rather than compute a wrong band. */
  const printedHole = specValue("For Hole Diameter");
  const holeTxt = printedHole
    ? printedHole + ' <span class="sub">(McMaster’s own figure for this pin)</span>'
    : "not stated on this page. ⚠ Coiled pins do <b>not</b> take an H12 hole — ISO 8750/8748 " +
      "specify a hole per pin size, and that table isn’t sourced here yet, so I’m not computing " +
      "one. Don’t reuse the slotted-pin H12 figure for a coiled pin.";
  const nearNote = r.exact ? "" : ' <span class="sub">(nearest standard size to Ø' + nominal + ")</span>";
  /* ⚠ The length band is sourced PER DUTY, not for "coiled pins" as a category — see pinLength.ts.
   * ⭐ 2026-08-05 (§0a-19): LIGHT was added here only because SPIROL's design guide carries a
   * duty-headed `LIGHT DUTY … ISO 8751` page of its own, plus Vogelsang's independent ISO 8751
   * table. All three duties are now sourced SEPARATELY — which is what this list was demanding.
   * 📌 The list stays explicit rather than becoming `duty != null`, so that adding a FOURTH duty
   * still requires finding a source for it rather than editing a comparison. */
  const LENGTH_SOURCED: readonly string[] = ["standard", "heavy", "light"];
  const len = LENGTH_SOURCED.includes(duty)
    ? coiledLength(duty, r.nominal)
    : {
        spec: withheldLength("No source we have states a length tolerance for " + label + "."),
        note: "",
      };
  return '<div class="mtol-result">' + dutyNote +
    nearLine(nearNote) +
    springSection("d₁", r.nominal, r.dmin, r.dmax, label, len.spec) +
    '<div class="sub" style="margin-top:8px">Recommended hole: ' + holeTxt + "</div>" +
    whyBlock("Oversized on purpose so it grips the hole." + len.note) + "</div>";
}

function currentMode(): PartType {
  if (state.mode !== "auto") return state.mode;
  return detectPartType();
}

/* ⭐ THE NOMINAL SIZE THE PANEL WORKS FROM.
 *
 * ⚠⚠ EXTRACTED 2026-08-10 (v0.9.16) AND IT IS NOT A TIDY-UP. The `Nominal Ø` input was removed with
 * the rest of the chrome, and `recompute()` used to read the size back OUT of that input — which
 * `buildPanel()` had seeded through a three-step fallback (metric nominal → inch screw nominal →
 * a hardcoded 6 mm). Re-deriving the size in `recompute()` reproduced only the first step, so every
 * inch screw page rendered "no nominal size found".
 * ⇒ One function, called by the only caller that remains. **A prefill chain that lived in the
 * renderer was load-bearing logic wearing a UI costume**, and deleting the UI is exactly when that
 * gets noticed. Caught by 16 failing screw-length tests, which is what they are for.
 * 📌 The `6` fallback is deliberately preserved: `threadResult()` reads `Thread Size` itself, so on
 * a thread page this value is not what is displayed — but the ISO 286 path does use it, and
 * returning null there would go silent rather than say something. */
/* 🔴 SESSION 34 — returns null when the page gives no size. It used to fall back to a hardcoded
 * 6 mm, and the panel then printed a full table for a 6 mm part the buyer is not looking at; since
 * v0.9.16 removed the Nominal Ø input nothing could correct it, and it had already shipped one wrong
 * number (§0a-25). Niv: withhold. `sizeNotFoundResult()` is rendered by `recompute()` for spring
 * pins and inside `iso286SectionInner()` for dowels — there, only AFTER the guards that need no
 * size, because grooved drive studs are sized by stud number and still serve. */
export function panelNominalMm(): number | null {
  let mm = detectNominalMm();
  const inchNom = detectScrewNominalInch();
  if (mm == null && inchNom != null) mm = inchNom * MM_PER_IN;
  if (mm == null) return null;
  /* 🐞 THE ROUNDING THAT USED TO LIVE HERE WAS A DISPLAY DECISION MADE IN THE WRONG PLACE — removed
   * 2026-08-11, on the `Oversized Dowel Pins` leaf.
   *
   * It returned `Math.round(mm * 1000) / 1000`, i.e. the nominal rounded to 3 decimals **in
   * millimetres**, and everything downstream — the ISO 286 lookup, the inch conversion, the printed
   * band — worked from that rounded figure. On a metric page you never see it, because 3 dp is also
   * what the metric column displays. **On an INCH page it is a round trip through the wrong unit:**
   * `1/16" → 1.5875 mm → rounded 1.588 → back to 0.0625196850…"`, off by 0.5 µm.
   * ⚠ Invisible at 4 dp (`0.0625`), which is why it survived; it surfaced the moment `inchDp()`
   * started showing 5 dp for the fractions that need it, printing `0.06252` for a 1/16" pin.
   * ⇒ **Store the measured value, round only when rendering.** `dp` on each `DimensionSpec` is where
   * that decision belongs and it already exists. Metric output is unchanged — `toFixed(3)` gives the
   * same string either way — and the ISO 286 lookup now sees the true size at a band boundary
   * instead of one nudged across it. */
  return mm;
}

function recompute(): void {
  const out = $("mtol-out");
  if (!out) return;
  const mm = panelNominalMm();

  const mode = currentMode();
  let pageSources: string | null = null;
  if (mm == null && (mode === "spring-slotted" || mode === "spring-coiled")) {
    out.innerHTML = sizeNotFoundResult();
  }
  else if (mode === "spring-slotted") { out.innerHTML = springResult(mm!); }
  else if (mode === "spring-coiled") { out.innerHTML = coiledResult(mm!); }
  else if (mode === "thread") {
    const parsed = parseThreadSize(specValue("Thread Size"));
    if (parsed) syncThreadClasses(parsed.system);
    // PLAN D1 — the reframe landing in the UI. When we can show the PHYSICAL dimensions, they
    // lead and pitch Ø collapses to an "advanced" block: the page already gives the buyer the
    // thread class, which fully specifies the thread, so pitch Ø is a gaging number for the
    // manufacturer.
    /* ⭐⭐ PITCH Ø NEVER LEADS — system-wide since 0.9.60 (a tester's reports, 2026-10-19). It used to
     * stay the headline whenever no family section rendered, "rather than hiding the only thing we
     * have" — so every standoff, shoulder screw, set/flat/button head screw and threaded rod opened
     * on a gaging number the buyer doesn't buy by. Now the family headline names the part, lists
     * what the page already prints with tolerances, and says plainly what we don't cover; pitch Ø
     * is still there, collapsed. The only thing that still leads unwrapped is a thread dead end
     * (no class, unreadable size): that is a reason, not a pitch number.
     * Guard: tests/pitchHeadline.dom.test.ts sweeps every thread-mode capture. */
    /* Exactly one of these can fire: `detectHeadStyle()` returns a single style, and the two
     * sections gate on disjoint values of it. Concatenating rather than branching keeps that
     * property visible — if both ever rendered, the page would show two head tables and the bug
     * would be obvious rather than silent. */
    const heads = socketCapSection() + hexBoltSection() + hexNutSection() + roundFlatHeadSection() +
      shoulderScrewSection() + setScrewSection() + heavyHexSection() + hexMachineScrewSection() + flangeScrewSection();
    pageSources = setScrewSources() ?? heavyHexSources() ?? hexMachineScrewSources() ?? flangeScrewSources() ?? pageSources;
    const fit = threadResult();
    const lead = heads || (fit.served ? threadedFamilyHeadline() : "");
    out.innerHTML = lead
      ? lead + '<details class="mtol-adv"><summary>Thread fit — advanced (pitch Ø)</summary>' +
        fit.html + "</details>"
      : fit.html;
  }
  else if (mode === "iso286") {
    out.innerHTML = iso286Section(mm);
  } else { // unknown: NO ISO 286 fallback
    // DIN 471/472 retaining rings and ISO 3547 bushes are served from their own modules; each returns null when it isn't its part.
    // ASME B18.21.1 split lock washers (session 43) the same way.
    const ring = retainingRingSection() ?? lockWasherSection() ?? plainWasherSection();
    pageSources = ring?.sources ?? null;
    out.innerHTML = ring?.html ?? bushingResult() ?? unknownResult();
  }
  setPageSources(pageSources);
  // Re-wire after every render: innerHTML replaces the nodes, so the previous listeners went
  // with them and nothing accumulates.
  wireSketch(out);
}

/* The Sources block's per-page line (session 42). With one, Sources opens on THIS part's provenance
 * and the full inventory folds under "Everything Tolerance Lens covers"; without one, the inventory
 * is shown directly, as it always was. Only ring pages pass one so far. */
function setPageSources(html: string | null): void {
  const page = $("mtol-page-src");
  const all = $("mtol-all-src") as HTMLDetailsElement | null;
  if (!page || !all) return;
  page.innerHTML = html ?? "";
  page.hidden = !html;
  all.open = !html;
  all.classList.toggle("mtol-all-src--bare", !html);
}

/* Single source of truth for which class is in effect, and whether we're guessing it.
 * `state.threadClass` is only ever written by the user picking from the dropdown — if the
 * dropdown sync wrote to it, an assumed class would masquerade as one read off the page. */
function effectiveThreadClass(system: "unified" | "metric"): { cls: string; assumed: boolean } {
  const opts = system === "unified" ? UNIFIED_CLASSES : METRIC_CLASSES;
  if (state.threadClass && opts.includes(state.threadClass)) return { cls: state.threadClass, assumed: false };
  const detected = detectThreadClass();
  if (detected && opts.includes(detected)) return { cls: detected, assumed: false };
  return { cls: defaultClass(system, detectThreadRole()), assumed: true };
}

/* Populate the thread-class dropdown for the detected system, preserving the user's choice. */
function syncThreadClasses(system: "unified" | "metric"): void {
  const sel = $("mtol-tclass") as HTMLSelectElement | null;
  if (!sel) return;
  const opts = system === "unified" ? UNIFIED_CLASSES : METRIC_CLASSES;
  if (sel.dataset["system"] !== system) {
    sel.dataset["system"] = system;
    sel.innerHTML = opts.map((c) => '<option value="' + c + '">' + c + "</option>").join("");
    if (state.threadClass && !opts.includes(state.threadClass)) state.threadClass = null;
  }
  sel.value = effectiveThreadClass(system).cls;
}

export function buildPanel(): void {
  if ($("mtol-panel")) return;
  /* 📌 The prefill chain that used to live here is now `panelNominalMm()` — see the note there for
   * why moving it mattered. `inchFraction()` and the class option lists went with the controls. */
  const panel = document.createElement("div");
  panel.id = "mtol-panel";
  /* ⚠⚠⚠ TRIMMED TO THE DRAWING AND THE TABLE — Niv, 2026-08-10 (v0.9.16), with a marked screenshot:
   *   *"we print too much information, i added to the folder a screen shot and marked the only area
   *    we should display, delete anything else."*
   *
   * REMOVED FROM THE RENDERED PANEL, and each was load-bearing for something once:
   *   · the two `mtol-detected` status lines ("McMaster already lists…", "Standard on page: X")
   *   · the **Part type** selector — the manual override for a misdetected page
   *   · the **Nominal Ø** input + unit selector — the panel now reads the detected size only
   *   · the **Fit class** selector — removal confirmed explicitly by Niv when told that the
   *     undersized guard's own copy says "Pick a Fit class above"
   *   · the **Thread class** selector — same class of control, for the thread family
   *   · `#mtol-quick`, the "Common dowel-pin fits @ Ø…" comparison table
   *   · `.mtol-note`, the values-from attribution footer
   *
   * ⚠⚠ CONSEQUENCES, RECORDED HERE BECAUSE THEY REACH BEYOND THE FAMILY IN CLOSURE:
   *   1. **A page we cannot compute for now offers the reader no action.** Copy that says "pick a
   *      fit class" is dead text — it is removed with the control, not left pointing at nothing.
   *   2. **The THREAD/HEX/SOCKET families lose their class override too.** They are unclosed, and
   *      this is a real behaviour change to them, not only to dowel pins.
   *   3. Attribution survives as ONE line built from each row's `source` — see `sourceLine()`.
   * 📌 `state.mode` / `state.dowelClass` / `state.threadClass` are kept: nothing writes them now,
   * but the resolution order that reads them (`effectiveDowelClass`) is what makes "assumed" vs
   * "read off the page" a distinction the guards depend on. Removing the fields would collapse it. */
  panel.innerHTML =
    '<div id="mtol-head"><b>Tolerance Lens</b><button id="mtol-close" title="Close">&times;</button></div>' +
    '<div id="mtol-body">' +
      '<div id="mtol-out"></div>' +
      /* ⚠ THIS LIST IS USER-FACING ATTRIBUTION — every shipped table must appear here, and every
       * claim about what is NOT covered must still be true. It went stale once: it was still
       * saying "head/socket dims aren't included yet" after v0.7.0 shipped them, and it named
       * none of the three tables added in v0.6.3–v0.7.0. Caught by the D5 provenance skim
       * (2026-08-03). If you add or remove a data table, edit this string in the same commit.
       *
       * ⭐ COLLAPSED, NOT DELETED — Niv, 2026-08-10, when the panel was trimmed to the drawing and
       * the table. It sits outside the marked area, so it is closed by default and the resting view
       * is exactly what he marked; one click still reaches it. **Attribution that no user can reach
       * is not attribution**, which is why "delete it" was not the answer here even though the
       * instruction was "delete anything else". `sourceLine()` handles the per-row credit; this
       * remains the inventory of everything the extension ships and everything it excludes. */
      '<details class="mtol-sources-details"><summary>Sources</summary>' +
      // Filled per page by `setPageSources()`; the inventory below folds away when it is.
      '<div id="mtol-page-src" class="mtol-page-src" hidden></div>' +
      '<details id="mtol-all-src" class="mtol-all-src mtol-all-src--bare" open>' +
      "<summary>Everything Tolerance Lens covers</summary>" +
      '<div class="mtol-note">Values from ISO 286-1 (fits, 0–500 mm), ISO 8752 / DIN 1481 (slotted spring pins, 1–50 mm), ' +
      "ISO 13337 / DIN 7346 (slotted spring pins, light duty, 2–50 mm), " +
      "ISO 8750/8748/8751 (coiled spring pins: standard 0.8–20, heavy 1.5–20, light 1.5–8 mm), " +
      "DIN 6325 and ISO 8734 (dowel-pin length, 3–100 mm), " +
      "ISO 2338 (dowel-pin length, 2–200 mm), " +
      "ISO 8744 (grooved-pin length, 8–120 mm), " +
      "DIN 7979 (pull-out dowel length js15, and tapped-hole drill Ø and depths, Ø6–80 mm), " +
      "ASME B18.8.2 (inch dowel-pin length ±0.010 in., and grooved pin/stud length §8.5.2, ±0.01 in.), " +
      "MIL-P-21143/2 and MS16555 (military dowel-pin length, ±0.010 in.), " +
      "ISO 8750, ISO 8748 and ISO 8751 (coiled spring-pin length, sourced per duty — standard and " +
      "heavy from 1 mm, light from 4 mm, none beyond 200 mm; slotted pins have no length " +
      "tolerance here), " +
      "ISO 4762 / DIN 912 (metric socket head cap screw head, socket and body dims, M1.6–M64), " +
      "ASME B18.3 (inch socket head cap screws: head, socket and body dims, #0–3 1/2, and length tolerance), " +
      "DIN 931-1:1987 (wrench size s and corner width e at M10, M12, M14 grade A and M22, on pages that cite DIN 931 and print DIN’s width), " +
      "ISO 4014 / ISO 4017 (metric hex bolt head and body dims, M1.6–M24 grade A, M1.6–M64 grade B except M7 — below M16 and above M27 from ISO 4014:1999, M5 from ISO 4014:2011; ISO 4017 heads checked equal against ISO 4017:2022), " +
      "ASME B18.2.1 (inch hex bolts 1/4–1 1/2 and hex cap screws 1/4–1 1/8: head and body dims, " +
      "plus length tolerance from 1/4 in. up — Table 5 for bolts, Table 13 for screws), " +
      "ISO 4759-1 (metric screw and hex length — grade A js15, grade B js17) and ASME B18.3.1M (metric screw length, M1.6–over M20), " +
      "ASME B18.8.2 (round-head grooved drive stud head Ø and height, Stud No. 0–16), " +
      "ASME B18.8.2 (inch slotted and coiled spring pins: free diameter, Tables 9.4.4-1 and 9.4.4-2, and length tolerance, Table 9.4.2-1), " +
      "DIN 934 (metric hex nut width across flats s and height m, M1.6–M36, on pages that cite DIN 934), " +
      "ISO 4032 (metric hex nut s and m, M1.6–M64, on pages that cite ISO 4032 — torqbolt, Engineers Edge and AMES agreeing; three cells where they don’t are withheld), " +
      "ASME B18.2.2 (inch regular hex nuts, 1/4–3 in: width across flats and thickness; jam, thick and heavy hex nuts are different tables and aren’t included), " +
      "ISO 7380-1 (metric socket button head Ø, height and hex socket s, M3–M16), DIN 7991 and ISO 10642 (metric socket countersunk head Ø and height, M3–M20, picked by the head the page prints; hex socket s for ISO 10642 only) — all three with length tolerance js15, " +
      "ISO 7045, ISO 14583 and ISO 1580 (metric cross-recess, hexalobular and slotted pan heads, M1.6–M10: head Ø and height, and length js15 to 50 mm — ISO 14583 to 60 mm), " +
      "ASME B18.3 (inch socket button and flat heads, #0–5/8 and #0–3/4: head Ø and height, hex socket J, and length tolerance — button heads to 2 in. long, flat heads to 6 in.), " +
      "ASME B18.6.3 (inch pan and 82° flat head machine screws, slotted and Phillips: head Ø and height, and length tolerance, para. 3.4; regular hex head machine screws, #2–1/2: width across flats, width across corners min and head height — CDE Fasteners, torqbolt and Jet Fitting agreeing, on pages whose printed width and height are the row’s — hex washer and large hex heads aren’t covered), " +
      "ASME B18.3 and ISO 7379 (socket shoulder screws, 1/8–2 in. and 6.5–25 mm: head Ø and height, thread length, and the inch shoulder length — only on pages that cite the standard and print its row’s dims), " +
      "countersink head angle on flat heads (ISO 10642 and DIN 7991 90°–92°, ASME B18.6.3 80°–82°, ASME B18.3 80°–84°), " +
      "ISO 3547-1 (metric PTFE-lined steel-backed wrapped bushes, series B: outside Ø to 140 mm, wall, H7 housing and pressed-in bore; shaft class per GGB DU / Permaglide), " +
      "ASME B1.1 (Unified thread pitch Ø, #0-80–1-1/2-18, classes 2A/3A/2B/3B) and ISO 965 (metric thread pitch Ø, M1.6–M39, 4g/6g/6h/4H/6H). " +
      "DIN 471 / DIN 472 normal-type retaining rings (3–100 mm shaft, 8–100 mm bore: ring thickness, free Ø, groove Ø, and groove width H13 — sizes where globalfastener, Westfield and Rotor Clip agree; heavy type: the groove width H13 band, on pages whose printed sizes are the DIN heavy-type row, with McMaster’s own bands for the rest; inch rings aren’t covered). " +
      "ASME B18.21.1 regular split lock washers (No. 2–3 in.: inside Ø, outside Ø max, mean section thickness min and section width min — sizes where AMES, AFT Fasteners and Conquest agree, on pages whose printed sizes are the regular row; high-collar and extra-duty washers aren’t covered). " +
      "ASME B18.21.1 Type B flat washers (narrow, regular and wide, No. 0–1 1/8 in.: inside Ø and outside Ø — AMES and CDE Fasteners agreeing, on pages whose printed ID and OD are the row’s basic sizes; Type A USS/SAE washers aren’t covered). " +
      "ASME B18.3 inch hex socket set screws (thread major Ø, hex socket J for the printed key, cup point Ø No. 0–2 in. where torqbolt, AFT Fasteners and fasten.it agree, and length tolerance to 6 in.; metric ISO 4026–4029 set screws aren’t covered). " +
      "ISO 4162 and ASME B18.2.3.4M metric hex flange screws (M5–M16: width across flats, width across corners min, flange Ø max and head height max — ISO 4162:1990 and AFT Fasteners, or torqbolt and Machinery’s Handbook, agreeing; wrenching height on B18.2.3.4M pages, length js15 on ISO 4162 pages; only on pages whose printed width, height and flange Ø are the row’s — DIN 6921 and inch IFI 111 flange heads aren’t covered), " +
      "ASME B18.2.1 heavy hex bolts and screws (1/2–3 in.:width across flats, and the heavy hex bolt’s head height — torqbolt and AFT Fasteners agreeing, on pages whose printed width is the heavy table’s), " +
      "Threads: pitch diameter, plus major Ø (external 6g/4g/6h) and minor Ø (internal 6H) on metric threads M1.6–M39; major Ø on inch external 2A/3A threads for the UNC and UNF sizes #0–1 1/2 where Engineers Edge confirms ASME B1.1’s formula; inch internal threads are pitch diameter only. " +
      "Head dims cover socket head cap screws, external hex heads, round-head grooved drive studs, and flat, button and pan heads on pages that cite one of the head standards above — low-profile, undercut and 100° flat heads, DIN 7985 and DIN 85 pan heads and washer heads follow different tables and are deliberately excluded; heavy hex and flange heads are served only from their own tables listed above. " +
      "A hex bolt and a hex cap screw are different products in ASME B18.2.1 with different head heights, so the page has to say which; DIN 931/933 and ISO 4014/4017 disagree on the wrench size at M10, M12, M14 and M22, and that’s withheld when only DIN is cited. " +
      "Screw length tolerance is chosen by the standard the page names: ISO 4759-1 grade A (js15) for ISO 4762 / DIN 912, ASME B18.3.1M for ASME — they disagree by up to about 3×, so it’s withheld when the page names neither. Thread length isn’t shown. " +
      "Auto-detection reads the page. ASME B18.8.4 spring pins aren’t covered.</div>" +
      "</details></details>" +
      /* ⭐ BETA FOOTER — ROADMAP R1 (release/CODE_CHANGES.md item 4). Outside `#mtol-out` on
       * purpose, so every panel state carries it: computed, withheld, "nothing to add", "size not
       * found" and "not identified" alike. Asserted per state in tests/betaFooter.dom.test.ts. */
      '<div class="mtol-beta">BETA · Verify critical tolerances against the standard before use.</div>' +
      /* Opens the popup's report form via background.ts (src/report.ts explains why the popup,
       * not the panel, sends it). Same every-state placement as the BETA line. */
      '<a id="mtol-report" class="mtol-report" href="#">Report this page</a>' +
    "</div>";
  document.body.appendChild(panel);

  ($("mtol-close") as HTMLElement).addEventListener("click", () => panel.remove());
  ($("mtol-report") as HTMLElement).addEventListener("click", (e) => {
    e.preventDefault();
    const link = e.currentTarget as HTMLElement;
    const fallback = () => { link.textContent = "To report, click the Tolerance Lens icon in your toolbar"; };
    try {
      chrome.runtime.sendMessage({ type: "MTOL_REPORT" })
        .then((r?: { ok?: boolean }) => { if (!r || !r.ok) fallback(); }, fallback);
    } catch { fallback(); }
  });
  recompute();

  // McMaster's SPA can render the spec table late; re-evaluate a few times until it's there.
  if (Object.keys(getSpecs()).length === 0) {
    let tries = 0;
    const retry = setInterval(() => {
      tries++;
      if (Object.keys(getSpecs()).length > 0 || tries > 6 || !$("mtol-panel")) clearInterval(retry);
      if ($("mtol-panel")) recompute();
    }, 500);
  }
}

export function buildLauncher(): void {
  if ($("mtol-launch")) return;
  const btn = document.createElement("button");
  btn.id = "mtol-launch";
  btn.textContent = "◎ Tolerances";
  btn.addEventListener("click", () => {
    const p = $("mtol-panel");
    if (p) p.remove(); else buildPanel();
  });
  document.body.appendChild(btn);
}

export function removeUI(): void {
  $("mtol-panel")?.remove();
  $("mtol-launch")?.remove();
}

/* Called on SPA navigation. Clears the class choices too — a class the user picked for one part
 * must not silently carry over and be reported as this part's class. */
export function resetMode(): void {
  state.mode = "auto";
  state.threadClass = null;
  state.dowelClass = null;
}
