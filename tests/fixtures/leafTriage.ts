/* ══════════════════════════════════════════════════════════════════════════════════════════════
 * SHARED LEAF-CLOSURE ASSERTIONS — the gates every dowel-pin leaf has to pass, written once.
 *
 * Three leaves (`oversized`, `partially-grooved`, `plastic`) have now closed as DECISION-4b
 * "nothing to add" leaves, and each one grew its own 100–250-line test file asserting largely the
 * same things: the capture equals the leaf's own labelled total, the SKUs are well-formed and
 * unique, the facets are enumerated rather than spot-checked, the standard-carrying columns are
 * named from the TABLE HEADER, the triage adds up, and every row renders `no spec` + "nothing to
 * add" without echoing McMaster's number or inventing a fit class.
 *
 * ⭐ WHY THIS IS WORTH EXTRACTING, AND THE PROJECT'S OWN REASON FOR IT: *"the third copy of a rule
 * is where the rule stops being applied"* — the note above `tests/fixtures/listing.ts`'s import in
 * `undersizedCategory.dom.test.ts`, written after the `dowel-pins-1` oracle kept a stale positional
 * parser and silently read 177 of 299 rows. These assertions are now on their third copy. Ten
 * leaves remain; on current form that would be thirteen.
 *
 * ⚠ WHAT THIS DELIBERATELY DOES NOT DO. It asserts the SHAPE of a closure, never its VERDICT. Each
 * leaf still has to state its own triage numbers, its own facet count, its own citation counts and
 * its own quirks — because those are findings, and a helper that guessed them would turn a gate
 * into a rubber stamp. ⛔ It is also not a substitute for C4 or C5: no helper can look at a screen.
 * ═══════════════════════════════════════════════════════════════════════════════════════════ */
import { expect } from "vitest";

export interface LeafRow {
  sku: string;
  [k: string]: string;
}

export interface LeafFixture {
  _labelledTotal: number;
  _parsedCount: number;
  _facets: Record<string, string[] | number | string>;
  _tableHeader: { labels: string[]; productTables: number; carriesAStandard: string[] };
  _citations: Record<string, number | string>;
  rows: LeafRow[];
}

/** C0, first half — the capture IS the leaf, and its identifiers are real. */
export function assertCaptureIsLeaf(fx: LeafFixture, labelled: number): void {
  expect(fx._labelledTotal, "the leaf's own labelled total").toBe(labelled);
  expect(fx._parsedCount, "parsed count recorded in the fixture").toBe(labelled);
  expect(fx.rows, "rows actually present").toHaveLength(labelled);

  /* ⭐ ASSERT THE SHAPE OF IDENTIFIERS, not just how many. The `Mil. Spec.` column shift produced
   * part numbers like `1` and `100` while every COUNT stayed correct — an assertion comparing one
   * wrong parse against another agreed with itself. A POSITION IS NOT A FIELD. */
  const malformed = fx.rows.filter((r) => !/^\d{4,6}[A-Z]\d{1,4}$/.test(r.sku));
  expect(malformed.map((r) => r.sku), "malformed part numbers").toEqual([]);
  expect(new Set(fx.rows.map((r) => r.sku)).size, "duplicate part numbers").toBe(labelled);
}

/** C0, against the family map — two independent readings of the same leaf must agree. */
export function assertMatchesFamilyMap(
  fx: LeafFixture, slug: string, map: { leaves: Array<{ slug: string; count: number }> },
): void {
  const entry = map.leaves.find((l) => l.slug === slug);
  expect(entry, `${slug} is not in the family map`).toBeTruthy();
  expect(entry!.count, `${slug}: family map disagrees with the capture`).toBe(fx.rows.length);
}

/** C0, second half — which columns carry a standard, answered from the TABLE HEADER.
 *  ⚠ A blank cell and a missing column are different facts, and the filter panel cannot tell you
 *  which you have: on `plastic` the Certificate Type facet and column were DISJOINT. */
export function assertStandardColumns(fx: LeafFixture, expected: string[]): void {
  expect(fx._tableHeader.carriesAStandard, "columns that carry a standard").toEqual(expected);
  if (expected.length === 0) {
    expect(fx._tableHeader.labels).not.toContain("Specs. Met");
    expect(fx._tableHeader.labels).not.toContain("Mil. Spec.");
  }
}

