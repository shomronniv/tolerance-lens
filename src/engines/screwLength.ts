/*
 * SCREW / BOLT length tolerance tables — ASME B18.3, B18.3.1M and B18.2.1.
 * (Named for socket head cap screws, which it covered first; it now hosts the hex family too.)
 *
 * ⭐ A FOURTH SHAPE of length tolerance, and the reason this is a separate module from
 * `pinLength.ts` rather than another band table inside it. The pin families gave us three shapes:
 *   - an ISO 286 class      — DIN 6325 = js14          (computed by src/engines/iso286.ts)
 *   - a banded symmetric ±  — ISO 8734                 (src/engines/pinLength.ts)
 *   - a flat constant       — ASME B18.8.2 ±0.010"     (not sourced to shipping standard yet)
 * Screws add:
 *   - a **2-D table**, keyed on BOTH nominal diameter AND nominal length, and on the inch side
 *     **unilateral NEGATIVE** — `0 to −x`. A screw may be short; it may never be long.
 *   - and a **fifth**, at the bottom of this file: bilateral **ASYMMETRIC** `+a / −b`, where a hex
 *     BOLT may run long and a hex CAP SCREW may not (ASME B18.2.1 Tables 5 and 13).
 * ⭐ Keeping all of them in one file is deliberate: the shapes differ more than the numbers do, and
 * that is only visible when they sit side by side. Each interface encodes its own sign convention,
 * so a caller cannot render one family's numbers with another's assumptions.
 *
 * `pinLength.ts`'s shape cannot host this: its band lookup takes only a length and returns a
 * symmetric ±. Bolting a diameter axis and a sign convention onto it would make the pin path
 * carry parameters it has no use for, and the pin path is live-verified — so this is new code.
 *
 * 📌 WHY UNILATERAL NEGATIVE MATTERS, and it is not cosmetic: a symmetric reading of these numbers
 * would claim a 1" screw may be 1.03" long. It may not. The `max` returned here is ALWAYS the
 * nominal. Anything that renders these as `nominal ± tol` is a bug.
 *
 * ── ASME B18.3 (inch) — DOUBLE-SOURCED, 15/15 populated cells, 0 disagreements ────────────────
 *  1. boltport.com/standards/asme-b18.3/hexagon-socket-head-cap-screws/
 *  2. Unbrako "Socket Products Engineering Guide" — unbrako.com/images/downloads/engguide.pdf
 *
 * ⭐ The two sources print the table TRANSPOSED relative to each other — Boltport's rows are
 * length and its columns are diameter, Unbrako's are the other way round — and they still agree
 * on every populated cell. That is a materially stronger check than two copies of one layout: a
 * shared upstream transcription would have shared the orientation too, so agreement across a
 * transposition is evidence the two really did read the standard independently. (Compare the
 * §0a-8 extraction bug, where a mechanical diff of two sources happily compared two copies of the
 * SAME parser mistake and reported "0 disagreements".)
 *
 * ⚠ THE METRIC TABLE IS NOT HERE, DELIBERATELY. ISO 4762 delegates its length tolerance to
 * ISO 4759-1 product grade A, and our only source for that table is Unbrako — SINGLE-sourced, so
 * it must not ship, exactly as ISO 2338 length is named-and-withheld. Do not "just add" it.
 * 🐞 And do not source it carelessly if you go looking: the Unbrako guide contains FOUR different
 * metric length-tolerance tables and three are a DIFFERENT screw (one is ANSI B18.3.4M button
 * head). They look nearly identical. Match on the family note, never on proximity in the PDF.
 *
 * Values only — the standard's table LAYOUT is not reproduced (MEMORY.md §8).
 */

export interface ScrewLengthTolerance {
  /** Nominal length as given, inches. */
  nominal: number;
  /** Always equals `nominal`: the tolerance is unilateral negative, so a screw is never long. */
  max: number;
  min: number;
  /** The negative allowance as a POSITIVE magnitude, inches — 0.03 means "0 to −0.03". */
  minus: number;
  standard: string;
}

export const ASME_B18_3_LENGTH_STANDARD = "ASME B18.3 (length)";

