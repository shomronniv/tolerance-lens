/* Presentation contracts that live in `static/content.css`.
 *
 * ⚠⚠ READ THIS BEFORE TRUSTING THIS FILE. A test can assert that a CSS RULE EXISTS. It cannot
 * assert that the panel LOOKS right — jsdom has no layout engine, so nothing here measures a
 * column, and no assertion in this project has ever caught a presentation defect. Every one of
 * them (the `TOL MM` header §0a-24, the reversed limits pair §0a-36, the inch page answering in
 * millimetres, and now the wrapped numbers) was found by Niv looking at a screen.
 *
 * ⇒ What these tests ARE: a ratchet. Each rule below was written to fix a defect that reached a
 * live panel. Deleting one silently would re-open that defect and nothing else would notice.
 * ⇒ What they are NOT: evidence that the panel renders correctly. That is C5's job, and only C5's.
 *
 * 📌 This is the §0a-43 lesson stated as policy: a green suite is evidence about the assertions,
 * not about the code.
 */
import { describe, it, expect } from "vitest";
/* Read from disk rather than imported: vitest stubs CSS imports to an empty string, so an
 * `import ... ?raw` here would silently assert against "" and every rule below would fail —
 * or worse, a negative assertion would pass for the wrong reason. This reads the SHIPPING
 * stylesheet (`static/` is copied verbatim into `dist/` by `build.mjs`). */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CSS = readFileSync(fileURLToPath(new URL("../static/content.css", import.meta.url)), "utf8");

/** CSS with comments stripped — every assertion below must match a real RULE, never the prose in a
 *  comment that happens to quote it. (A test that passes because it found its own documentation is
 *  the §0a-43 trap in miniature.) */
const RULES = CSS.replace(/\/\*[\s\S]*?\*\//g, "");

describe("the numeric cells can never split a value across lines (v0.9.17)", () => {
  it("forbids wrapping inside a table cell", () => {
    expect(RULES).toMatch(
      /table\.mtol-tbl th,\s*table\.mtol-tbl td\s*\{[^}]*white-space:\s*nowrap/,
    );
  });

  it("still lets the dimension NAME wrap — it is prose, not a number", () => {
    expect(RULES).toMatch(
      /table\.mtol-dims th:nth-child\(2\),\s*table\.mtol-dims td:nth-child\(2\)\s*\{[^}]*white-space:\s*normal/,
    );
  });

  /* ⭐ The nowrap rule above is only safe because the panel is wide enough to honour it. If someone
   * narrows the panel back toward 360px, the numbers stop wrapping and start being CLIPPED or
   * pushed into a horizontal scroll instead — a different, quieter version of the same bug.
   * The floor is derived from the widest row the table can render today: an inch dowel pin at
   * `0.0000 / -0.0002` + `0.2498–0.2500`, which needs ~380px of table plus the body's 28px padding. */
  it("keeps the panel wide enough for an inch row to fit on one line", () => {
    const m = RULES.match(/#mtol-panel\s*\{[^}]*?width:\s*(\d+)px/);
    expect(m, "#mtol-panel must declare an explicit px width").not.toBeNull();
    expect(Number(m![1])).toBeGreaterThanOrEqual(420);
  });

  it("caps the panel to the viewport so a narrow window cannot push it off screen", () => {
    expect(RULES).toMatch(/#mtol-panel\s*\{[^}]*max-width:\s*calc\(100vw/);
  });
});

/* The §0a-24 defect, pinned where it actually lives. `dimensions.ts` emits the unit inside
 * `<span class="u">`; that span is worthless unless the CSS opts it out of the uppercasing, because
 * CSS maps µ (U+00B5) to Μ (U+039C GREEK CAPITAL MU) and a micrometre column then claims
 * millimetres — 1000× wrong, and invisible to every test that reads the emitted HTML. */
/*
 * ⭐ NINTH CONSECUTIVE DEFECT FOUND BY LOOKING — gate C5 on `98105A055`, 2026-08-15.
 *
 * ISO 2338's length symbol is `l`, and the panel printed it upright in a sans-serif face beside the
 * label: **"Length l"**. In that face `l`, `I` and `1` are the same glyph, so on a panel whose only
 * job is engineering numbers the symbol reads as a typo or a row index. ⚠ Nothing in the suite could
 * see it — the DOM text was correct, and it was correct in every earlier C5 too. It took the MIL
 * branch, the first row in this leaf to pair a symbol'd length with an unsymbol'd diameter, to make
 * the asymmetry visible.
 *
 * ⇒ Italic is not decoration here: it is what disambiguates the glyph, and ISO 80000-2 sets a
 * quantity symbol in italic anyway, so the fix is the correct typography rather than a workaround.
 * ⛔ It needs its OWN class. `.sub` wraps whole sentences elsewhere in the panel, so italicising
 * that would tip the prose over too.
 */
describe("a dimension's symbol is italic, and is not `.sub` (v0.9.22)", () => {
  it("sets the symbol in italic", () => {
    expect(RULES).toMatch(/\.mtol-sym\s*\{[^}]*font-style:\s*italic/);
  });

  it("does NOT italicise .sub — it carries prose, not symbols", () => {
    const sub = RULES.match(/\.mtol-result\s+\.sub\s*\{[^}]*\}/)?.[0] ?? "";
    expect(sub).not.toMatch(/font-style:\s*italic/);
  });

  /* The symbol must stay muted and small like it was — the fix is legibility, not emphasis. */
  it("keeps the symbol muted and small, as it was under .sub", () => {
    const sym = RULES.match(/\.mtol-sym\s*\{[^}]*\}/)?.[0] ?? "";
    expect(sym).toMatch(/font-size:\s*12px/);
    expect(sym).toMatch(/color:\s*#555/);
  });
});

describe("unit labels are never uppercased (§0a-24)", () => {
  it("opts the unit span out of the header's text-transform", () => {
    expect(RULES).toMatch(/table\.mtol-tbl th \.u\s*\{[^}]*text-transform:\s*none/);
  });

  it("still uppercases the header text itself", () => {
    expect(RULES).toMatch(/table\.mtol-tbl th\s*\{[^}]*text-transform:\s*uppercase/);
  });
});

/* v0.9.53 — the overflow that nowrap makes possible. Measured, not eyeballed: every capture was
 * rendered in Chrome and inch rows ran up to 50 px past the card (`98105A055`, `95755A404`).
 * The real check is `node tools/measurePanelOverflow.mjs` (needs the installed Chrome); these two
 * assertions only stop the fix from being deleted quietly. */
describe("dimension rows fit the panel width (v0.9.53)", () => {
  it("sets the dimension numerals at 12px", () => {
    expect(RULES).toMatch(/table\.mtol-dims td\s*\{[^}]*font-size:\s*12px/);
  });
  it("keeps the side padding at 3px", () => {
    expect(RULES).toMatch(
      /table\.mtol-dims th,\s*table\.mtol-dims td\s*\{[^}]*padding-left:\s*3px;[^}]*padding-right:\s*3px/,
    );
  });
});
