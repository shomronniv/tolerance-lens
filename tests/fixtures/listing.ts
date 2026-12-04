/*
 * SHARED LISTING PARSER — reads a McMaster category capture BY COLUMN LABEL, across ALL of its
 * product sub-tables.
 *
 * ⭐⭐⭐ WHY THIS EXISTS (2026-08-14, session 20). Each category test grew its own local
 * `parseListing()`, and every one of them did two unsafe things:
 *   1. **Picked the single largest `<table>`.** The complete `dowel-pins-1` capture holds
 *      **six** product sub-tables (299 `_row_` rows: 38 · 177 · 26 · 15 · 18 · 25). Taking the
 *      largest reads 177 and silently discards 122 — 41% of the leaf, invisibly.
 *   2. **Destructured cells by fixed position** — `[length, printedTol, , hardness, specs, , , sku]`.
 *      Those six sub-tables carry **7, 8, 9, 9, 10 and 11 columns**. One extra column (`Mil. Spec.`,
 *      present on some tables and not others) shifts every field after it, so `sku` read the
 *      `Pkg.Qty.` cell and came back `"1"`.
 *
 * ⭐ This is the SAME DEFECT CLASS as the original `getSpecs()` line-pairing bug and as the
 * `Mil. Spec.` column that re-opened the undersized leaf: **a position is not a field.** Gate C0
 * already says "enumerate the columns that carry a standard, from the table HEADER". This module is
 * that rule, executed instead of remembered.
 *
 * ⛔ Do not add a "just use table N" escape hatch. If a capture's shape defeats this parser, that is
 * a finding about the capture, not a reason to hand-pick a table.
 */

/** A McMaster part number as it appears in a listing cell: 90145A106, 98385A120, 5972K242. */
const SKU_RE = /^\d{4,6}[A-Z]\d{1,4}$/;

export interface ListingRow {
  /** Index of the sub-table this row came from, in document order. */
  table: number;
  sku: string;
  /**
   * Which repeated column-group this product came from, named from the table's grouping header
   * row ("0.001\" Oversize"). "" when the table has no repeated groups.
   *
   * ⭐ The oversized leaf puts TWO products on one `<tr>` — `0.001"` and `0.002"` oversize, each
   * with its own `Dia. Tolerance`, `Pkg.Qty.` and part number. 107 rows carry 147 SKUs. Reading
   * one product per row loses 40 of them, and reading only the first `Dia. Tolerance` attributes
   * the 0.001" band to the 0.002" pin.
   */
  variant: string;
  /** Material inherited from the nearest preceding material pivot row. */
  material: string;
  /** Diameter inherited from the nearest preceding diameter pivot row, verbatim ("4 mm", "1/4\""). */
  dia: string;
  diaMm: number | null;
  diaIn: number | null;
  /** Raw cell text, in document order. Prefer `get()`. */
  cells: string[];
  /** Column label -> value, from this sub-table's own header row. */
  fields: Record<string, string>;
  /** First non-empty value among the given column labels. "" if none carry a value. */
  get(...labels: string[]): string;
  /** True if this sub-table has a column with any of these labels at all. */
  has(...labels: string[]): boolean;
}

/** Parse "1 1/4", "3/32", "4" -> number. */
export function fraction(s: string): number {
  const mixed = s.match(/(\d+)\s+(\d+)\s*\/\s*(\d+)/);
  if (mixed) return parseInt(mixed[1]!, 10) + parseInt(mixed[2]!, 10) / parseInt(mixed[3]!, 10);
  const f = s.match(/(\d+)\s*\/\s*(\d+)/);
  if (f) return parseInt(f[1]!, 10) / parseInt(f[2]!, 10);
  return parseFloat(s);
}

const text = (el: Element): string => (el.textContent || "").replace(/\s+/g, " ").trim();
const cellsOf = (tr: Element): string[] => [...tr.children].map(text);

/**
 * Column labels for a sub-table, aligned to ROW cell indices.
 *
 * ⚠ Two shifts, both real and both load-bearing:
 *  - A header row carries one extra leading cell (the pivot/indent column) that data rows do not,
 *    so label i describes row cell i-1.
 *  - A table may carry MORE THAN ONE header row: the oversized leaf has a grouping row
 *    (`0.001" Oversize` / `0.002" Oversize`) above the detail row. The LAST header row is the one
 *    that names columns.
 */
