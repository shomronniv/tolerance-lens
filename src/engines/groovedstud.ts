/* Round-head grooved drive studs — ASME B18.8.2-2020, Table 8.2.1-2.
 *
 * ⭐ PRIMARY SOURCE IN HAND. Read directly from `ASME B18.8.2-2020` (MyDocs/, the same document
 * SOURCING_ASME_B18_8_2.md already verifies the dowel length tolerance against) with
 * `tools/pdfLayout.mjs`. Values are used, the PDF is not committed and its text is not reproduced —
 * the standing posture for every standard in this project (MEMORY §8).
 *
 * ⭐⭐ CORROBORATED LIVE, and this is the whole reason the leaf is servable. McMaster prints, on a
 * round-head grooved drive stud, only the BASIC (mean) head diameter and head height and the shank /
 * expanded diameters — and OMITS every tolerance. `98108A210` (the SKU on Niv's screenshot) is
 * Stud No. 8: McMaster prints Ø 0.144″, head Ø 0.298″, head height 0.113″, max Ø 0.153″ — which are
 * exactly this table's basic shank (0.144), head-Ø mean (0.287–0.309 → 0.298), head-height mean
 * (0.107–0.119 → 0.113) and expanded B (0.153). ⇒ The head Ø/height TOLERANCES are the numbers the
 * page leaves out, and they come straight from the standard. This is the gap the extension exists for.
 *
 * ⛔ SCOPE: ASME (inch) round-head grooved drive studs only. Metric round-head grooved pins
 * (ISO 8746) are a different table and NOT in hand — they must withhold, not borrow these. Head
 * dimensions only; the shank and expanded diameters are already printed by McMaster (defer to the
 * page).
 *
 * 🔴🔴 CORRECTED 2026-09-11 (session 28) — the sentence that stood here was FALSE, and the panel
 * printed it to users for ten sessions: *"ASME B18.8.2 states NO length tolerance for grooved
 * products (the ±0.010″ in §4–6 is the DOWEL-pin clause and does not travel here), so length is
 * withheld."* The standard's **§8.5.2** states one in as many words — ±0.01 in. for grooved pins
 * and grooved drive studs, ±0.031 in. for grooved T-head cotter pins — and we have held the
 * document since session 16. The length now SHIPS; see `pinLength.ts` →
 * `asmeB1882GroovedLength()` for the clause, its second source, and the wider lesson.
 * ⇒ The withhold was never wrong about the DOWEL clause not travelling. It was wrong to conclude
 * from that that nothing else covered the part, without opening §8. */

export const ASME_B1882_STUD_STANDARD = "ASME B18.8.2";

export interface GroovedStudRow {
  /** ASME stud size number (Table 8.2.1-2, first column). */
  stud: number;
  /** Basic shank diameter A = the A max limit; equals McMaster's printed nominal Ø. */
  shankBasicIn: number;
  shankMinIn: number;
  headDiaMaxIn: number;
  headDiaMinIn: number;
  headHeightMaxIn: number;
  headHeightMinIn: number;
  /** Minimum chamfer length K — carried for completeness, not currently displayed. */
  chamferMinIn: number;
}

/* Table 8.2.1-2, all ten tabulated stud sizes, verbatim. shankBasicIn is the A-max (= basic) column;
 * head Ø and head height carry real limits (the value-add). Sizes 7 and 8 share head dims and differ
 * only in shank, so the lookup keys on the shank basic. */
export const STUD_TABLE: readonly GroovedStudRow[] = [
  { stud: 0,  shankBasicIn: 0.067, shankMinIn: 0.065, headDiaMaxIn: 0.130, headDiaMinIn: 0.120, headHeightMaxIn: 0.050, headHeightMinIn: 0.040, chamferMinIn: 0.005 },
  { stud: 2,  shankBasicIn: 0.086, shankMinIn: 0.084, headDiaMaxIn: 0.162, headDiaMinIn: 0.146, headHeightMaxIn: 0.070, headHeightMinIn: 0.059, chamferMinIn: 0.005 },
  { stud: 4,  shankBasicIn: 0.104, shankMinIn: 0.102, headDiaMaxIn: 0.211, headDiaMinIn: 0.193, headHeightMaxIn: 0.086, headHeightMinIn: 0.075, chamferMinIn: 0.005 },
  { stud: 6,  shankBasicIn: 0.120, shankMinIn: 0.118, headDiaMaxIn: 0.260, headDiaMinIn: 0.240, headHeightMaxIn: 0.103, headHeightMinIn: 0.091, chamferMinIn: 0.005 },
  { stud: 7,  shankBasicIn: 0.136, shankMinIn: 0.134, headDiaMaxIn: 0.309, headDiaMinIn: 0.287, headHeightMaxIn: 0.119, headHeightMinIn: 0.107, chamferMinIn: 0.005 },
  { stud: 8,  shankBasicIn: 0.144, shankMinIn: 0.142, headDiaMaxIn: 0.309, headDiaMinIn: 0.287, headHeightMaxIn: 0.119, headHeightMinIn: 0.107, chamferMinIn: 0.005 },
  { stud: 10, shankBasicIn: 0.161, shankMinIn: 0.159, headDiaMaxIn: 0.359, headDiaMinIn: 0.334, headHeightMaxIn: 0.136, headHeightMinIn: 0.124, chamferMinIn: 0.016 },
  { stud: 12, shankBasicIn: 0.196, shankMinIn: 0.194, headDiaMaxIn: 0.408, headDiaMinIn: 0.382, headHeightMaxIn: 0.152, headHeightMinIn: 0.140, chamferMinIn: 0.016 },
  { stud: 14, shankBasicIn: 0.221, shankMinIn: 0.219, headDiaMaxIn: 0.457, headDiaMinIn: 0.429, headHeightMaxIn: 0.169, headHeightMinIn: 0.156, chamferMinIn: 0.016 },
  { stud: 16, shankBasicIn: 0.250, shankMinIn: 0.248, headDiaMaxIn: 0.472, headDiaMinIn: 0.443, headHeightMaxIn: 0.174, headHeightMinIn: 0.161, chamferMinIn: 0.016 },
];

/** The row whose basic shank diameter matches the page's nominal Ø (inch), or null.
 *
 * ⚠ Match is on the SHANK BASIC — the number McMaster prints as the pin diameter — within a tight
 * tolerance, never a nearest-neighbour snap: a nominal the table doesn't carry must return null and
 * withhold, not borrow the closest head. 0.0006″ covers McMaster rounding a basic to 3 dp without
 * ever reaching the next tabulated size (the smallest gap is 0.067→0.086). */
export function lookupGroovedStudByNominalIn(nominalIn: number): GroovedStudRow | null {
  let best: GroovedStudRow | null = null;
  let bestDelta = Infinity;
  for (const r of STUD_TABLE) {
    const delta = Math.abs(r.shankBasicIn - nominalIn);
    if (delta < bestDelta) { bestDelta = delta; best = r; }
  }
  return best && bestDelta <= 0.0006 ? best : null;
}