/* Upper bound of each nominal-DIAMETER band (inclusive), inches.
 *
 * The standard states these as size ranges — "#0 thru 3/8 incl", "7/16 thru 3/4 incl",
 * "7/8 thru 1 1/2 incl", "over 1 1/2". Comparing decimal nominals against the band edges
 * reproduces those size ranges exactly (3/8 = 0.375, 7/16 = 0.4375, 3/4 = 0.75, 7/8 = 0.875,
 * 1 1/2 = 1.5), which is asserted in tests rather than assumed — the numbered sizes are the risk,
 * and #0..#12 all fall well inside the first band. */
const DIA_BANDS: readonly number[] = [0.375, 0.75, 1.5, Infinity];

/* Upper bound of each nominal-LENGTH band (inclusive), inches.
 * "up to 1", "over 1 to 2 1/2", "over 2 1/2 to 6", "over 6" — the last is open-ended in the
 * standard, so unlike ISO 8734's 100 mm ceiling there is no upper cutoff to withhold beyond. */
const LEN_BANDS: readonly number[] = [1, 2.5, 6, Infinity];

/* [diameter band][length band] -> negative allowance, inches. null = not tabulated.
 *
 * ⭐ THE ONE null IS CONFIRMED BLANK, NOT LOST IN EXTRACTION. A screw over 1 1/2" diameter and
 * 1" or shorter is not tabulated by either source: Boltport renders that cell as "..." and
 * Unbrako prints nothing there. Two sources with DIFFERENT layouts both leaving the same cell
 * empty is why we can tell "the standard omits this" from "our parser dropped it".
 * ⇒ Return null. Do NOT interpolate it from its neighbours. */
const TABLE: ReadonlyArray<ReadonlyArray<number | null>> = [
  /* #0 thru 3/8   */ [0.03, 0.04, 0.06, 0.12],
  /* 7/16 thru 3/4 */ [0.03, 0.06, 0.08, 0.12],
  /* 7/8 thru 1½   */ [0.05, 0.10, 0.14, 0.20],
  /* over 1½       */ [null, 0.18, 0.20, 0.24],
];

function bandIndex(value: number, bands: readonly number[]): number {
  for (let i = 0; i < bands.length; i++) if (value <= bands[i]!) return i;
  return -1;
}

/*
 * Length tolerance for an inch socket head cap screw.
 *
 * @param nominalDiaInch basic screw diameter, inches (0.19 for #10, 0.25 for 1/4, …)
 * @param lengthInch     nominal length, inches
 *
 * Returns null for a non-positive or non-finite input, and for the one untabulated cell. Null
 * means "say nothing" — the panel must not fall back to a neighbouring cell, for the same reason
 * `socketcap.lookup()` refuses a nearest-size fallback: the buyer cuts metal to these numbers.
 */
export function asmeB183Length(
  nominalDiaInch: number,
  lengthInch: number,
): ScrewLengthTolerance | null {
  if (!isFinite(nominalDiaInch) || !isFinite(lengthInch)) return null;
  if (nominalDiaInch <= 0 || lengthInch <= 0) return null;

  const d = bandIndex(nominalDiaInch, DIA_BANDS);
  const l = bandIndex(lengthInch, LEN_BANDS);
  if (d < 0 || l < 0) return null;

  const minus = TABLE[d]![l];
  if (minus == null) return null;

  return {
    nominal: lengthInch,
    max: lengthInch,
    min: lengthInch - minus,
    minus,
    standard: ASME_B18_3_LENGTH_STANDARD,
  };
}