function labelsFor(table: Element): string[] {
  const headers = [...table.querySelectorAll("tr")].filter((tr) =>
    /_headerRow_/.test((tr.className || "").toString()),
  );
  if (!headers.length) return [];
  return cellsOf(headers[headers.length - 1]!).slice(1);
}

/** Names of the repeated column-groups, from the grouping header row above the detail row. */
function groupNamesFor(table: Element): string[] {
  const headers = [...table.querySelectorAll("tr")].filter((tr) =>
    /_headerRow_/.test((tr.className || "").toString()),
  );
  if (headers.length < 2) return [];
  return cellsOf(headers[0]!).filter(Boolean);
}

interface Segment {
  /** Column indices belonging to this product, shared prefix included. */
  idx: number[];
  name: string;
}

/**
 * Split a sub-table's columns into one segment per product.
 *
 * A table that lists two variants side by side REPEATS its column labels
 * (`… Dia. Tolerance · Pkg.Qty. · Pkg. · Dia. Tolerance · Pkg.Qty. · Pkg. …`). The first repeat
 * marks where the second product begins; everything before the first occurrence of that label
 * (`Lg.`, `Min.Hardness`) is shared by both.
 *
 * ⛔ Do not special-case `Dia. Tolerance`. The signal is "a label occurred twice", not which label.
 */
function segmentsFor(labels: string[], groups: string[]): Segment[] {
  const counts = new Map<string, number>();
  for (const l of labels) if (l) counts.set(l, (counts.get(l) || 0) + 1);

  let repeated = "";
  for (const l of labels) {
    if (l && counts.get(l)! > 1) {
      repeated = l;
      break;
    }
  }
  const all = labels.map((_, i) => i);
  if (!repeated) return [{ idx: all, name: "" }];

  const starts = labels.map((l, i) => (l === repeated ? i : -1)).filter((i) => i >= 0);
  const shared = all.slice(0, starts[0]!);

  return starts.map((s, n) => ({
    idx: [...shared, ...all.slice(s, starts[n + 1] ?? labels.length)],
    name: groups[n] ?? "",
  }));
}

/**
 * Every product row in the document, from every sub-table, with its stacked material/diameter
 * context and its own table's column labels.
 *
 * McMaster stacks a listing: a `stackPivotRow` announces either a MATERIAL ("18-8 Stainless Steel")
 * or a DIAMETER ("4 mm Diameter"), and the `_row_` entries beneath inherit both. The diameter is
 * never in the row itself.
 */
