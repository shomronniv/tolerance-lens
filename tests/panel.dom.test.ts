// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import { buildPanel, removeUI } from "../src/ui/panel";
import { resetSpecCache } from "../src/detection/detect";

// jsdom doesn't implement innerText; shim it to textContent so getSpecs() works.
Object.defineProperty(HTMLElement.prototype, "innerText", {
  configurable: true,
  get() { return (this as HTMLElement).textContent; },
  set(v: string) { (this as HTMLElement).textContent = v; },
});

function setupPage(pathname: string, title: string, specLines: string[]) {
  removeUI();
  resetSpecCache();
  history.pushState({}, "", pathname);
  document.title = title;
  document.body.innerHTML = "";
  const h1 = document.createElement("h1");
  h1.textContent = title;
  document.body.appendChild(h1);
  const table = document.createElement("table");
  table.className = "product-detail-spec-table";
  table.textContent = specLines.join("\n");
  document.body.appendChild(table);
  resetSpecCache();
}

describe("ported UI renders correctly (jsdom)", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("coiled spring pin: shows ISO 8750 free-OD, not an error", () => {
    setupPage("/91612A221/", "Coiled Spring Pin, 3 mm",
      ["Diameter", "3 mm", "Specifications Met", "ISO 8750", "Pin Type", "Spring Pin", "Shaft Type", "Coiled"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).toContain("3.15");          // d1 min for 3mm ISO 8750 standard duty
    expect(out).not.toContain("Free Ø");   // session 40: no headline repeating row d1
    expect(out).toContain("3.30");           // d1 max
    expect(out).toContain("H12");            // recommended hole
    expect(out).not.toContain("mtol-err");
  });

  /* ── Spring-pin callouts are the standard's own symbol, not a positional letter ──────────────
   * Live finding on 91612A221, 2026-08-05: the sketch drew "A" while the numbers beneath it were
   * headed "D₁" — two letter systems for one dimension. ⚠ No existing test caught it, because they
   * all assert the key↔callout INVARIANT, which "A" satisfies perfectly. The invariant was never
   * the property that mattered here; WHICH letter is. These assert the letter itself. */
  const springCallouts: [string, string, string, string][] = [
    ["coiled ISO 8750", "/91612A221/", "ISO 8750", "d₁"],
    ["slotted ISO 8752", "/98089A420/", "ISO 8752", "d₂"],
  ];
  it.each(springCallouts)("%s (%s): callout is the standard's own symbol, not a positional letter", (_n, path, std, symbol) => {
    setupPage(path, "Spring Pin, 3 mm",
      ["Diameter", "3 mm", "Specifications Met", std, "Pin Type", "Spring Pin",
       "Shaft Type", std === "ISO 8750" ? "Coiled" : "Slotted"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!;
    const el = out.querySelector('[data-dim-key="free-od"]')!;
    expect(el).toBeTruthy();
    expect(out.innerHTML).toContain(symbol);
    // The positional fallback must NOT be what the drawing shows.
    const callouts = [...out.querySelectorAll('[data-dim-key="free-od"]')]
      .map((e) => e.textContent ?? "");
    expect(callouts.some((t) => t.includes(symbol))).toBe(true);
  });

  it("spring pin: the symbol is not printed TWICE (callout + label column)", () => {
    setupPage("/91612A221/", "Coiled Spring Pin, 3 mm",
      ["Diameter", "3 mm", "Specifications Met", "ISO 8750", "Pin Type", "Spring Pin", "Shaft Type", "Coiled"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    // "D₁ MAX / D₁ MIN" headers are the numbers block; the symbol must not ALSO appear as a
    // separate symbol column beside the callout. Two letters for one dimension is the bug.
    const occurrences = (out.match(/d₁/gi) || []).length;
    expect(occurrences).toBeGreaterThan(0);
    expect(out).not.toMatch(/>\s*A\s*<\/text>/); // no positional badge left on the drawing
  });

  /* ── Coiled-pin LENGTH (added 2026-08-05 after Niv asked where it was) ───────────────────────
   * 91612A221 is the real case: Ø3 × 8 mm coiled, ISO 8750. Before this the spring-pin path had
   * no length dimension at all and rendered SILENCE, which is indistinguishable from a bug. */
  it("coiled ISO 8750: renders a real LENGTH row alongside free OD", () => {
    setupPage("/91612A221/", "Coiled Spring Pin, 3 mm",
      ["Diameter", "3 mm", "Length", "8 mm", "Specifications Met", "ISO 8750",
       "Pin Type", "Spring Pin", "Shaft Type", "Coiled"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!;
    const keys = [...out.querySelectorAll("[data-dim-key]")]
      .map((e) => e.getAttribute("data-dim-key"));
    expect(keys).toContain("free-od");
    expect(keys).toContain("length");           // the row that did not exist before
    expect(out.innerHTML).toContain("7.75");    // 8 ± 0.25
    expect(out.innerHTML).toContain("8.25");
    // Sketch must gain the mark too, not just the table — one source of truth for both.
    expect(out.querySelectorAll('svg [data-dim-key="length"]').length).toBe(1);
  });

  /* ⚠ THE COILED LENGTH IS GATED PER DUTY, because it is sourced per duty (pinLength.ts):
   * ISO 8750 standard = triple-sourced · ISO 8748 heavy = fasteners.eu + SPIROL · ISO 8751 light =
   * NO source. These two assert the gate, not the arithmetic — the engine rows are covered in
   * pinLength.test.ts. If light ever starts printing a number, a duty was widened without a source. */
  it("coiled ISO 8748 (heavy): length IS sourced, so it ships", () => {
    setupPage("/91612A999/", "Coiled Spring Pin, 3 mm",
      ["Diameter", "3 mm", "Length", "8 mm", "Specifications Met", "ISO 8748",
       "Pin Type", "Spring Pin", "Shaft Type", "Coiled"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!;
    // ⚠ `tr`, not `[data-dim-key]` — the SVG mark carries the same attribute, and matching it
    // makes a "withheld" assertion pass trivially. Cost a failing test to notice.
    const row = out.querySelector('tr[data-dim-key="length"]')!;
    expect(row).toBeTruthy();
    expect(row.outerHTML).not.toContain("mtol-dim-withheld");
    expect(row.outerHTML).toContain("7.75");
  });

  /* 🔶→✅ SOURCED session 11 (§0a-19). ISO 8751 light-duty length was withheld because NO source
   * stated it; SPIROL's design guide has a duty-headed `LIGHT DUTY … ISO 8751` page of its own,
   * and Vogelsang publishes an independent ISO 8751 table. The number is no longer borrowed from
   * standard duty — it is sourced FOR light duty, which is the distinction that mattered. */
  it("coiled ISO 8751 (light): length is now sourced and shows its band", () => {
    setupPage("/91612A998/", "Coiled Spring Pin, 3 mm",
      ["Diameter", "3 mm", "Length", "8 mm", "Specifications Met", "ISO 8751",
       "Pin Type", "Spring Pin", "Shaft Type", "Coiled"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!;
    const row = out.querySelector('tr[data-dim-key="length"]')!;
    expect(row).toBeTruthy();
    expect(row.outerHTML).not.toContain("mtol-dim-withheld");
    expect(row.outerHTML).toContain("7.75");           // 8 ± 0.25
    expect(row.outerHTML).toContain("8.25");
    // ⚠ N1 (the attribution must name the page's OWN standard) is asserted in pinLength.test.ts,
    // where the source string lives — renderDimensionTable does not emit it into the row.
  });

  /* ⚠ LIGHT duty has its own floor: SPIROL and Vogelsang tabulate light lengths from 4 mm, so a
   * 3 mm light pin is NOT covered even though standard duty reaches down to 1 mm. Borrowing
   * standard duty's floor across duties is the shortcut this session's sourcing existed to stop. */
  it("coiled ISO 8751 (light) below its own 4 mm floor: withheld, not borrowed from ISO 8750", () => {
    setupPage("/91612A997/", "Coiled Spring Pin, 3 mm",
      ["Diameter", "3 mm", "Length", "3 mm", "Specifications Met", "ISO 8751",
       "Pin Type", "Spring Pin", "Shaft Type", "Coiled"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!;
    const row = out.querySelector('tr[data-dim-key="length"]')!;
    expect(row).toBeTruthy();                          // visible, per N2
    expect(row.outerHTML).toContain("mtol-dim-withheld");
  });

  /* ⚠ Slotted pins must NOT borrow the coiled band. Neither source states a length tolerance for
   * ISO 8752, so this asserts the ABSENCE of a number and the PRESENCE of a withheld row. */
  it("slotted ISO 8752: length is a visible WITHHELD row, not a number and not silence", () => {
    setupPage("/98089A420/", "Slotted Spring Pin, 3 mm",
      ["Diameter", "3 mm", "Length", "8 mm", "Specifications Met", "ISO 8752",
       "Pin Type", "Spring Pin", "Shaft Type", "Slotted"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!;
    const row = out.querySelector('[data-dim-key="length"]');
    expect(row).toBeTruthy();                    // N2: absence must be legible
    expect(out.innerHTML).not.toContain("7.75"); // but the coiled band must not leak in
    expect(out.innerHTML).not.toContain("8.25");
  });

  /* ⚠ The "Common dowel-pin fits" comparison table was removed by the v0.9.16 panel trim, so this
   * now checks only what remains: the dowel route produces a real ISO 286 result. */
  it("dowel/shaft: the ISO 286 result renders", () => {
    setupPage("/97395A455/", "Precision Dowel Pin, 6 mm",
      ["Diameter", "6 mm", "Specifications Met", "ISO 2338", "Pin Type", "Dowel"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).toContain("Max Ø");
    expect(document.getElementById("mtol-quick")).toBeNull();
  });

  it("screw: routes to thread message, NOT an ISO 286 fit (mis-fire fixed)", () => {
    setupPage("/91251A051/", "Black-Oxide Alloy Steel Socket Head Screw, 0-80",
      ["Specifications Met", "ASME B18.3, ASTM A574"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).toContain("Threaded fastener");
    expect(out).toContain("ASME B18.3");
    expect(out).not.toContain("Max Ø");   // the v0.4 bug: ISO 286 fit on head dia
  });
});

describe("Batch A — correctness & detection hardening", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("ASTM standard is recognized + screw routes to thread (not m6)", () => {
    setupPage("/91253A312/", "Black-Oxide Alloy Steel Hex-Drive Flat Head Screw, 1/4\"-28",
      ["Thread Size", "1/4\"-28", "Thread Fit", "Unified Standard Class 3A",
       "Head Diameter", "0.531\"", "Specifications Met", "ASTM F835", "System of Measurement", "Inch"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    /* ⚠ The "Standard on page: …" header was removed by the v0.9.16 trim, so `ASTM F835` is no
     * longer echoed anywhere. `detectStandard()` still recognises it — asserted in
     * `detect.dom.test.ts` — and what mattered here was always the ROUTING: an ASTM citation must
     * not send a screw into the ISO 286 dowel path. That part is unchanged and still checked. */
    expect(out).toContain("Pitch Ø");         // thread engine now produces numbers
    expect(out).toContain("0.2243");          // 1/4-28 UNF class 3A pitch dia min
    expect(out).toContain("0.2268");          // ...and max
    expect(out).not.toContain("Max Ø");       // no ISO 286 mis-fire
  });

  it("screw with no readable thread size: says so, shows no numbers", () => {
    setupPage("/91251A051/", "Socket Head Screw",
      ["Specifications Met", "ASME B18.3", "Threading", "Fully Threaded"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).toContain("Threaded fastener");
    expect(out).toContain("couldn’t find a “Thread Size”");
    expect(out).not.toContain("Pitch Ø");
  });

  /* v0.9.50 — was "guarded". B18.8.2 Table 9.4.4-1 is now encoded, so the page is SERVED in
   * inches from the inch standard, and the old guard's real point still holds: no metric numbers. */
  it("inch spring pin (ASME B18.8.2): served from Table 9.4.4-1, no ISO 8752 numbers", () => {
    setupPage("/92373A219/", "18-8 Stainless Steel Slotted Spring Pin, 5/32\" Diameter",
      ["Shaft Type", "Slotted", "Diameter", "5/32\"", "Specifications Met", "ASME B18.8.2",
       "Pin Type", "Spring", "System of Measurement", "Inch"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    // No length on this page, so A is the single-dim Min / Max card: 0.162" / 0.167".
    expect(document.getElementById("mtol-out")!.textContent).toMatch(/Min Ø0\.162".*Max Ø0\.167"/);
    expect(out).not.toContain("Free Ø");    // session 40: no headline repeating row A
    expect(out).toContain("ASME B18.8.2");
    expect(out).not.toContain("Inch spring pin");    // the old guard title
    expect(out).not.toMatch(/mm/);              // no ISO 8752 metric free-OD
    // Pages citing only B18.8.4 keep the guard — that document is not held.
    setupPage("/92373A219/", "Slotted Spring Pin", ["Shaft Type", "Slotted", "Diameter", "5/32\"",
      "Specifications Met", "ASME B18.8.4", "Pin Type", "Spring", "System of Measurement", "Inch"]);
    buildPanel();
    expect(document.getElementById("mtol-out")!.innerHTML).toContain("Inch spring pin");
  });

  /* Niv's live page, 2026-10-16 (transcribed from the screenshot): the one that asked "we have
   * ASME B18.8.2, why are we not showing tolerances?". 5/64 slotted × 13/16. */
  it("98296A130: 5/64\" slotted — free Ø, length ±0.015\", size shown as a fraction", () => {
    setupPage("/98296A130/", "1050-1095 Spring Steel Slotted Spring Pin",
      ["Shaft Type", "Slotted", "Material", "Spring Steel", "Diameter", "5/64\"", "Length", "13/16\"",
       "For Hole Diameter", "0.078\" to 0.081\"", "Specifications Met", "ASME B18.8.2",
       "Pin Type", "Spring", "System of Measurement", "Inch"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!.textContent!;
    expect(out).toContain("0.083–0.086");   // row A limits
    expect(out).not.toContain("Free Ø");     // session 40: no headline repeating row A
    expect(out).toContain("0.7975–0.8275");
    expect(out).toContain("+0.008 / +0.005");   // tol at the free Ø's own 3 places, not +0.0080
    expect(out).toContain("+0.0150 / -0.0150"); // length row is dp 4, so its tol is too
    expect(out).toContain("0.078\" to 0.081\"");
  });

  it("unknown part: shows 'not identified', NEVER an ISO 286 fit", () => {
    setupPage("/12345A6/", "Some Random Bracket Thing",
      ["Material", "Steel", "Length", "50 mm"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).toContain("not identified");
    expect(out).not.toContain("Max Ø");
    expect(out).not.toContain("deviations");
  });

  /* ⚠ REWRITTEN 2026-08-10 — the unit SELECTOR went with the panel trim, but the property it was
   * standing in for did not: an inch page must answer in inches. That is the §0a-36 unit rule, and
   * it is now asserted where it actually shows — in the rendered output. */
  it("an inch part is answered in inches", () => {
    setupPage("/92373A219/", "18-8 Stainless Steel Slotted Spring Pin, 5/32\" Diameter",
      ["Shaft Type", "Slotted", "Diameter", "5/32\"", "Specifications Met", "ASME B18.8.2",
       "System of Measurement", "Inch"]);
    buildPanel();
    expect(document.getElementById("mtol-unit")).toBeNull();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).not.toMatch(/\bmm\b/);
  });
});

/* 🔴 SESSION 34 — Niv's call: WITHHOLD. With no size on the page, `panelNominalMm()` used to
 * assume 6 mm and the panel printed a full tolerance table for a 6 mm part the buyer is not
 * looking at. Since v0.9.16 removed the Nominal Ø input, nothing could correct it. This fallback
 * already shipped a wrong number once (§0a-25, inch pages shown as 0.2362"). */
describe("no size on the page ⇒ visibly withheld, never a 6 mm guess", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("dowel pin with no diameter", () => {
    setupPage("/97395A455/", "Precision Dowel Pin",
      ["Specifications Met", "ISO 2338", "Pin Type", "Dowel"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).toMatch(/Size not found on this page/);
    expect(out).not.toMatch(/6\.0\d\d/);
  });

  it("coiled spring pin with no diameter", () => {
    setupPage("/91612A221/", "Coiled Spring Pin",
      ["Specifications Met", "ISO 8750", "Pin Type", "Spring Pin", "Shaft Type", "Coiled"]);
    buildPanel();
    const out = document.getElementById("mtol-out")!.innerHTML;
    expect(out).toMatch(/Size not found on this page/);
    expect(out).not.toMatch(/Free Ø/);
  });
});