/** C0 — the facet enumeration, as a COUNT plus the presence/absence of a standards facet.
 *  ⭐⭐⭐ A SPOT-CHECK IS NOT AN INVENTORY: this is why the count is asserted, not four samples. */
export function assertFacetInventory(fx: LeafFixture, count: number, citesAStandard: boolean): void {
  const names = Object.keys(fx._facets).filter((k) => !k.startsWith("_"));
  expect(names, "facet blocks enumerated").toHaveLength(count);
  const standardsFacet = names.filter((n) => /^Specifications Met$/i.test(n));
  expect(standardsFacet.length > 0, "presence of a `Specifications Met` facet").toBe(citesAStandard);
}

/** C1/C2 — the triage tally, and the invariant that it partitions the leaf. */
export interface Triage { echo: number; oracle: number; serve: number; none?: number }

export function assertTriage(
  fx: LeafFixture, t: Triage,
  cited: (r: LeafRow) => boolean, printed: (r: LeafRow) => boolean,
): void {
  const echo = fx.rows.filter((r) => !cited(r) && printed(r));
  const oracle = fx.rows.filter((r) => cited(r) && printed(r));
  const serve = fx.rows.filter((r) => cited(r) && !printed(r));
  const none = fx.rows.filter((r) => !cited(r) && !printed(r));

  expect(echo.length, "ECHO").toBe(t.echo);
  expect(oracle.length, "ORACLE").toBe(t.oracle);
  expect(serve.length, "SERVE").toBe(t.serve);
  expect(none.length, "NONE").toBe(t.none ?? 0);

  /* ⭐ THE INVARIANT THAT MAKES THE TALLY MEAN SOMETHING: the four buckets must PARTITION the leaf.
   * A triage whose parts do not sum to the whole is describing some other set of rows. */
  expect(echo.length + oracle.length + serve.length + none.length, "triage must partition the leaf")
    .toBe(fx.rows.length);
}

/** C1/C2 — a leaf that cites nothing must cite nothing ANYWHERE, not merely in its rows. */
export function assertCitesNothing(fx: LeafFixture): void {
  for (const k of ["ASME", "ISO n", "DIN n", "MIL-"]) {
    expect(fx._citations[k], `whole-page count of ${k}`).toBe(0);
  }
  expect(fx._tableHeader.carriesAStandard, "no column carries a standard either").toEqual([]);
}

/** C3 — the sweep. `render` is the leaf's own synthetic-page builder; this only judges the output.
 *  ⛔ THE GUARD AGAINST "show no data" BECOMING "show nothing": a 4b panel must still SAY something. */
/* ⭐ v0.9.29: the headline is no longer one sentence — a page that cites nothing, a non-metal pin,
 * and an echo page each get their own (Niv, 2026-09-05). The caller passes the sentence its leaf
 * must show; the default stays the generic echo headline so existing sweeps keep their meaning. */
export function assertNothingToAddSweep(
  rows: LeafRow[], render: (r: LeafRow) => string,
  headline: RegExp = /Nothing to add on this page/i,
): void {
  const bad: string[] = [];
  for (const r of rows) {
    const t = render(r);
    if (!/no spec/i.test(t)) bad.push(`${r.sku}: no \`no spec\` badge`);
    else if (t.replace(/\s+/g, " ").trim().length < 40) bad.push(`${r.sku}: panel went silent`);
    else if (!headline.test(t)) bad.push(`${r.sku}: no "${headline.source}" line`);
  }
  expect(bad).toEqual([]);
}

/** C3 — no computed ISO 286 band may appear, per row, at that row's own diameter.
 *  ⚠⚠ ASSERT THE NUMBER, NOT THE WORD. `ISO 286` and `m6` may be NAMED — a withhold that explains
 *  what it is refusing to apply is the honest kind. What must never appear is the computed pair. */
export function assertNoComputedBand(
  rows: LeafRow[], render: (r: LeafRow) => string,
  bandFor: (r: LeafRow) => { lo: number; hi: number } | null,
): void {
  const bad: string[] = [];
  for (const r of rows) {
    const band = bandFor(r);
    if (!band) continue;
    const t = render(r);
    for (const dp of [4, 5]) {
      if (t.includes(band.lo.toFixed(dp))) bad.push(`${r.sku}: computed lower ${band.lo.toFixed(dp)}`);
      if (t.includes(band.hi.toFixed(dp))) bad.push(`${r.sku}: computed upper ${band.hi.toFixed(dp)}`);
    }
  }
  expect(bad).toEqual([]);
}
