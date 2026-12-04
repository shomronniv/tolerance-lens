/* Spec-table fixtures mirroring McMaster's real DOM (captured live 2026-07-25).
 *
 * Real structure:
 *   table._product-detail-spec-table_1k2ch_1
 *     tr._product-detail-spec-table-row_mhn7k_1            td[label] td[value]
 *     tr._product-detail-spec-table-row-indented_mhn7k_19  td[label] td[value]
 * A group header is a NON-indented row whose value cell is empty.
 * The hashed suffixes are CSS-module hashes and change between deploys, so the
 * fixtures keep them: the parser must match on substring, not exact class.
 */

/** [label, value, indented?] — value "" marks a group header. */
export type SpecRow = [string, string] | [string, string, true];

export function buildSpecTable(rows: SpecRow[]): HTMLTableElement {
  const table = document.createElement("table");
  table.className = "_product-detail-spec-table_1k2ch_1";
  const tbody = document.createElement("tbody");
  for (const [label, value, indented] of rows) {
    const tr = document.createElement("tr");
    tr.className = indented
      ? "_product-detail-spec-table-row-indented_mhn7k_19"
      : "_product-detail-spec-table-row_mhn7k_1";
    for (const text of [label, value]) {
      const td = document.createElement("td");
      td.className = "_tableCell_mhn7k_39";
      td.textContent = text;
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  return table;
}

export function renderPage(pathname: string, title: string, rows: SpecRow[]): void {
  history.pushState({}, "", pathname);
  document.title = title;
  document.body.innerHTML = "";
  const h1 = document.createElement("h1");
  h1.textContent = title;
  document.body.appendChild(h1);
  document.body.appendChild(buildSpecTable(rows));
}

/* ---- captured fixtures ------------------------------------------------- */

/** 91251A242 — #10-24 x 1/2" black-oxide alloy socket head cap screw.
 *
 * ⭐ CAPTURED LIVE 2026-08-04 (session 8), verbatim, and it is the fixture that matters most in
 * this file: it is the page shape that broke Gate G-S3/4 on its first live look. Note what it
 * does NOT contain —
 *   - the product is a "Socket Head **Screw**"; McMaster never writes "socket head cap screw";
 *   - "Specifications Met" is **ASTM A574**, the MATERIAL spec. ISO 4762, DIN 912 and ASME B18.3
 *     appear NOWHERE on the page.
 * The head style is only identifiable from McMaster's own structured fields, `Socket Head Profile`
 * and `Fastener Head Type`. Every earlier socket-head fixture was written from the standards'
 * vocabulary and so tested a page McMaster does not serve.
 *
 * ⭐ It also carries the ORACLE: McMaster prints Head Diameter 5/16" (0.3125) and Height 0.19",
 * which match our ASME B18.3 #10 row's maxima (A 0.312, H 0.190) to the printed precision. */
export const SCREW_91251A242: SpecRow[] = [
  ["Thread", ""],                   // <- group header, empty value cell
  ["Size", "10-24", true],
  ["Spacing", "Coarse", true],
  ["Type", "UNRC", true],
  ["Fit", "Unified Standard Class 3A", true],
  ["Direction", "Right Hand", true],
  ["Socket Head Profile", "Standard"],
  ["Fastener Head Type", "Socket"],
  ["Drive Style", "Hex"],
  ["Length", '1/2"'],
  ["Head", ""],                     // <- group header, empty value cell
  ["Diameter", '5/16"', true],
  ["Height", '0.19"', true],
  ["Threading", "Fully Threaded"],
  ["Tensile Strength", "170,000 psi"],
  ["Drive Size", '5/32"'],
  ["Hardness", "Rockwell C37"],
  ["Material", "Black-Oxide Alloy Steel"],
  ["Performance", "High Strength"],
  ["Screw Size Decimal Equivalent", '0.19"'],
  ["Specifications Met", "ASTM A574"],
  ["System of Measurement", "Inch"],
  ["Tip Type", "Flat"],
  ["Country of Origin", "United States"],
];

/** 91253A312 — 1/4"-28 hex-drive flat head screw. The bug case: a "Head" group
 * header with an empty value cell, before Specifications Met. Verbatim row order. */
export const SCREW_91253A312: SpecRow[] = [
  ["Thread Direction", "Right Hand"],
  ["Drive Style", "Hex"],
  ["Tip Type", "Flat"],
  ["Thread Size", '1/4"-28'],
  ["Length", '1 1/8"'],
  ["Countersink Angle", "82°"],
  ["Flat Head Profile", "Standard"],
  ["Head", ""],                     // <- group header, empty value cell
  ["Diameter", '0.531"', true],
  ["Height", '0.161"', true],
  ["Threading", "Fully Threaded"],
  ["Tensile Strength", "130,000 psi"],
  ["Drive Size", '5/32"'],
  ["Fastener Head Type", "Flat"],
  ["Hardness", "Rockwell C39"],
  ["Material", "Black-Oxide Alloy Steel"],
  ["Performance", "High Strength"],
  ["Screw Size Decimal Equivalent", '0.250"'],
  ["Specifications Met", "ASTM F835"],
  ["System of Measurement", "Inch"],
  ["Thread Fit", "Unified Standard Class 3A"],
  ["Thread Spacing", "Fine"],
  ["Thread Type", "UNF"],
  ["Country of Origin", "United States, China, India, Taiwan"],
  ["DFARS Compliance", "Not Specialty Metals Compliant"],
  ["Export Control Classification Number (ECCN)", "EAR99"],
  ["REACH Compliance", "REACH (EC 1907/2006) Compliant"],
  ["RoHS Compliance", "RoHS 3 (2015/863/EU) Compliant"],
  ["Schedule B Number", "731815.9000"],
  ["U.S.–Mexico–Canada Agreement (USMCA) Qualification", "No"],
];

/** 91612A221 — 3 mm ISO 8750 coiled spring pin (flat rows, no groups). */
export const PIN_91612A221: SpecRow[] = [
  ["Pin Type", "Spring Pin"],
  ["Shaft Type", "Coiled"],
  ["Diameter", "3 mm"],
  ["Length", "20 mm"],
  ["Material", "Steel"],
  ["Specifications Met", "ISO 8750"],
  ["System of Measurement", "Metric"],
  ["For Hole Diameter", "3.000 mm-3.100 mm"],
];

/* ---- dowel pins: the v0.6.1 P0 regression cases ------------------------
 * Captured live 2026-07-29 during the v0.6.2 verification pass. Compliance/origin rows at the
 * tail are trimmed; everything the detection layer reads is verbatim.
 *
 * ⭐ Note `Tolerance Rating: Standard` on 98381A374 — a live row that LOOKS like a tolerance and
 * isn't. It's why detectShownTolerance() excludes /rating/i. The reconstruction written before
 * this capture didn't have it, so the guard was untested against the real trap. */

/** 98381A374 — 1/32" dowel pin. No standard cited; McMaster prints its own tolerance.
 * v0.6.1 fabricated an m6 fit here. Must render no computed fit. */
export const DOWEL_98381A374: SpecRow[] = [
  ["Tolerance Rating", "Standard"],          // <- decoy: matches /tolerance/i, carries no number
  ["Fastener Head Type", "Plain"],
  ["Material", "Alloy Steel"],
  ["Diameter", '1/32"'],
  ["Diameter Tolerance", '0" to 0.0003"'],
  ["Length", '3/8"'],
  ["Double Shear Breaking Strength", "Not Rated"],
  ["Minimum Hardness", "Rockwell C47"],
  ["End Shape", "Flat"],
  ["End Type", "Plain"],
  ["Performance", "High Strength"],
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Plain"],
  ["System of Measurement", "Inch"],
  ["Country of Origin", "United States"],
  ["DFARS Compliance", "Not Specialty Metals Compliant"],
  ["Export Control Classification Number (ECCN)", "EAR99"],
];

/** 98105A077 — UNDERSIZED 1/16" dowel pin. No standard cited; McMaster rates it clearance
 * (-0.0002" to 0"). v0.6.1 showed an *interference* m6 fit — wrong direction, the worst case.
 *
 * ⚠⚠ CORRECTED 2026-08-10, AND THE CORRECTION IS THE POINT. This fixture was missing
 * `Tolerance Rating: Undersized` — which the real page prints as its FIRST spec row, as the full
 * capture (`tests/fixtures/captures/98105A077.html`) now proves. The omission survived because
 * nothing read that field until v0.9.12, and because the sibling fixture `98381A374` DID keep it,
 * the gap looked like a difference between the pages rather than a hole in one fixture.
 * ⇒ It made the guard look untestable on its own leaf and turned a settled fact into an open
 * question for a whole session. **A distilled fixture is a claim about a page; when it drops a row,
 * it is a false one.** Prefer the full capture wherever one exists. */
export const DOWEL_98105A077: SpecRow[] = [
  ["Tolerance Rating", "Undersized"],
  ["Fastener Head Type", "Plain"],
  ["Material", "Alloy Steel"],
  ["Diameter", '1/16"'],
  ["Diameter Tolerance", '-0.0002" to 0"'],
  ["Length", '1/4"'],
  ["End Shape", "Chamfer × Round"],
  ["End Type", "Plain"],
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Plain"],
  ["System of Measurement", "Inch"],
];

/** 91595A951 — 1 mm metric dowel pin citing DIN 6325-m6. The class IS on the page, so a computed
 * m6 fit is correct here — v0.6.1 got it right only by coincidence, never parsing the "-m6".
 * Doubles as a regression oracle: m6 @ Ø1 mm = +2/+8 µm, and McMaster prints 0.002–0.008 mm. */
export const DOWEL_91595A951: SpecRow[] = [
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Plain"],
  ["Material", "52100 Alloy Steel"],
  ["Diameter", "1 mm"],
  ["Diameter Tolerance", "0.002 mm to 0.008 mm"],
  ["Length", "4 mm"],
  ["Specifications Met", "DIN 6325-m6, ISO 8734"],
  ["System of Measurement", "Metric"],
];

/* ---- CLASS A: non-plain "dowel" pins (screenshot audit v0.9.24) --------------------------------
 * Each is `Pin Type: Dowel` in McMaster's own field, cites NO standard, prints NO diameter
 * tolerance, and is rated `Tolerance Rating: Standard` — so before v0.9.25 the m6 default fired and
 * the panel showed a computed fit credited to ISO 286-1, a standard none of these pages name.
 * Rows transcribed from `MyDocs- might help/SKU screen shots V.0.9.24.pdf` (each SKU's own McMaster
 * spec table, legible in the screenshots); compliance/origin tail rows trimmed. */

/** 97195A434 — 3/8" x 2" WOOD dowel pin, KNURLED shaft. No standard, no tolerance printed.
 * Panel p9-top fabricated `Ø0.37500 +0.0006/+0.0002`, credited ISO 286-1 — for a WOOD pin. */
export const DOWEL_WOOD_97195A434: SpecRow[] = [
  ["Tolerance Rating", "Standard"],
  ["Fastener Head Type", "Plain"],
  ["Material", "Wood"],
  ["Diameter", '3/8"'],
  ["Length", '2"'],
  ["End Shape", "Chamfer"],
  ["End Type", "Plain"],
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Knurled"],
  ["System of Measurement", "Inch"],
  ["Country of Origin", "United States"],
];

/** 98388A219 — 1/8" x 2" FULLY KNURLED dowel pin. Cites NO standard, but DOES print its own
 * diameter tolerance (`-0.005" to 0"`), so it is the clean "page cites nothing" echo case.
 * Transcribed verbatim from `MyDocs- might help/SKU screen shots V.0.9.30.docx` (image 4); the
 * screenshot shows the panel giving the v0.9.29 *cites-nothing* sentence, which is correct here and
 * is what `visibleWhy.dom.test.ts` uses it to guard against the v0.9.31 headline branch swallowing.
 * ⚠ Compliance/ECCN/REACH tail rows trimmed, as everywhere in this file. */
export const DOWEL_KNURLED_FULL_98388A219: SpecRow[] = [
  ["Tolerance Rating", "Standard"],
  ["Knurl Coverage", "Full"],
  ["Fastener Head Type", "Plain"],
  ["Material", "Low-Carbon Steel"],
  ["Diameter", '1/8"'],
  ["Diameter Tolerance", '-0.005" to 0"'],
  ["Length", '2"'],
  ["Double Shear Breaking Strength", "Not Rated"],
  ["Minimum Hardness", "Not Rated"],
  ["End Shape", "Flat"],
  ["End Type", "Plain"],
  ["Knurl Location", "Full"],
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Knurled"],
  ["System of Measurement", "Inch"],
  ["Country of Origin", "United States"],
];

/** 98388A314 — 1/8" x 3/8" BARBED rounded-head "Barb-Lok" dowel pin. No standard, no tolerance.
 * Panel p12-top fabricated `Ø0.12500 +0.0005/+0.0002`, credited ISO 286-1, and dropped the head. */
export const DOWEL_BARBED_98388A314: SpecRow[] = [
  ["Tolerance Rating", "Standard"],
  ["Fastener Head Type", "Rounded"],
  ["Material", "Zinc-Plated Carbon Steel"],
  ["Diameter", '1/8"'],
  ["Length", '3/8"'],
  ["Double Shear Breaking Strength", "Not Rated"],
  ["Minimum Hardness", "Not Rated"],
  ["Head", ""],                     // group header, empty value cell
  ["Diameter", '0.26"', true],
  ["Height", '0.103"', true],
  ["End Shape", "Chamfer"],
  ["End Type", "Plain"],
  ["For Use With", "Soft Materials"],
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Barbed"],
  ["Steel Grade", "12L14 Carbon Steel"],
  ["System of Measurement", "Inch"],
  ["Country of Origin", "United States"],
];

/** 98388A329 — 3/16" x 1" BARBED rounded-head "Barb-Lok" dowel pin, same family as 98388A314.
 * Panel p12-bot fabricated `Ø0.18750 +0.0005/+0.0002`, credited ISO 286-1.
 * ⚠ Head Ø/height were not legible for A329 in the PDF (no note was placed on it), so the Head
 * group is omitted here; the fields that drive the Class-A behaviour — Shaft Type: Barbed, no
 * standard, no printed tolerance, inch 3/16" — are all confirmed from its panel and the A314 sibling. */
export const DOWEL_BARBED_98388A329: SpecRow[] = [
  ["Tolerance Rating", "Standard"],
  ["Fastener Head Type", "Rounded"],
  ["Material", "Zinc-Plated Carbon Steel"],
  ["Diameter", '3/16"'],
  ["Length", '1"'],
  ["End Shape", "Chamfer"],
  ["End Type", "Plain"],
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Barbed"],
  ["System of Measurement", "Inch"],
  ["Country of Origin", "United States"],
];

/* ---- CLASSES B & D: standards the length list didn't recognise (screenshot audit v0.9.24) ------
 * Before v0.9.25 each of these named a standard the panel reported as "no standard named" — a false
 * statement about the page. Rows transcribed from the SKU's own McMaster spec table in the PDF;
 * compliance/origin tail rows trimmed. */

/** 98400A722 — 3 mm HALF-GROOVED dowel pin, ISO 8745, `Shaft Type: Grooved`. McMaster prints both a
 * Nominal and a Maximum diameter tolerance. Panel p8-top said "…doesn't name a standard for the
 * pin's length… DIN 6325 / ISO 8734 / ISO 2338" — none of which this grooved pin cites. */
export const DOWEL_GROOVED_98400A722: SpecRow[] = [
  ["Tolerance Rating", "Standard"],
  ["Groove Coverage", "Partial"],
  ["Fastener Head Type", "Plain"],
  ["Groove Location", "Half"],
  ["Material", "Zinc-Plated Carbon Steel"],
  ["Diameter", "3 mm"],
  ["Length", "20 mm"],
  ["Nominal", ""],                  // group header, empty value cell
  ["Diameter", "3 mm", true],
  ["Diameter Tolerance", "-0.025 mm to 0 mm", true],
  ["Maximum", ""],                  // group header, empty value cell
  ["Diameter", "3.3 mm", true],
  ["Diameter Tolerance", "-0.05 mm to 0.05 mm", true],
  ["Groove Type", "Tapered"],
  ["Double Shear Breaking Strength", "1,400 lbf"],
  ["Minimum Hardness", "Rockwell B65"],
  ["Groove Length", "10 mm"],
  ["Specifications Met", "ISO 8745"],
  ["End Shape", "Chamfer"],
  ["End Type", "Plain"],
  ["For Use With", "Pivoting Parts"],
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Grooved"],
  ["Steel Grade", "12L13 Carbon Steel"],
  ["System of Measurement", "Metric"],
  ["Country of Origin", "France"],
];

/** 5429N113 — 2 mm FULL-GROOVED dowel pin, ISO 8740, `Shaft Type: Grooved`. Panel p9-bot gave the
 * same false "doesn't name a standard" length message. */
export const DOWEL_GROOVED_5429N113: SpecRow[] = [
  ["Tolerance Rating", "Standard"],
  ["Groove Coverage", "Full"],
  ["Fastener Head Type", "Plain"],
  ["Material", "Zinc-Plated Carbon Steel"],
  ["Diameter", "2 mm"],
  ["Length", "16 mm"],
  ["Nominal", ""],                  // group header, empty value cell
  ["Diameter", "2 mm", true],
  ["Diameter Tolerance", "-0.025 mm to 0 mm", true],
  ["Maximum", ""],                  // group header, empty value cell
  ["Diameter", "2.15 mm", true],
  ["Diameter Tolerance", "0 mm to 0.05 mm", true],
  ["Groove Type", "Parallel"],
  ["Double Shear Breaking Strength", "600 lbf"],
  ["Minimum Hardness", "Rockwell B68"],
  ["Specifications Met", "ISO 8740"],
  ["End Shape", "Chamfer"],
  ["End Type", "Plain"],
  ["Groove Location", "Full"],
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Grooved"],
  ["Steel Grade", "12L13 Carbon Steel"],
  ["System of Measurement", "Metric"],
  ["Country of Origin", "France"],
];

/** 97355A571 — 16 mm x 40 mm PULL-OUT (tapped) dowel pin, DIN 7979D-m6. The class (m6) is cited, so
 * the DIAMETER computes correctly; McMaster also prints its band (0.007–0.018 mm). The LENGTH follows
 * DIN 7979D, which is single-sourced. Panel p5-top showed `Length NO SPEC` with the false "no
 * standard named" reason. ⚠ Note the tapped-ness is `Fastener Head Type: Tapped`, and `End Type` is
 * `Plain` — the pull-out THREAD detector keys off `End Type`, so it does not fire here (a separate
 * observation, not Class D). */
export const DOWEL_PULLOUT_97355A571: SpecRow[] = [
  ["Tolerance Rating", "Standard"],
  ["Removal Method", "Pull Out"],
  ["Fastener Head Type", "Tapped"],
  ["Material", "Alloy Steel"],
  ["Diameter", "16 mm"],
  ["Diameter Tolerance", "0.007 mm to 0.018 mm"],
  ["Length", "40 mm"],
  ["Thread Size", "M8 x 1.25 mm"],
  ["Double Shear Breaking Strength", "33,500 lbf"],
  ["Minimum Hardness", "Rockwell C52"],
  ["Specifications Met", "DIN 7979D-m6"],
  ["End Shape", "Chamfer"],
  ["End Type", "Plain"],
  ["Performance", "High Strength, Easy Removal"],
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Plain"],
  ["Steel Grade", "52100 Alloy Steel"],
  ["System of Measurement", "Metric"],
  ["Country of Origin", "Germany"],
];

/** 98432A286 — 8 mm x 40 mm VENTED PULL-OUT dowel pin, DIN 7979D-m6. Same length gap as 97355A571. */
export const DOWEL_PULLOUT_98432A286: SpecRow[] = [
  ["Tolerance Rating", "Standard"],
  ["Construction", "Vented"],
  ["Removal Method", "Pull Out"],
  ["Fastener Head Type", "Tapped"],
  ["Shaft Type", "Flat"],
  ["Material", "Spring Steel"],
  ["Diameter", "8 mm"],
  ["Diameter Tolerance", "0.006 mm to 0.015 mm"],
  ["Length", "40 mm"],
  ["Thread Size", "M5 x 0.8 mm"],
  ["Double Shear Breaking Strength", "10,400 lbf"],
  ["Minimum Hardness", "Rockwell C52"],
  ["Specifications Met", "DIN 7979D-m6"],
  ["End Shape", "Chamfer"],
  ["End Type", "Plain"],
  ["For Use With", "Blind Holes"],
  ["Performance", "Easy Removal"],
  ["Pin Type", "Dowel"],
  ["System of Measurement", "Metric"],
];

/* ---- CLASS C: a grooved, ROUNDED-HEAD pin drawn as a plain cylinder (screenshot audit v0.9.24) --
 * Niv (PDF p10): "wrong diagram of the part, this is a pin with rounded Head — where is the head
 * dimensions and tolerances?" The panel drew the plain-cylinder archetype, dropped the head, and
 * showed Ø0.23622" (= 6 mm), a value on NEITHER the printed nominal (0.144") nor the maximum (0.153").
 * Fields transcribed from the SKU's own McMaster spec table in the PDF. ⚠ PROVENANCE: the exact
 * top-level `Diameter` row that `detectNominalMm()` mis-read as 6 mm is not legible in the screenshot
 * (the panel's rendered 0.23622" is the only proof the code read 6 mm); the inch Nominal/Maximum groups
 * and the Head group below ARE legible and transcribed. The v0.9.26 fix routes a headed pin out of the
 * plain-diameter path entirely, so the exact mis-parse is mooted — the panel no longer quotes a shaft
 * diameter for it at all. The full fix (a grooved/headed sketch that DRAWS the head) is a follow-up. */

/** 98108A210 — full-grooved ROUNDED-HEAD dowel pin, ASME B18.8.2, `Shaft Type: Grooved`,
 * `Fastener Head Type: Rounded`. McMaster: Nominal Ø 0.144" / Maximum Ø 0.153" (tol 0"/−0.002"),
 * Head Ø 0.298" / Head Height 0.113". */
/* ⚠ NO TOP-LEVEL `Diameter` ROW — the real page does not print one. Confirmed on Niv's `98108A130`
 * screenshot (2026-09-02, the sibling SKU in this same leaf): the shank basic lives ONLY under the
 * `Nominal` group, with `Maximum` (expanded Ø) and `Head` as sibling groups. An earlier version of
 * this fixture invented a top-level `["Diameter", '0.144"']` row, which let the SERVE test pass while
 * every real page fell through to the generic head-withhold (`detectNominalInch` read only top-level).
 * See `detectNominalInch()` and `DOWEL_GROOVED_HEADED_98108A130` below. */
export const DOWEL_GROOVED_HEADED_98108A210: SpecRow[] = [
  ["Tolerance Rating", "Standard"],
  ["Groove Coverage", "Full"],
  ["Fastener Head Type", "Rounded"],
  ["Material", "Alloy Steel"],
  ["Length", '3/4"'],
  ["Nominal", ""],                  // group header, empty value cell
  ["Diameter", '0.144"', true],
  ["Diameter Tolerance", '0" to -0.002"', true],
  ["Maximum", ""],                  // group header, empty value cell
  ["Diameter", '0.153"', true],
  ["Head", ""],                     // group header, empty value cell
  ["Diameter", '0.298"', true],
  ["Height", '0.113"', true],
  ["Groove Type", "Parallel"],
  ["Minimum Hardness", "Rockwell C40"],
  ["Specifications Met", "ASME B18.8.2"],
  ["End Shape", "Chamfer"],
  ["End Type", "Plain"],
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Grooved"],
  ["System of Measurement", "Inch"],
  ["Country of Origin", "United States"],
];

/** 98108A130 — Fully Grooved Dowel Pin with Rounded Head, 1/2" long, Ø0.086" nominal.
 *
 * ⭐ CAPTURED VERBATIM FROM NIV'S SCREENSHOT, 2026-09-02 — the SKU that exposed the top-level-only
 * `detectNominalInch` bug: the panel showed the generic "Not a plain dowel" head-withhold instead of
 * the v0.9.27 SERVE, because the shank Ø (0.086") is under the `Nominal` group and nothing is
 * top-level. Its nominal maps to ASME B18.8.2 Stud No. 2 (head Ø 0.146"–0.162", height 0.059"–0.070";
 * McMaster prints the basics head Ø 0.154"/height 0.065", which are the means). Same template as
 * `98108A210`; the diameter layout here is the real, confirmed one. */
export const DOWEL_GROOVED_HEADED_98108A130: SpecRow[] = [
  ["Tolerance Rating", "Standard"],
  ["Groove Coverage", "Full"],
  ["Fastener Head Type", "Rounded"],
  ["Material", "Zinc-Plated Carbon Steel"],
  ["Length", '1/2"'],
  ["Nominal", ""],                  // group header, empty value cell
  ["Diameter", '0.086"', true],
  ["Diameter Tolerance", '-0.002" to 0"', true],
  ["Maximum", ""],                  // group header, empty value cell
  ["Diameter", '0.096"', true],
  ["Diameter Tolerance", '-0.002" to 0.002"', true],
  ["Groove Type", "Parallel"],
  ["Head", ""],                     // group header, empty value cell
  ["Diameter", '0.154"', true],
  ["Height", '0.065"', true],
  ["Specifications Met", "ASME B18.8.2"],
  ["End Shape", "Chamfer"],
  ["End Type", "Plain"],
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Grooved"],
  ["System of Measurement", "Inch"],
  ["Country of Origin", "United States"],
];

/** 92373A219 — 5/32" ASME B18.8.2 inch slotted pin. */
export const PIN_92373A219: SpecRow[] = [
  ["Pin Type", "Spring"],
  ["Shaft Type", "Slotted"],
  ["Diameter", '5/32"'],
  ["Material", "18-8 Stainless Steel"],
  ["Specifications Met", "ASME B18.8.2"],
  ["System of Measurement", "Inch"],
];

/** 92240A539 — 18-8 stainless "Hex Head Screw", 1/4"-20 x 5/8", fully threaded.
 *
 * ⭐ CAPTURED LIVE 2026-08-07 (session 12), verbatim, via `tools/scrape-spec-table.js` run in
 * DevTools on an already-open tab — zero page loads. All 30 rows, in document order, with the
 * indent flags exactly as the DOM carries them. This is the fixture that retires every `SYNTH_*`
 * hex page, and it is the second capture in this file (after `SCREW_91251A242`) to prove that
 * McMaster's vocabulary is not the standards' vocabulary.
 *
 * ⭐ WHAT IT SETTLED, and none of it was knowable from the screenshot that diagnosed the bug:
 *   - the spec table IS found (`_product-detail-spec-table_1k2ch_1`) and all 30 rows match
 *     `ROW_SEL` — so the failure was never a selector failure;
 *   - `Head > Width` and `Head > Height` DO carry `row-indented`, so the `toMap()` group hazard
 *     is real but handled: a bare `Width` can never masquerade as the part's own;
 *   - the product is a "Hex Head **Screw**" — neither "hex bolt" nor "hex cap screw", so both
 *     title rules missed by one word and `detectHeadStyle()` returned null. The §0a-10 socket-head
 *     failure, repeated verbatim on the family whose own code comment predicted it.
 *
 * ⭐ AND IT CARRIES THE TRAP-1 ORACLE: `Head > Height 5/32"` is the hex CAP SCREW's basic head
 * height at 1/4" (5/32 exactly); the hex BOLT's is 11/64. The page names neither ASME product,
 * so this printed nominal is the only thing that decides which table applies. ⚠ Band membership
 * cannot do it — 0.15625 lies inside the cap screw's 0.150–0.163 AND the bolt's 0.150–0.188. */
export const HEX_92240A539: SpecRow[] = [
  ["Thread Direction", "Right Hand"],
  ["Hex Head Profile", "Standard"],
  ["Fastener Head Type", "Hex"],
  ["Drive Style", "External Hex"],
  ["Material", "18-8 Stainless Steel"],
  ["Thread Size", '1/4"-20'],
  ["Length", '5/8"'],
  ["Head", ""],
  ["Width", '7/16"', true],
  ["Height", '5/32"', true],
  ["Threading", "Fully Threaded"],
  ["Thread Spacing", "Coarse"],
  ["Tensile Strength", "70,000 psi"],
  ["Certificate Form", "Digital"],
  ["Certificate Type", "Material Certificate with Traceable Lot Number"],
  ["Hardness", "Rockwell B70"],
  ["Performance", "Corrosion Resistant"],
  ["Screw Size Decimal Equivalent", '0.25"'],
  ["Specifications Met", "ASME B18.2.1"],
  ["System of Measurement", "Inch"],
  ["Thread Fit", "Unified Standard Class 2A"],
  ["Thread Type", "UNC"],
  ["Tip Type", "Flat"],
  ["Country of Origin", "United States, China, Germany, India, Indonesia, Italy, Japan, Malaysia, Philippines, Taiwan, Thailand, United Arab Emirates"],
  ["DFARS Compliance", "Not Specialty Metals Compliant"],
  ["Export Control Classification Number (ECCN)", "EAR99"],
  ["REACH Compliance", "REACH (EC 1907/2006) (02/04/2026, 253 SVHC) Compliant"],
  ["RoHS Compliance", "RoHS 3 (2015/863/EU) Compliant"],
  ["Schedule B Number", "731815.9000"],
  ["U.S.–Mexico–Canada Agreement (USMCA) Qualifying", "No"],
];

/** The live h1 for `HEX_92240A539`. Kept beside the rows because the TITLE is where the bug
 * lived — "Screw", not "Bolt" or "Cap Screw". A test that invents its own title tests nothing. */
export const HEX_92240A539_TITLE = "18-8 Stainless Steel Hex Head Screw";

/** 95755A481 — "Heavy Duty Coiled Spring Pin", 1070-1095 carbon steel, 5/16" Ø × 2-1/2" long.
 *
 * ⭐ CAPTURED VERBATIM 2026-08-07 (session 13) from the page's own `outerHTML`, pasted by Niv
 * from DevTools — ZERO page loads. **This is the first fixture in this file taken from full-page
 * HTML rather than from `tools/scrape-spec-table.js`,** and it retires the `SYNTH_*` rows that
 * §0a-26's guard fix was first written against.
 *
 * ⭐ WHAT THE FULL DOM SETTLED, none of it visible in the screenshot that found the bug:
 *   - the spec table IS found (`_product-detail-spec-table_1k2ch_1`) and ALL 22 rows match
 *     `ROW_SEL` — again never a selector problem;
 *   - **every row is TOP-LEVEL — this page carries no `row-indented` at all**, so the `toMap()`
 *     group hazard simply does not arise here (unlike the hex pages, where `Head >` groups do);
 *   - every row has exactly 2 `<td>`; the label sits in a `<span>`, the value in a
 *     `<p class="_Prsnttn_ValCell_Paragraph_…">`, and the rows carrying an "industrial info"
 *     icon (`Double Shear Breaking Strength`, `DFARS`, `ECCN`, `RoHS`, …) add an icon `<div>`
 *     with NO text — so `cellText()` is unaffected by it;
 *   - ⚠ **fractions are marked up**: `<span class="af">5/16</span>"` and `2 <span class="af">1/2</span>"`.
 *     `textContent` yields `5/16"` and `2 1/2"`, which is what the parser sees.
 *
 * 🔴 THE TWO ROWS THAT MATTER, and they are why §0a-26 exists:
 *   `Specifications Met: ASME B18.8.2` (NOT B18.8.4 — the coiled detector only tested for .4)
 *   `Duty Rating: Heavy`              (the page states its duty; the panel was assuming standard) */
export const PIN_95755A481: SpecRow[] = [
  ["Duty Rating", "Heavy"],
  ["Shaft Type", "Coiled"],
  ["Material", "Carbon Steel"],
  ["Diameter", '5/16"'],
  ["Length", '2 1/2"'],
  ["For Hole Diameter", '0.312" to 0.319"'],
  ["Double Shear Breaking Strength", "12,000 lbf"],
  ["Minimum Hardness", "Rockwell C42"],
  ["Specifications Met", "ASME B18.8.2"],
  ["End Shape", "Chamfer"],
  ["End Type", "Plain"],
  ["Fastener Head Type", "Plain"],
  ["Passivation", "Unpassivated"],
  ["Pin Type", "Spring"],
  ["System of Measurement", "Inch"],
  ["Country of Origin", "United States, Czech Republic"],
  ["DFARS Compliance", "Specialty Metals COTS-Exempt"],
  ["Export Control Classification Number (ECCN)", "EAR99"],
  ["REACH Compliance", "REACH (EC 1907/2006) (02/04/2026, 253 SVHC) Compliant"],
  ["RoHS Compliance", "RoHS 3 (2015/863/EU) Compliant"],
  ["Schedule B Number", "731829.0000"],
  ["U.S.–Mexico–Canada Agreement (USMCA) Qualifying", "No"],
];

/** The live h1 + h3 for `PIN_95755A481`. The h1 alone says "Heavy Duty Coiled Spring Pin" — the
 * duty IS in the title here, but detection must not rely on that: `91611A079`'s title carries no
 * duty at all, and titles are the thing that has misled this project twice (§0a-10, §0a-21). */
export const PIN_95755A481_TITLE = "Heavy Duty Coiled Spring Pin";

/* 98380A470 — Ø1/8" x 3/8" 416 stainless dowel pin, `Military Specification: MS16555-625`.
 *
 * ⚠⚠ TRANSCRIBED VERBATIM FROM NIV'S LIVE SCREENSHOT (2026-09-16), row for row, in the page's own
 * order, and that is not a formality. The `98108A210` fixture of v0.9.27 INVENTED a top-level
 * `Diameter` row McMaster does not print, so every SERVE test passed while every real page failed
 * (MEMORY, v0.9.28). A fixture that drifts from the page tests nothing but itself.
 *
 * ⭐ NOTE WHAT IS ABSENT: there is **no `Specifications Met` row**. The governing standard is in
 * `Military Specification`, which is exactly the column the `Mil. Spec.` bug proved nothing read
 * (`detect.ts` §165) — so this fixture also pins that the MIL path, not the `Specifications Met`
 * path, is what carries this page.
 * ⭐ And `Diameter Tolerance` IS printed, so the diameter must keep deferring to the page; the
 * only thing the panel may add here is the length. */
export const DOWEL_MS16555_98380A470: SpecRow[] = [
  ["Tolerance Rating", "Standard"],
  ["Fastener Head Type", "Plain"],
  ["Material", "416 Stainless Steel"],
  ["Diameter", "1/8\""],
  ["Diameter Tolerance", "0.0001\" to 0.0003\""],
  ["Length", "3/8\""],
  ["Double Shear Breaking Strength", "1,800 lbf"],
  ["Minimum Hardness", "Rockwell C36"],
  ["Military Specification", "MS16555-625"],
  ["Certificate Form", "Digital"],
  ["Certificate Type", "Material Certificate with Traceable Lot Number"],
  ["End Shape", "Chamfer"],
  ["End Type", "Plain"],
  ["Passivation", "Passivated"],
  ["Performance", "High Strength, Corrosion Resistant, Machinable"],
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Plain"],
  ["System of Measurement", "Inch"],
  ["Country of Origin", "United States"],
  ["DFARS Compliance", "Specialty Metals Compliant (252.225-7009)"],
  ["Export Control Classification Number (ECCN)", "EAR99"],
  ["REACH Compliance", "REACH (EC 1907/2006) (02/04/2026, 253 SVHC) Compliant"],
  ["RoHS Compliance", "RoHS 3 (2015/863/EU) Compliant"],
  ["Schedule B Number", "731829.0000"],
  ["U.S.–Mexico–Canada Agreement (USMCA) Qualifying", "Yes"],
];

/** The live h1 + subtitle for `DOWEL_MS16555_98380A470`. */
export const DOWEL_MS16555_98380A470_TITLE = "416 Stainless Steel Dowel Pin";

/* 5429N116 — Ø2.5 mm x 20 mm zinc-plated FULLY GROOVED dowel pin, `Specifications Met: ISO 8744`.
 *
 * ⚠⚠ TRANSCRIBED VERBATIM FROM NIV'S LIVE SCREENSHOT (2026-09-16). He has now sent this leaf three
 * times across three versions, so it is worth having as a fixture rather than a memory.
 *
 * ⭐ WHY THIS SHAPE MATTERS, beyond the wording it pins. The page carries a top-level `Diameter`
 * AND a `Nominal` group AND a `Maximum` group, each group holding its own `Diameter` and
 * `Diameter Tolerance`. That is the structure that broke v0.9.27's grooved-head serve, where
 * `detectNominalInch()` read only a top-level `Diameter` and real pages had none (MEMORY, v0.9.28).
 * Here BOTH exist and they do NOT agree — top-level and `Nominal` say 2.5 mm, `Maximum` says
 * 2.65 mm, which is the expanded diameter across the grooves. Anything that reads "the" diameter
 * off this page without saying which one is already wrong.
 * ⭐ And McMaster prints TWO diameter tolerances (`-0.025 to 0` nominal, `-0.05 to 0.05` maximum),
 * which is why this leaf is a §4b "nothing to add" page and not a serve: the numbers are there.
 * The LENGTH tolerance is the only gap, and ISO 8744's length table is one we do not hold. */
export const DOWEL_GROOVED_5429N116: SpecRow[] = [
  ["Tolerance Rating", "Standard"],
  ["Groove Coverage", "Full"],
  ["Fastener Head Type", "Plain"],
  ["Material", "Zinc-Plated Carbon Steel"],
  ["Diameter", "2.5 mm"],
  ["Length", "20 mm"],
  ["Nominal", ""],
  ["Diameter", "2.5 mm", true],
  ["Diameter Tolerance", "-0.025 mm to 0 mm", true],
  ["Maximum", ""],
  ["Diameter", "2.65 mm", true],
  ["Diameter Tolerance", "-0.05 mm to 0.05 mm", true],
  ["Groove Type", "Tapered"],
  ["Double Shear Breaking Strength", "950 lbf"],
  ["Minimum Hardness", "Rockwell B68"],
  ["Specifications Met", "ISO 8744"],
  ["End Shape", "Chamfer"],
  ["End Type", "Plain"],
  ["Groove Location", "Full"],
  ["Pin Type", "Dowel"],
  ["Shaft Type", "Grooved"],
  ["Steel Grade", "12L13 Carbon Steel"],
  ["System of Measurement", "Metric"],
  ["Country of Origin", "France"],
  ["DFARS Compliance", "Specialty Metals COTS-Exempt"],
  ["Export Control Classification Number (ECCN)", "EAR99"],
  ["REACH Compliance", "REACH (EC 1907/2006) (01/21/2025, 247 SVHC) Compliant"],
  ["RoHS Compliance", "RoHS 3 (2015/863/EU) Compliant"],
  ["Schedule B Number", "731829.0000"],
  ["U.S.–Mexico–Canada Agreement (USMCA) Qualifying", "No"],
];

/** The live h1 for `DOWEL_GROOVED_5429N116`. */
export const DOWEL_GROOVED_5429N116_TITLE = "Zinc-Plated Carbon Steel Fully Grooved Dowel Pins";