/* ── METRIC: ASME B18.3.1M length tolerance ────────────────────────────────────────────────────
 *
 * ⚠⚠ READ THIS BEFORE TOUCHING ANYTHING HERE. This table is **ASME B18.3.1M**, and it is NOT the
 * ISO 4762 rule. Session 7 shipped it as "ISO 4762" on a mis-read and session 8's sourcing pass
 * caught it: the Unbrako page footer says `PER ASME/ANSI B18.3.1M-1986`, while the
 * *"Material: ASTM A574M, DIN EN ISO 4762"* line that was anchored on is a **material note**.
 * ⭐ THE PITFALL, GENERALISED (SOURCING_ISO4759.md §1): the old rule was "match on the explicit
 * family note, never on proximity" — it was FOLLOWED and still gave the wrong answer, because the
 * family note named the wrong thing. **Match on the page's governing-standard footer/title, and
 * treat "Material:" / "Applicable or Similar Specification:" lines as cross-references.**
 *
 * ⚠ The ISO 4762 side is NOT a table and is deliberately absent from this module: ISO 4759-1
 * product grade A is **`js15`**, a pure ISO 286 class depending on LENGTH ONLY, so `iso286.ts`
 * computes it directly (verified: l=12 → ±0.35, l=40 → ±0.50, l=150 → ±0.80, matching
 * SOURCING_ISO4759.md §3 exactly). Adding a metric js15 lookup table here would be a second,
 * driftable copy of numbers the engine already derives.
 *
 * ── DOUBLE-SOURCED, 14/14 populated cells + the blank, 0 disagreements ───────────────────────
 *  1. Unbrako "Socket Products Engineering Guide", guide p.39 — footer `ASME/ANSI B18.3.1M-1986`
 *  2. boltport.com/standards/asme-b18.3.1m/ — "The tolerance on length shall be bilateral"
 * ⚠ Unlike the inch table above, these two share the standard's own orientation, so agreement is
 * weaker evidence than the inch table's transposed agreement. ⭐ The positive signal here is that
 * they render the EMPTY cell with different glyphs (Unbrako `–`, Boltport `...`) and Boltport
 * carries its own typos absent from Unbrako — so they are independent transcriptions, not copies.
 *
 * ⚠ BILATERAL, unlike the inch table's unilateral-negative. A metric screw MAY run long. Do not
 * reuse ScrewLengthTolerance here — its contract is `max === nominal`, which would be a lie.
 */
export interface SymmetricLengthTolerance {
  nominal: number;
  min: number;
  max: number;
  /** The symmetric half-width, mm. */
  plusMinus: number;
  standard: string;
}

export const ASME_B18_3_1M_LENGTH_STANDARD = "ASME B18.3.1M (length)";
export const ISO_4759_1_LENGTH_STANDARD = "ISO 4759-1 grade A (length js15)";

/** Upper bound of each nominal-DIAMETER band (inclusive), mm: M1.6–M10, M12–M20, over M20. */
const DIA_BANDS_MM: readonly number[] = [10, 20, Infinity];

/** Upper bound of each nominal-LENGTH band (inclusive), mm. The last is open-ended. */
const LEN_BANDS_MM: readonly number[] = [16, 50, 120, 200, Infinity];

/* [diameter band][length band] -> symmetric ±, mm. null = not tabulated.
 * ⭐ The one null (over M20 x up to 16 mm) is CONFIRMED BLANK IN BOTH SOURCES, with different
 * glyphs, so it is the standard omitting a combination rather than an extraction loss — the same
 * test that validated the inch table's blank. Return null; do NOT interpolate from neighbours.
 * (A screw over M20 that is 16 mm or shorter is barely a screw; the standard simply stops.) */
const TABLE_MM: ReadonlyArray<ReadonlyArray<number | null>> = [
  /* M1.6–M10 */ [0.3, 0.4, 0.7, 1.0, 2.0],
  /* M12–M20  */ [0.3, 0.4, 1.0, 1.5, 2.5],
  /* over M20 */ [null, 0.7, 1.5, 2.0, 3.0],
];

/*
 * Length tolerance for a METRIC socket head cap screw sold to ASME B18.3.1M.
 *
 * @param nominalDiaMm basic thread diameter, mm (5 for M5, 12 for M12, …)
 * @param lengthMm     nominal length, mm
 *
 * Returns null for non-positive/non-finite input and for the one untabulated cell — "say nothing"
 * rather than fall back to a neighbour, for the same reason `socketcap.lookup()` refuses a
 * nearest-size fallback: the buyer cuts metal to these numbers.
 */