export function parseListing(doc: Document): ListingRow[] {
  const rows: ListingRow[] = [];

  const tables = [...doc.querySelectorAll("table")].filter((t) =>
    [...t.querySelectorAll("tr")].some((tr) => /_row_/.test((tr.className || "").toString())),
  );

  tables.forEach((table, tableIdx) => {
    const labels = labelsFor(table);
    const segments = segmentsFor(labels, groupNamesFor(table));
    let material = "";
    let dia = "";
    let diaMm: number | null = null;
    let diaIn: number | null = null;

    /* ⭐⭐⭐ A REPEATED LABEL IS NOT ALWAYS A NEW PRODUCT (2026-08-19, session 23,
     * `partially-grooved-dowel-pins~~`). The oversized leaf repeats its columns because a row can
     * list TWO PRODUCTS (`0.001"` and `0.002"` oversize, each its own SKU). This leaf repeats
     * `Dia.` / `Dia. Tolerance` because it reports the SAME dimension TWICE — once under a
     * `Nominal` group header, once under `Max.` — for ONE product, ONE SKU. Splitting on the
     * repeat unconditionally, as `segmentsFor` alone does, puts the SKU (a *shared trailing*
     * column, after the `Max.` group) only in the last segment and silently drops the `Nominal`
     * reading of both `Dia.` and `Dia. Tolerance` — the `Nominal` segment never finds a SKU, so its
     * fields are never used.
     *
     * ⇒ The signal is a property of the TABLE, not of any one row: does ANY row in this table ever
     * carry more than one SKU-shaped cell across its segments? On the oversized leaf, some sizes
     * are stocked in only one of the two oversize bands — a row with just ONE real SKU there is a
     * legitimate single-variant row, not evidence the table is "one product, multiple readings".
     * Deciding per-row on SKU count alone mis-reads exactly those rows as the wrong case (checked:
     * it silently merged 33 genuine two-variant oversized rows down to one, corrupting their bands).
     * A table only reports one product per row multiple ways if NO row anywhere in it ever shows
     * two SKUs at once. */
    const rowTrs = [...table.querySelectorAll("tr")].filter((tr) =>
      /_row_/.test((tr.className || "").toString()),
    );
    const isGroupedReadingTable =
      segments.length > 1 &&
      !rowTrs.some((tr) => {
        const c = cellsOf(tr);
        return (
          segments.filter((seg) => seg.idx.some((i) => SKU_RE.test(c[i] ?? ""))).length > 1
        );
      });

    for (const tr of table.querySelectorAll("tr")) {
      const cls = (tr.className || "").toString();

      if (/stackPivotRow/.test(cls)) {
        const joined = cellsOf(tr).join(" ").replace(/\|/g, "").trim();
        const d = joined.match(/^([\d./\s-]+)\s*(mm|")\s*Diameter/);
        if (d) {
          dia = joined.replace(/\s*Diameter.*/, "").trim();
          if (d[2] === "mm") {
            diaMm = parseFloat(d[1]!);
            diaIn = null;
          } else {
            diaIn = fraction(dia);
            diaMm = null;
          }
        } else if (joined) {
          /* A new material heading opens a fresh diameter block. Carrying the previous material's
           * diameter across would attribute rows to the wrong nominal — the exact failure the
           * pivot-context comment warns about. */
          material = joined;
          dia = "";
          diaMm = null;
          diaIn = null;
        }
        continue;
      }

      if (!/_row_/.test(cls)) continue;
      const cells = cellsOf(tr);

      if (isGroupedReadingTable) {
        /* One product, columns grouped by READING, not by variant. Merge every segment's fields
         * into ONE row. A label is prefixed with its segment's group name ONLY when the HEADER ROW
         * itself carries that label more than once (`Dia.` appears twice — once under `Nominal`,
         * once under `Max.` — so it becomes `Nominal Dia.` / `Max Dia.`). A label the header names
         * only once — a shared leading column like `Lg.`, or a shared trailing one like
         * `Specs. Met` — is never prefixed: `segmentsFor` copies a shared LEADING column's index
         * into every segment's `idx` by construction, and a shared TRAILING column's index ends up
         * living only in the last segment's `idx`, but in neither case does the header repeat the
         * label, so counting by segment membership over- or under-counts. Counting occurrences in
         * `labels` itself — the actual header cells — is the one count that means "genuinely
         * ambiguous", and it is also what keeps a plain `Lg.` / `Specs. Met` key available for
         * downstream consumers (`r.get("Lg.")` in `tools/triage.mjs`) instead of silently removing it. */
        const labelCount = new Map<string, number>();
        for (const l of labels) if (l) labelCount.set(l, (labelCount.get(l) ?? 0) + 1);

        const sku = segments
          .map((seg) => seg.idx.map((i) => cells[i] ?? "").find((c) => SKU_RE.test(c)) || "")
          .find(Boolean) || "";
        if (!sku) continue;

        const fields: Record<string, string> = {};
        for (const seg of segments) {
          for (const i of seg.idx) {
            const label = labels[i];
            if (!label) continue;
            const ambiguous = (labelCount.get(label) ?? 0) > 1;
            const key = seg.name && ambiguous ? `${seg.name} ${label}` : label;
            if (fields[key] === undefined) fields[key] = cells[i] ?? "";
          }
        }

        rows.push({
          table: tableIdx,
          sku,
          variant: "",
          material,
          dia,
          diaMm,
          diaIn,
          cells,
          fields,
          get(...names: string[]) {
            for (const n of names) if (fields[n]) return fields[n]!;
            return "";
          },
          has(...names: string[]) {
            return names.some((n) => fields[n] !== undefined);
          },
        });
        continue;
      }

      for (const seg of segments) {
        /* ⭐ The SKU column carries NO header label on any capture seen so far, so it cannot be
         * looked up by name and must not be looked up by index. Find it by the shape of a McMaster
         * part number — the one thing stable across all six sub-table layouts. Scoped to the
         * segment, so a two-variant row yields one product per variant. A segment whose SKU cell is
         * a placeholder ("———") is a variant this size is not made in, and is skipped. */
        const sku = seg.idx.map((i) => cells[i] ?? "").find((c) => SKU_RE.test(c)) || "";
        if (!sku) continue;

        const fields: Record<string, string> = {};
        for (const i of seg.idx) {
          const label = labels[i];
          if (label && fields[label] === undefined) fields[label] = cells[i] ?? "";
        }

        rows.push({
          table: tableIdx,
          sku,
          variant: seg.name,
          material,
          dia,
          diaMm,
          diaIn,
          cells,
          fields,
          get(...names: string[]) {
            for (const n of names) if (fields[n]) return fields[n]!;
            return "";
          },
          has(...names: string[]) {
            return names.some((n) => fields[n] !== undefined);
          },
        });
      }
    }
  });

  return rows;
}

/** Load a capture's raw outerHTML into the jsdom document, then parse it. */
export function parseCapture(html: string): ListingRow[] {
  document.documentElement.innerHTML = html
    .replace(/^[\s\S]*?<html[^>]*>/i, "")
    .replace(/<\/html>\s*$/i, "");
  return parseListing(document);
}

/**
 * ⭐⭐⭐ THE LISTING'S OWN PRODUCT TOTAL — the only number that may be used to judge whether a
 * capture is COMPLETE.
 *
 * This is the "a count is not evidence until you know what it counts" rule, executed instead of
 * remembered. It cost sessions 19 and 20 two wrong coverage claims in both directions.
 *
 * The leaf total is the **capital-P `N Products`** that McMaster renders beside its
 * "Help me decide (beta)" tool, immediately before `#BreadcrumbTool`. Every other
 * `n products` string on the page is **lowercase** and is a FACET blurb, e.g.
 * "Create a vent for easier installation in blind holes 140 products". Verified across all six
 * captures: each contains exactly ONE capital-P match, and it is the leaf total every time.
 *
 * ⛔ Do NOT take the largest number on the page. That is precisely the bug: on `dowel-pins-1` the
 * largest is 2,321 (correct by luck), but on the family page it is 3,494 — the parent — and reading
 * it as the page's own total produced a wrong claim that then had to be retracted twice.
 *
 * ⚠ `tools/sliceCapture.js` reimplements this rule in-page (CSP forbids `eval`, so the browser
 * snippet cannot import this module). **This function is the canonical definition**; if the two
 * ever disagree, this one is right and the snippet is the bug.
 */
export function labelledTotal(doc: Document = document): number | null {
  for (const el of doc.querySelectorAll("*")) {
    if (el.children.length) continue;
    const m = (el.textContent || "").trim().match(/^([\d,]+)\s+Products$/); // capital P, whole string
    if (m) return parseInt(m[1]!.replace(/,/g, ""), 10);
  }
  return null;
}

/**
 * ⭐⭐⭐ THE FILTER PANEL, READ AS FIELDS — gate C0's sub-family inventory.
 *
 * McMaster's left `Filter by` panel is `#SpecSrch_Cntnr`, holding one `div[id^="attributeId_"]`
 * block per facet. Each block carries its human-readable NAME in `._attributeName_…` and one anchor
 * per value, whose `href` is the facet's URL segment (`system-of-measurement~inch/`) and whose
 * `._specName_…` is the value's label ("Inch").
 *
 * ⛔ DO NOT enumerate facets by scraping every `href` on the page for a `name~value` shape. That is
 * **a pattern match, not a field** — the rule this project has now paid for three times — and it
 * demonstrably lies: on the undersized captures it reports 24 and 22 `diameter` values against the
 * panel's actual 19, because it also catches the decimal ALIASES McMaster embeds elsewhere
 * (`diameter~1-8-1/diameter~0-125/`) and the sibling-NODE links (`dowel-pins-3~certification~…`),
 * which are not this leaf's facets at all.
 *
 * ⚠ A facet list is a property of **the capture**, not of the leaf: two passes over the same URL
 * offer different filter panels. Use `unionInventory()` across every capture of a leaf.
 */
export interface Facet {
  /** Human-readable name from the panel header, e.g. "Military Specification". */
  name: string;
  /** URL segment slug, e.g. "military-specification". Derived from the values' hrefs. */
  slug: string;
  /**
   * The facet's values, one per anchor, identified by the anchor's FIRST segment
   * ("mil-p-21143-2-50", "5-16").
   *
   * ⭐⭐ AN ALIAS IS NOT A VALUE. One anchor may stack several segments: McMaster writes the 1/8"
   * diameter as `diameter~1-8-1/diameter~0-125/` — the fraction and its decimal spelling, one
   * anchor, ONE size. Worse, the spelling is not stable **between captures of the same leaf**: the
   * 5/16" diameter is `5-16/0-3125` on the 2026-08-10 pass and plain `5-16` on 2026-08-11.
   * ⇒ Keying a value by the whole href makes two captures of an identical 19-size facet union to
   * 21, inventing two sizes that do not exist. Extra spellings live in `aliases`.
   * ⛔ And dropping compound anchors as "malformed" instead loses three real diameters. Neither
   * shortcut is safe; read the first segment and keep the rest.
   */
  values: string[];
  /** Extra spellings of a value, keyed by the value slug. Usually empty. */
  aliases: Record<string, string[]>;
  /** Value labels as McMaster prints them, aligned with `values`. */
  labels: string[];
}

export function facetInventory(doc: Document = document): Facet[] {
  const panel = doc.querySelector("#SpecSrch_Cntnr");
  if (!panel) return [];

  const out: Facet[] = [];
  for (const block of panel.querySelectorAll('div[id^="attributeId_"]')) {
    const nameEl = [...block.querySelectorAll("div")].find((d) =>
      /_attributeName_/.test((d.className || "").toString()),
    );
    const name = nameEl ? text(nameEl) : "";

    const values: string[] = [];
    const labels: string[] = [];
    const aliases: Record<string, string[]> = {};
    let slug = "";
    for (const a of block.querySelectorAll("a[href]")) {
      const href = (a.getAttribute("href") || "").replace(/\/$/, "");
      if (!href || href.includes("~~")) continue;

      /* Every segment must be `<same-slug>~<value>`. A compound anchor is one value with an alias
       * (`diameter~1-8-1/diameter~0-125`); a sibling-NODE link is not
       * (`dowel-pins-3~certification~mil-spec` — its key is the node, and it repeats no slug). */
      const parts = href.split("/");
      const keys: string[] = [];
      const vals: string[] = [];
      for (const p of parts) {
        const i = p.indexOf("~");
        if (i < 1) break;
        keys.push(p.slice(0, i));
        vals.push(p.slice(i + 1));
      }
      if (keys.length !== parts.length || !vals.every(Boolean)) continue;
      if (!keys.every((k) => /^[a-z][a-z0-9-]*$/.test(k) && k === keys[0])) continue;

      slug ||= keys[0]!;
      /* Same slug only: a block never mixes facets, and a stray link would corrupt the inventory. */
      if (keys[0] !== slug) continue;
      const value = vals[0]!;
      if (values.includes(value)) continue;
      values.push(value);
      if (vals.length > 1) aliases[value] = vals.slice(1);
      const labelEl = [...a.querySelectorAll("div")].find((d) =>
        /_specName_/.test((d.className || "").toString()),
      );
      labels.push(labelEl ? text(labelEl) : "");
    }
    if (!name && !values.length) continue;
    out.push({ name, slug, values, labels, aliases });
  }
  return out;
}

/**
 * Merge the facet inventories of several captures of the SAME leaf into one, by facet name.
 * This is what gate C0 must be signed against — never a single capture's panel.
 */
export function unionInventory(...inventories: Facet[][]): Facet[] {
  const byName = new Map<string, Facet>();
  for (const inv of inventories) {
    for (const f of inv) {
      const prev = byName.get(f.name);
      if (!prev) {
        byName.set(f.name, {
          ...f,
          values: [...f.values],
          labels: [...f.labels],
          aliases: { ...f.aliases },
        });
        continue;
      }
      f.values.forEach((v, i) => {
        if (!prev.values.includes(v)) {
          prev.values.push(v);
          prev.labels.push(f.labels[i] ?? "");
        }
        /* An alias seen on one capture and not the other is a spelling, not a new value. */
        const extra = f.aliases[v];
        if (extra) prev.aliases[v] = [...new Set([...(prev.aliases[v] ?? []), ...extra])];
      });
      prev.slug ||= f.slug;
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** McMaster prints DEVIATIONS ("0.002 mm to 0.008 mm"), in mm or inches. Returns µm. */
export function printedUm(v: string): { lo: number; hi: number } | null {
  const mm = v.match(/(-?[\d.]+)\s*mm\s*to\s*(-?[\d.]+)\s*mm/i);
  const inch = mm ? null : v.match(/(-?[\d.]+)\s*"\s*to\s*(-?[\d.]+)\s*"/);
  const m = mm || inch;
  if (!m) return null;
  const scale = mm ? 1000 : 25400;
  return { lo: parseFloat(m[1]!) * scale, hi: parseFloat(m[2]!) * scale };
}