export function asmeB1831mLength(
  nominalDiaMm: number,
  lengthMm: number,
): SymmetricLengthTolerance | null {
  if (!isFinite(nominalDiaMm) || !isFinite(lengthMm)) return null;
  if (nominalDiaMm <= 0 || lengthMm <= 0) return null;

  const d = bandIndex(nominalDiaMm, DIA_BANDS_MM);
  const l = bandIndex(lengthMm, LEN_BANDS_MM);
  if (d < 0 || l < 0) return null;

  const pm = TABLE_MM[d]![l];
  if (pm == null) return null;

  return {
    nominal: lengthMm,
    min: lengthMm - pm,
    max: lengthMm + pm,
    plusMinus: pm,
    standard: ASME_B18_3_1M_LENGTH_STANDARD,
  };
}

/* ── ASME B18.2.1 (inch) — HEX BOLT / HEX CAP SCREW LENGTH ────────────────────────────────────
 *
 * ⭐ A FIFTH SHAPE: **bilateral ASYMMETRIC** — `+a / −b` with a ≠ b. The module's other three are
 * unilateral-negative (B18.3), symmetric ± (B18.3.1M) and, on the pin side, banded ±. None can
 * host this: `ScrewLengthTolerance` promises `max === nominal` and `SymmetricLengthTolerance`
 * promises a single half-width, and both promises would be lies for a hex bolt.
 *
 * ⚠⚠ **TRAP 1 AGAIN, IN THE LENGTH DIMENSION.** Bolts and screws share their LOWER deviations
 * exactly and differ in the UPPER: a screw is `+0.00` at every size and length, a bolt runs
 * `+0.02` to `+0.24`. So a hex bolt may legitimately run LONG and a hex cap screw may not.
 * ⇒ The caller MUST resolve the product first (`resolveInchProductByHeadHeight()`) and withhold
 * when it cannot. Defaulting to either one is a wrong number in the direction that matters —
 * which is the whole reason that resolver was built (§0a-17).
 *
 * ⛔ **THE TWO TABLES ARE ENCODED SEPARATELY AND MUST NOT BE MERGED**, even though one is
 * derivable from the other today. This is the ISO 2338 / ISO 8734 decision repeated: those two
 * also had identical band values and were deliberately kept apart, with a test pinning the
 * difference, so that a future edition changing one cannot silently change the other. The shared
 * lower deviations are asserted by a TEST rather than expressed as code sharing.
 *
 * ── DOUBLE-SOURCED — 54/54 populated cells + 6 blanks, 0 disagreements ───────────────────────
 *  1. ASME B18.2.1-2010, Tables 5 (§3.6, bolts) and 13 (§4.8, screws) — text-layer PDF
 *  2. ASME B18.2.1-2012 (revision of 2010), same two tables — an OCR'd scan of a different copy
 * ⭐ The two extraction PATHS are fundamentally different — an embedded text layer read through
 * pdfjs, versus optical character recognition of a scan — so they cannot share a transcription
 * bug. That is the independence signal §0a-8 warned was missing when a mechanical diff happily
 * compared two copies of the SAME parser mistake and reported "0 disagreements".
 * 📌 The 2012 edition leaves both tables UNCHANGED from 2010; the revision touched other clauses.
 *
 * Values only — the standard's table LAYOUT is not reproduced (MEMORY.md §8).
 */
export interface AsymmetricLengthTolerance {
  nominal: number;
  min: number;
  max: number;
  /** Upper deviation as a POSITIVE magnitude, inches. Always 0 for a cap screw. */
  plus: number;
  /** Lower deviation as a POSITIVE magnitude, inches — 0.03 means "−0.03". */
  minus: number;
  standard: string;
}

export type HexLengthProduct = "hex-bolt" | "hex-cap-screw";

export const ASME_B18_2_1_BOLT_LENGTH_STANDARD = "ASME B18.2.1 Table 5 (bolt length)";
export const ASME_B18_2_1_SCREW_LENGTH_STANDARD = "ASME B18.2.1 Table 13 (screw length)";

/* Upper bound of each nominal-DIAMETER band (inclusive), inches. The standard's own six columns:
 * "1/4 to 3/8", "7/16 and 1/2", "9/16 to 3/4", "7/8 and 1", "1 1/8 to 1 1/2", "Over 1 1/2". */
const HEX_DIA_BANDS: readonly number[] = [0.375, 0.5, 0.75, 1.0, 1.5, Infinity];

/* ⚠⚠ THE FLOOR IS LOAD-BEARING AND HAS NO EQUIVALENT IN THE B18.3 TABLE ABOVE.
 * B18.3's smallest diameter band is "#0 thru 3/8", which starts below every size it will ever be
 * asked about, so its `bandIndex` needs no floor. **B18.2.1's smallest band starts at 1/4"** — the
 * standard tabulates no hex fastener below it. Without this guard `bandIndex` would place a #10
 * (0.19") in the "1/4 to 3/8" band and return a confident, wrong number for a size the standard
 * does not cover. Compared with a small epsilon so a decimal 0.2500 from the page still enters. */
const HEX_DIA_FLOOR = 0.25;

/* Upper bound of each nominal-LENGTH band (inclusive), inches: "up to 1", "over 1 to 2 1/2",
 * "over 2 1/2 to 4", "over 4 to 6", "longer than 6". The last is open-ended in the standard, so
 * there is no upper cutoff to withhold beyond. */
const HEX_LEN_BANDS: readonly number[] = [1, 2.5, 4, 6, Infinity];

/* [diameter band][length band] -> [plus, minus] inches, or null where not tabulated.
 *
 * ⭐ THE SIX nulls ARE CONFIRMED BLANK, NOT LOST IN EXTRACTION. The "up to 1 in." row stops after
 * the third size column in BOTH tables and BOTH editions — the 2010 text layer renders the gap as
 * ". . ." and the 2012 scan as "…"/"···". Different glyphs from different extraction paths in the
 * same six cells is how we tell "the standard omits this" from "our parser dropped it".
 * ⇒ Return null. Do NOT interpolate from neighbours. (A 7/8" or larger hex fastener 1" or shorter
 * is barely a fastener; the standard simply stops.) */
const HEX_BOLT_TABLE: ReadonlyArray<ReadonlyArray<readonly [number, number] | null>> = [
  /* 1/4 – 3/8     */ [[0.02, 0.03], [0.02, 0.04], [0.04, 0.06], [0.06, 0.10], [0.10, 0.18]],
  /* 7/16 & 1/2    */ [[0.02, 0.03], [0.04, 0.06], [0.06, 0.08], [0.08, 0.10], [0.12, 0.18]],
  /* 9/16 – 3/4    */ [[0.02, 0.03], [0.06, 0.08], [0.08, 0.10], [0.10, 0.10], [0.14, 0.18]],
  /* 7/8 & 1       */ [null, [0.08, 0.10], [0.10, 0.14], [0.12, 0.16], [0.16, 0.20]],
  /* 1 1/8 – 1 1/2 */ [null, [0.12, 0.12], [0.16, 0.16], [0.18, 0.18], [0.22, 0.22]],
  /* over 1 1/2    */ [null, [0.18, 0.18], [0.20, 0.20], [0.22, 0.22], [0.24, 0.24]],
];

/* Table 13 — SCREWS. Transcribed from the standard independently of Table 5 above, NOT derived
 * from it. Every upper deviation is +0.00: a hex cap screw may run short, never long. */
const HEX_SCREW_TABLE: ReadonlyArray<ReadonlyArray<readonly [number, number] | null>> = [
  /* 1/4 – 3/8     */ [[0, 0.03], [0, 0.04], [0, 0.06], [0, 0.10], [0, 0.18]],
  /* 7/16 & 1/2    */ [[0, 0.03], [0, 0.06], [0, 0.08], [0, 0.10], [0, 0.18]],
  /* 9/16 – 3/4    */ [[0, 0.03], [0, 0.08], [0, 0.10], [0, 0.10], [0, 0.18]],
  /* 7/8 & 1       */ [null, [0, 0.10], [0, 0.14], [0, 0.16], [0, 0.20]],
  /* 1 1/8 – 1 1/2 */ [null, [0, 0.12], [0, 0.16], [0, 0.18], [0, 0.22]],
  /* over 1 1/2    */ [null, [0, 0.18], [0, 0.20], [0, 0.22], [0, 0.24]],
];

/*
 * Length tolerance for an inch hex bolt or hex cap screw, ASME B18.2.1.
 *
 * @param product        MUST be resolved from the page, never defaulted — see Trap 1 above.
 * @param nominalDiaInch basic diameter, inches (0.25 for 1/4, 0.5 for 1/2, …)
 * @param lengthInch     nominal length, inches
 *
 * Returns null below the standard's 1/4" floor, for non-positive/non-finite input, and for the
 * six untabulated cells. Null means "say nothing" — the panel must not fall back to a neighbour.
 */
export function asmeB1821Length(
  product: HexLengthProduct,
  nominalDiaInch: number,
  lengthInch: number,
): AsymmetricLengthTolerance | null {
  if (!isFinite(nominalDiaInch) || !isFinite(lengthInch)) return null;
  if (nominalDiaInch <= 0 || lengthInch <= 0) return null;
  if (nominalDiaInch < HEX_DIA_FLOOR - 1e-9) return null;

  const d = bandIndex(nominalDiaInch, HEX_DIA_BANDS);
  const l = bandIndex(lengthInch, HEX_LEN_BANDS);
  if (d < 0 || l < 0) return null;

  const table = product === "hex-bolt" ? HEX_BOLT_TABLE : HEX_SCREW_TABLE;
  const cell = table[d]![l];
  if (cell == null) return null;

  const [plus, minus] = cell;
  return {
    nominal: lengthInch,
    min: lengthInch - minus,
    max: lengthInch + plus,
    plus,
    minus,
    standard: product === "hex-bolt"
      ? ASME_B18_2_1_BOLT_LENGTH_STANDARD
      : ASME_B18_2_1_SCREW_LENGTH_STANDARD,
  };
}

/* ── METRIC HEX (ISO 4014 / ISO 4017) — no table, and deliberately so ─────────────────────────
 *
 * ISO 4014:2022 and ISO 4017:2022 both normatively reference **ISO 4759-1** and tabulate no length
 * tolerance of their own. ISO 4759-1:2000 clause 3.1.4.4 sets it from the PRODUCT GRADE and from
 * the LENGTH ALONE, with no dependence on thread diameter:
 *     grade A → `js15`     grade B → `js17`
 * Both are pure ISO 286 classes, so `iso286.compute()` derives them and there is nothing here to
 * drift. A lookup table of js15/js17 values would be a second copy of numbers the engine already
 * holds — the same call taken for DIN 6325 = js14 on dowel pins and ISO 4759-1 grade A on metric
 * socket caps.
 *
 * ⭐ QUADRUPLE-SOURCED (SOURCING_ISO4759.md §3 + §0a-25): the standard's own clause via the iTeh
 * preview, REYHER's Technische Informationen, the Unbrako guide, and Westfield's ISO 4017 sheet
 * "Table 3 — Shank Length Tolerance". The last was checked cell-for-cell against this engine's
 * output: **15/15 rows exact, on grade A and grade B both.**
 *
 * ⚠ The product grade is NOT assumable — grade A is much the tighter of the two (±0.42 vs ±1.05 at
 * l = 30), so guessing A would understate how much the part may vary. `hexbolt.pickGrade()`
 * computes it from diameter and length per ISO 4014's own gate, and returns null when the page
 * gives no length. Null ⇒ withhold, exactly as the head dimensions already do.
 */
export const ISO_4759_1_GRADE_B_LENGTH_STANDARD = "ISO 4759-1 grade B (length js17)";

/** The ISO 286 class ISO 4759-1 assigns to each product grade's LENGTH. */
export const ISO_4759_1_LENGTH_CLASS: Readonly<Record<"A" | "B", string>> = {
  A: "js15",
  B: "js17",
};

/* ── ASME B18.6.3 (inch) — MACHINE SCREW LENGTH (session 39) ──────────────────────────────────
 *
 * Unilateral NEGATIVE like B18.3 (`0 to −x`, so `ScrewLengthTolerance` fits), but a DIFFERENT table:
 * three SIZE groups (#0000–#00, #0–#12, 1/4–3/4) by four LENGTH bands (to 1/2, to 1, to 2, over 2).
 * ⛔ Do not reuse the B18.3 table for machine screws: a 1/4 × 1/2 pan head is −0.03 in both, but a
 * #6 × 1/2 is −0.02 here and −0.03 in B18.3, and a 1/4 × 1 1/2 is −0.06 here, −0.04 there.
 *
 * ── DOUBLE-SOURCED — 10/10 populated cells + 2 blanks, 0 disagreements ──────────────────────
 *  1. amesweb.info Machine Screws General Data (ASME B18.6.3)
 *  2. ASME B18.6.3-2010 para. 3.4 "Tolerance on Length", read from a text-layer copy
 * ⭐ Both leave the SAME two cells blank (#0000–#00 over 1 in.) — amesweb with "—", the standard
 * with "...". A size that small is not made that long; return null, never the neighbour.
 * The standard (para. 3.3) measures L to the TOP of a countersunk head and from the BEARING face of
 * any other head; the caller says which.
 */
export const ASME_B18_6_3_LENGTH_STANDARD = "ASME B18.6.3 (length)";

/** Upper bound of each SIZE group, inches: #0000–#00 (0.047), #0–#12 (0.216), 1/4–3/4. */
const MS_DIA_BANDS: readonly number[] = [0.047, 0.216, 0.75];
/** Upper bound of each LENGTH band (inclusive), inches. The last is open-ended. */
const MS_LEN_BANDS: readonly number[] = [0.5, 1, 2, Infinity];

const MS_TABLE: ReadonlyArray<ReadonlyArray<number | null>> = [
  /* #0000–#00 */ [0.01, 0.02, null, null],
  /* #0–#12    */ [0.02, 0.03, 0.06, 0.09],
  /* 1/4–3/4   */ [0.03, 0.03, 0.06, 0.09],
];

export function asmeB1863Length(nominalDiaInch: number, lengthInch: number): ScrewLengthTolerance | null {
  if (!isFinite(nominalDiaInch) || !isFinite(lengthInch)) return null;
  if (nominalDiaInch <= 0 || lengthInch <= 0) return null;
  const d = bandIndex(nominalDiaInch - 1e-9, MS_DIA_BANDS);   // epsilon: #00's 0.047 and 1/4's band edge stay in
  const l = bandIndex(lengthInch, MS_LEN_BANDS);
  if (d < 0 || l < 0) return null;
  const minus = MS_TABLE[d]![l];
  if (minus == null) return null;
  return { nominal: lengthInch, max: lengthInch, min: lengthInch - minus, minus, standard: ASME_B18_6_3_LENGTH_STANDARD };
}

export const screwLength = {
  asmeB183Length, ASME_B18_3_LENGTH_STANDARD, DIA_BANDS, LEN_BANDS,
  asmeB1831mLength, ASME_B18_3_1M_LENGTH_STANDARD, ISO_4759_1_LENGTH_STANDARD,
  asmeB1821Length, ASME_B18_2_1_BOLT_LENGTH_STANDARD, ASME_B18_2_1_SCREW_LENGTH_STANDARD,
  ISO_4759_1_GRADE_B_LENGTH_STANDARD, ISO_4759_1_LENGTH_CLASS,
  asmeB1863Length, ASME_B18_6_3_LENGTH_STANDARD,
};
export default screwLength;

export {
  TABLE as ASME_B18_3_LENGTH_TABLE, DIA_BANDS, LEN_BANDS,
  TABLE_MM as ASME_B18_3_1M_LENGTH_TABLE, DIA_BANDS_MM, LEN_BANDS_MM,
  HEX_BOLT_TABLE as ASME_B18_2_1_BOLT_LENGTH_TABLE,
  HEX_SCREW_TABLE as ASME_B18_2_1_SCREW_LENGTH_TABLE,
  HEX_DIA_BANDS, HEX_LEN_BANDS, HEX_DIA_FLOOR,
  MS_TABLE as ASME_B18_6_3_LENGTH_TABLE, MS_DIA_BANDS, MS_LEN_BANDS,
};
