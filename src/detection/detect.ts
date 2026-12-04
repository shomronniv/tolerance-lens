/* Page detection / parsing for McMaster product-detail pages.
 * Scoped to the product's own spec table (McMaster embeds the whole site nav in the body).
 *
 * v0.6 — DOM-CELL SPEC PARSER.
 * The old parser split the table's innerText into label/value pairs two lines at a time.
 * That broke on nested groups: McMaster renders a group header as a normal row whose
 * VALUE CELL IS EMPTY (e.g. "Head"), followed by rows with class `...-row-indented`
 * ("Diameter", "Height"). The empty cell yields no text line, so one headerless row
 * shifted every following pair by one and mis-read `Specifications Met`, `Thread Fit`,
 * head dims, etc. (live symptom: ASTM F835 missing on 91253A312).
 *
 * Verified live DOM (2026-07-25, 91253A312):
 *   table._product-detail-spec-table_*
 *     tr._product-detail-spec-table-row_*            -> td[label] td[value]   (value "" = group header)
 *     tr._product-detail-spec-table-row-indented_*   -> td[label] td[value]   (child of last header)
 *   Every row has exactly 2 cells.
 */
import type { DetectionResult, PartType } from "../types";
import { lookupHeavyHex } from "../engines/heavyHex";
import { lookupInchByNominal as lookupHexInchByNominal } from "../engines/hexbolt";
import { lookupHexMachineHead, to64ths } from "../engines/hexMachineScrew";

const ROW_SEL = 'tr[class*="product-detail-spec-table-row"]';

/** One label/value pair from the spec table, with its group (nesting) context. */
export interface SpecEntry {
  label: string;         // "Diameter"
  value: string;         // "0.531\""
  group: string | null;  // "Head" for indented rows, else null
  key: string;           // "Head Diameter" when grouped, else the label
}

export function isProductPage(): boolean {
  return /^\/\d{3,7}[A-Z]\d{1,5}\/?$/i.test(location.pathname);
}

function specTableEl(): HTMLElement | null {
  return (document.querySelector('table[class*="product-detail-spec-table"]') as HTMLElement | null) ||
         (document.querySelector('[class*="product-detail-spec-table"]') as HTMLElement | null);
}

/* innerText where available (respects block boundaries in a real browser);
 * textContent in jsdom. Whitespace collapsed. */
function cellText(el: Element): string {
  const he = el as HTMLElement;
  const raw = (typeof he.innerText === "string" && he.innerText.length ? he.innerText : el.textContent) || "";
  return raw.replace(/\s+/g, " ").trim();
}

function isIndentedRow(tr: Element): boolean {
  return /row-indented/.test(tr.className || "");
}

/* ---- the parser -------------------------------------------------------- */

function parseRows(): SpecEntry[] {
  const root: ParentNode = specTableEl() || document;
  const rows = Array.from(root.querySelectorAll(ROW_SEL));
  const entries: SpecEntry[] = [];
  let group: string | null = null;

  for (const tr of rows) {
    const cells = Array.from(tr.children).filter((c) => c.tagName === "TD" || c.tagName === "TH");
    if (!cells.length) continue;
    const label = cellText(cells[0]!);
    const value = cells.length > 1 ? cellText(cells[1]!) : "";
    if (!label) continue;

    if (isIndentedRow(tr)) {
      entries.push({ label, value, group, key: group ? `${group} ${label}` : label });
      continue;
    }
    // Top-level row. An empty value cell means this is a group header ("Head").
    if (!value) { group = label; continue; }
    group = null;
    entries.push({ label, value, group: null, key: label });
  }
  return entries;
}

/* Legacy innerText line-pairing. Kept ONLY as a fallback for markup that has no
 * recognizable rows (older layouts / synthetic test pages). Never used when rows exist. */
function parseLegacy(): SpecEntry[] {
  const el = specTableEl();
  if (!el) return [];
  const raw = (typeof (el as HTMLElement).innerText === "string" ? (el as HTMLElement).innerText : el.textContent) || "";
  const lines = raw.split("\n").map((s) => s.replace(/\t/g, "").trim()).filter((s) => s.length);
  const entries: SpecEntry[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    entries.push({ label: lines[i]!, value: lines[i + 1]!, group: null, key: lines[i]! });
  }
  return entries;
}

function toMap(entries: SpecEntry[]): Record<string, string> {
  const map: Record<string, string> = {};
  // Top-level labels win over grouped ones regardless of document order, so a screw's
  // "Head > Diameter" can never masquerade as a part's own "Diameter".
  for (const e of entries) if (!e.group && !(e.label in map)) map[e.label] = e.value;
  for (const e of entries) if (e.group && !(e.key in map)) map[e.key] = e.value;
  for (const e of entries) if (e.group && !(e.label in map)) map[e.label] = e.value;
  return map;
}

/* ---- cache (detect() calls these ~10x per render) ---------------------- */

let cache: { sig: string; entries: SpecEntry[]; map: Record<string, string> } | null = null;

function signature(): string {
  const el = specTableEl();
  const rows = (el || document).querySelectorAll(ROW_SEL).length;
  const len = el ? (el.textContent || "").length : -1;
  return `${location.pathname}|${rows}|${len}`;
}

export function resetSpecCache(): void { cache = null; }

export function getSpecEntries(): SpecEntry[] {
  const sig = signature();
  if (cache && cache.sig === sig) return cache.entries;
  let entries = parseRows();
  if (!entries.length) entries = parseLegacy();
  cache = { sig, entries, map: toMap(entries) };
  return entries;
}

export function getSpecs(): Record<string, string> {
  getSpecEntries();
  return cache!.map;
}

/** First non-empty value among the given labels/keys. */
export function specValue(...names: string[]): string {
  const s = getSpecs();
  for (const n of names) if (s[n]) return s[n]!;
  return "";
}

/** Top-level (non-grouped) value only — used where a group's dimension must not leak in. */
export function topLevelValue(...names: string[]): string {
  const entries = getSpecEntries();
  for (const n of names) {
    const hit = entries.find((e) => !e.group && e.label === n && e.value);
    if (hit) return hit.value;
  }
  return "";
}

/** The exact mirror of `topLevelValue`: a value that must come from INSIDE a named group.
 *
 * ⚠ `specValue("Height")` is not a substitute. `toMap()` deliberately exposes grouped labels
 * bare as a last resort, so it would return a `Height` from any group — or from a family with no
 * group at all — and the caller would never know the difference. Where the group is the thing
 * that gives the number its meaning (`Head > Height` is a head height; a bare `Height` is
 * anybody's), the group must be part of the lookup. */
export function groupedValue(group: string, label: string): string {
  const hit = getSpecEntries().find((e) => e.group === group && e.label === label && e.value);
  return hit ? hit.value : "";
}

/* ---- detection --------------------------------------------------------- */

export function productName(): string {
  const h = document.querySelector("h1") as HTMLElement | null;
  return (h && h.innerText) || document.title || "";
}

/* 🔴🔴 THE COLUMN WE NEVER READ — found by Niv on 2026-08-11, on `98105A055`, in a leaf that had
 * been SIGNED CLOSED the same day.
 *
 * The `Undersized Dowel Pins` listing has a **second standards column**, `Mil. Spec.`, carried only
 * by its 18-8 stainless sub-table, holding `MIL-P-21143/2-xx`. Fourteen distinct values appear in
 * our own capture. **We only ever read `Specifications Met`**, so those rows looked blank — and the
 * panel told the user, in words, *"This page names no standard for this pin."* **That sentence is
 * false on every one of them.**
 *
 * ⚠⚠ WHY IT SURVIVED THE CLOSURE, and this is the part worth carrying: the column was NOTICED. The
 * session-17 record describes it exactly — *"the stainless one inserts a `Mil. Spec.` column between
 * `Specs. Met` and `Certificate Type`"* — but only as a PARSING HAZARD, because it shifted the
 * positional indexing and produced wrong part numbers. It was fixed as a column-offset bug and never
 * read as DATA. ⇒ **Noticing a field is not reading it.** The C0 inventory asked "which sub-types?"
 * and never asked "which columns carry a standard?".
 * 📌 The facet-based C0 could not have caught it either: `Specifications Met` is a filter attribute
 * and `Mil. Spec.` is not, so the filter panel says the leaf holds exactly two standards. It holds
 * three. **A facet describes the filters, not the page.**
 *
 * ⛔ WHAT THIS FUNCTION DOES *NOT* DO: it does not make MIL-P-21143 servable. Nothing of that
 * standard is sourced — see `DATA.md`. It exists so the panel can stop making a false statement and
 * say the true one instead: a standard IS named here, and we have not sourced it yet. */
export function detectMilSpec(): string | null {
  const s = getSpecs();
  for (const k of Object.keys(s)) {
    if (/^(mil\.? ?spec\.?|military specification)$/i.test(k.trim())) {
      const v = (s[k] || "").trim();
      // McMaster writes an em-dash for "not applicable" in listing cells; treat it as absent.
      if (!v || /^[—–-]$/.test(v)) return null;
      return v;
    }
  }
  return null;
}

/* 🔴 THE THREAD GAP — `tests/pullOutTriage.dom.test.ts`, session 20 (2026-08-14).
 *
 * `Pull-Out Dowel Pins` and `Vented Pull-Out Dowel Pins` are dowel pins with a TAPPED hole for an
 * extraction screw — `End Type: Tapped`, per McMaster's own field, the same field the leaf tree
 * names as the axis that splits this sub-type out (`FAMILY_CLOSURE.md` §3: *"Pull-Out is an End
 * Type"*). Both cited standards (ASME B18.8.2, DIN 7979D) tolerance the thread; McMaster prints
 * the nominal (`M6 × 1 mm`, `1/4"-20`) and, as everywhere else, omits the numbers. Every one of the
 * 223 rows in the two captures carries a `Thread Size` and the panel has never mentioned it —
 * ⭐⭐ C1, not C3: a dimension nobody enumerated cannot be observed as missing.
 *
 * ⛔ SCOPE: this fires only on a page that carries a tapped extraction hole, and appends nothing
 * unless a `Thread Size` is also printed — a plain dowel pin's `Thread Size`-less page is untouched,
 * so `iso286Section()`'s existing diameter/length rendering is unaffected.
 *
 * 🔴🔴 THE FIELD WAS THE WRONG ONE — screenshot audit v0.9.24 §6, found 2026-08-31. The v0.9.24
 * wiring keyed off `End Type: Tapped`, but the real DIN 7979D pull-out pages (`97355A571`,
 * `98432A286`) print `Fastener Head Type: Tapped` with `End Type: PLAIN`, so the detector returned
 * false and the thread section never rendered on the very leaf it was built for. ⭐ The §0a-10
 * vocabulary lesson yet again: written to the field the standard implies, not the field McMaster
 * files it under. ⇒ Widened to McMaster's actual signals — the tap can be an `End Type`, a
 * `Fastener Head Type`, or a `Removal Method: Pull Out`. Still narrow: all three are pull-out
 * vocabulary, and the thread block only renders when a `Thread Size` is also on the page. */
export function detectEndType(): string {
  return specValue("End Type").trim();
}

export function detectIsPullOutDowel(): boolean {
  const s = getSpecs();
  return /tapped|threaded/i.test(detectEndType())
    || /tapped|threaded/i.test((s["Fastener Head Type"] || "").trim())
    || /pull\s*-?\s*out/i.test((s["Removal Method"] || "").trim());
}

export function detectPullOutThreadSize(): string | null {
  if (!detectIsPullOutDowel()) return null;
  const v = specValue("Thread Size").trim();
  return v && !/^[—–-]$/.test(v) ? v : null;
}

/* Standard cited on the page. Includes ASTM + SAE. */
export function detectStandard(): string | null {
  const v = getSpecs()["Specifications Met"] || "";
  const m = v.match(/\b(ISO\s?\d{3,5}|DIN\s?\d{3,5}|ASME\s?B?\d+(?:\.\d+)*|ANSI\s?B?\d+(?:\.\d+)*|ASTM\s?[A-Z]\d{1,4}M?|SAE\s?J?\d+)/i);
  return m ? m[1]!.replace(/\s+/g, " ") : null;
}

/* inch vs metric, from the page's own "System of Measurement" row (fallback: unit in the size). */
export function detectUnits(): "inch" | "metric" {
  const som = (getSpecs()["System of Measurement"] || "").toLowerCase();
  if (/inch/.test(som)) return "inch";
  if (/metric/.test(som)) return "metric";
  const d = specValue("Diameter", "Pin Diameter", "Thread Size");
  if (/mm/i.test(d)) return "metric";
  if (/"|inch/i.test(d)) return "inch";
  return "metric";
}

/* Ordered most-specific first. Threads detected via spec fields AND name AND standard/class,
 * so screws never fall through to the ISO 286 dowel path. */
/* Is this page specifically a DOWEL PIN, as opposed to something else the ISO 286 engine serves?
 *
 * ⭐⭐ THE ISO 286 ENGINE IS NOT A FAMILY, IT IS A CALCULATOR, and `detectPartType()` routes at
 * least three different products into it: dowel pins, LINEAR SHAFTS (via the `shaft` name rule)
 * and pull-out/stepped dowels. **Only the first has `m6` as its conventional fit.**
 * ⚠ A precision linear shaft is typically an `h` class — undersized, a MINUS deviation. Assuming
 * the dowel default `m6` on one produces `+7 / +18 µm` where the truth is nearer `0 / −11`:
 * **wrong in direction, not just in magnitude.** That is the §0b bug (v0.6.1) exactly — an
 * undersized part shown as an interference fit — resurfacing on the sub-family nobody inventoried.
 * ⇒ The m6 default is gated on this. Everything else must pick a class explicitly.
 * 📌 DIN 7979 (pull-out dowels) IS a dowel pin and IS m6, so it is named here deliberately. */
export function detectIsDowelPin(): boolean {
  const s = getSpecs();
  const pin = s["Pin Type"] || "";
  const spec = s["Specifications Met"] || "";
  return /dowel/i.test(pin) || /dowel/i.test(productName())
    || /ISO\s?8734|DIN\s?6325|ISO\s?2338|DIN\s?7979/i.test(spec);
}

/* 🔴 CLASS A (screenshot audit v0.9.24, `SCREENSHOT_AUDIT_v0.9.24.md`) — the m6 default fabricated a
 * tolerance on pins that are NOT plain cylindrical dowels.
 *
 * `detectPartType()` routes every `Pin Type: Dowel` page into the ISO 286 engine, and McMaster files
 * WOOD pins, BARBED (Barb-Lok) pins, KNURLED pins and ROUNDED-HEAD pins ALL under `Pin Type: Dowel`.
 * Each carries `Tolerance Rating: Standard` and prints no `Diameter Tolerance`, so all three
 * withhold-guards in `iso286SectionInner()` missed them and the panel computed m6 and credited it to
 * **ISO 286-1 — a standard none of these pages cite.** Live on `97195A434` (wood/knurled),
 * `98388A314` and `98388A329` (barbed), each shown a confident wrong number.
 * ⭐ THE TELL: `98388A256`, the SAME Barb-Lok family, showed NO SPEC — but only because its diameter
 * failed to parse. The correct output there was an accident of parsing, not a decision.
 *
 * ⇒ Returns a human phrase ("a wood pin", "a barbed pin", …) when the page's OWN structured fields
 * say this is not a plain precision dowel, else null. The panel uses it to withhold the m6 default
 * and say WHY. This is the §0a-10 lesson again — decide from McMaster's fields, not from a guess —
 * and `Material` is tested before `Shaft Type` because a wood/plastic pin has no ISO 286 metal
 * tolerance at all, whatever its shaft.
 * ⛔ DOES NOT FIRE on a plain dowel (`Shaft Type: Plain` or absent, a steel `Material`, a plain
 * head): the m6 default stays exactly as it was for the genuine article — the plain-dowel fixtures
 * (`98381A374`, `91595A951`) and the noSpec sweep's metric/inch dowels are untouched. */
export function detectNonPlainDowelReason(): string | null {
  const s = getSpecs();
  const shaft = (s["Shaft Type"] || "").trim();
  const material = (s["Material"] || "").trim();
  const head = (s["Fastener Head Type"] || "").trim();
  if (/\bwood\b/i.test(material)) return "a wood pin";
  if (/plastic|nylon|acetal|delrin|ptfe|polymer|polyethylene|polypropylene|\bpvc\b/i.test(material)) {
    return "a plastic pin";
  }
  if (/knurl/i.test(shaft)) return "a knurled-shaft pin";
  if (/barb/i.test(shaft)) return "a barbed pin";
  if (/groov/i.test(shaft)) return "a grooved pin";
  if (/round|dome/i.test(head)) return "a rounded-head pin";
  return null;
}

/* 🔴 CLASS C (screenshot audit v0.9.24 §C) — a pin with a real HEAD is not a plain cylindrical dowel,
 * and the panel drew one anyway. On `98108A210` (full-grooved, ROUNDED-head, ASME B18.8.2) three
 * things were wrong at once: the sketch was the plain-cylinder archetype, the head Ø/height were
 * dropped, and the nominal diameter itself mis-parsed — the panel showed **Ø0.236″ (= 6 mm)**, which
 * is neither McMaster's printed nominal (0.144″) nor its maximum (0.153″). Niv: *"wrong diagram… this
 * is a pin with rounded head, where is the head dimensions and tolerances?"*
 *
 * ⚠ Unlike Class A this must fire EVEN WHEN McMaster prints a diameter tolerance: the `assumed &&
 * shown` path defers to McMaster's band (correct for a plain grooved pin like `98400A722`) but pairs
 * it with the wrong nominal AND the plain-cylinder picture on a headed pin. So the trigger is the
 * HEAD, read from McMaster's own `Fastener Head Type`, not the shown-tolerance state.
 * ⛔ NARROW BY DESIGN: only a rounded / domed / button / mushroom head — a `Fastener Head Type: Plain`
 * dowel (every closed leaf) returns null and is completely untouched, INCLUDING the grooved-but-plain
 * pins (`98400A722`, `5429N113`) whose diameter deferral is correct and must not change.
 * 📌 Returns the head's OWN printed dimensions (from the `Head >` group) so the panel can name them
 * instead of dropping them. The full fix — a grooved/headed sketch archetype that DRAWS the head — is
 * a follow-up feature (`SCREENSHOT_AUDIT_v0.9.24.md` §C, §3.6); this withholds honestly until then. */
export function detectHeadedPin(): { head: string; dia: string | null; height: string | null } | null {
  const head = (getSpecs()["Fastener Head Type"] || "").trim();
  if (!/round|dome|button|mushroom/i.test(head)) return null;
  const dia = groupedValue("Head", "Diameter").trim();
  const height = groupedValue("Head", "Height").trim();
  return { head, dia: dia || null, height: height || null };
}

/* 🔴 CLASS C, the SERVE half (screenshot audit v0.9.24 §C follow-up) — a round-head grooved drive
 * stud per ASME B18.8.2 is the one headed pin whose head dimensions we can actually SOURCE. McMaster
 * files it as `Shaft Type: Grooved` + `Fastener Head Type: Rounded`, cites `ASME B18.8.2`, and prints
 * the head Ø/height as BASIC nominals with no tolerance — exactly the gap `groovedstud.ts` fills from
 * the standard's Table 8.2.1-2. This gate says "the standard we hold applies here"; the engine's
 * lookup then decides whether this specific size is tabulated. ⛔ Metric grooved round-head pins
 * (ISO 8746) are deliberately excluded — a different, un-held table. */
export function detectIsGroovedRoundHeadStud(): boolean {
  const s = getSpecs();
  return /groov/i.test(s["Shaft Type"] || "")
    && /round|dome/i.test(s["Fastener Head Type"] || "")
    && /ASME\s?B18\.8\.2/i.test(s["Specifications Met"] || "");
}

/* Nominal diameter in INCHES off the page, for the inch engines that key on it (round-head grooved
 * drive studs). Top-level only, same reason as detectNominalMm(): a Head-group diameter must never be
 * read as the shank size. ⛔ Returns null on a metric page so a metric size can't be mis-keyed into
 * an inch table. */
export function detectNominalInch(): number | null {
  /* 🔴 REAL PAGES GROUP THE SHANK DIAMETER — found on Niv's `98108A130` screenshot (2026-09-02).
   * A round-head grooved drive stud page carries NO top-level `Diameter`: the shank basic sits under
   * a `Nominal` group heading, with `Maximum` (the expanded Ø) and `Head` (0.154") as sibling groups.
   * `98108A130`: `Nominal > Diameter 0.086"`, `Maximum > Diameter 0.096"`, `Head > Diameter 0.154"`.
   * So the top-level lookup returned "" and the SERVE never fired — the panel fell through to the
   * generic "can't draw a plain cylinder" withhold instead of drawing the head. Fall back to the
   * `Nominal` group specifically; ⛔ never the `Head` (a head Ø) or `Maximum` (the expanded Ø).
   * The earlier `98108A210` fixture had invented a top-level `Diameter` row McMaster does not print,
   * which is why the test passed while every real page failed. */
  const v = topLevelValue("Diameter", "Pin Diameter", "Shank Diameter")
    || groupedValue("Nominal", "Diameter");
  if (!v || /mm/i.test(v)) return null;
  let m = v.match(/(\d+)\s*\/\s*(\d+)/);       // 3/16"
  if (m) return parseInt(m[1]!, 10) / parseInt(m[2]!, 10);
  m = v.match(/([\d.]+)/);                       // 0.144"
  return m ? parseFloat(m[1]!) : null;
}

/* A plain washer page (flat, split lock, tooth lock…). McMaster's own `Washer Type` field, or
 * "washer" in the title. ⚠ Only when the page has no `Thread Size`: a screw with a captive washer
 * (sems, "with washer") is still a threaded fastener and keeps the thread engine. */
export function detectIsWasher(): boolean {
  const s = getSpecs();
  if (s["Thread Size"]) return false;
  return !!s["Washer Type"] || /\bwashers?\b/i.test(productName());
}

/* The product title with its "fits-what" phrases removed, so only the product's own noun is left.
 * "Washer for 1/4" Screw Size" names a screw it FITS; "Bearing for 1/2" Shaft Diameter" a shaft.
 * Matching the raw title on `\bscrew\b` / `\bshaft\b` routed both to the wrong engine. */
export function productNoun(): string {
  return productName()
    .replace(/\bfor\b[^,]*/gi, " ")
    .replace(/\b(screw|bolt|thread|shaft|hose|pipe|bore|tube)\s+(size|diameter|id|od)\b/gi, " ");
}

/* Unified (UN/UNC/UNF/UNEF/UNJ/UNR…) and ISO metric are the only screw threads the thread tables
 * hold. An Acme, trapezoidal, pipe (NPT/BSP) or buttress thread can carry a size string that
 * PARSES as Unified — an Acme `1/4"-20` was served UNC pitch limits — so the page's own
 * `Thread Type` must rule those out before any size is read. */
export function detectNonScrewThreadType(): string | null {
  const t = (getSpecs()["Thread Type"] || "").trim();
  return /acme|trapez|\bnp[ts]|\bbsp|pipe|buttress|square|knuckle|\bball\b/i.test(t) ? t : null;
}

/* ⭐⭐ PRODUCT FAMILIES WE DO NOT COVER, recognised so they can't be mistaken for one we do. Added
 * 2026-10-18 after the first tester report (a lock washer labelled "Threaded fastener") — a sweep
 * of other families found the same mistake, and worse, on: retaining rings, cotter/clevis pins
 * and rivets (all cite an `ASME B18.x` standard), lead and ball screws, pipe fittings, disc
 * springs, spacers, bearings/collars/couplings/pulleys ("…for 1/2" Shaft Diameter"), and thread
 * TOOLS — a tap, die or thread gage printed the screw thread's pitch limits as if they were the
 * tool's own. Returns a display name ("Retaining ring"), or null when the page isn't one of these.
 * McMaster's structured `… Type` fields first; the title noun (`productNoun()`) second.
 * ⚠ Order matters: springs before tools ("die spring"), and rivet nuts / coupling nuts / spring
 * plungers are deliberately NOT caught — they are threaded parts and keep the thread path. */
export function detectOutOfScopeFamily(): string | null {
  const s = getSpecs();
  const noun = productNoun();
  const pin = s["Pin Type"] || "";
  /* Phrases where a fastener word is NOT the product ("nut driver", "lead screw"): caught first. */
  if (/nut drivers?|screw ?drivers?|screw extractors?|bolt extractors?/i.test(noun)) return "Tool";
  if (/lead screw|ball screw/i.test(noun + " " + (s["Component"] || ""))) return /ball screw/i.test(noun) ? "Ball screw" : "Lead screw";
  if (/screw jacks?/i.test(noun)) return "Screw jack";
  /* Otherwise a title whose own noun is a fastener ("Hex Head Tap Bolt", "Collar Screw") keeps the
   * fastener reading: the noun rules below only fire when it isn't. Structured fields always do. */
  const fastenerNoun = /\b(screws?|bolts?|nuts?|studs?|threaded rods?)\b/i.test(noun);
  const nounIs = (re: RegExp) => !fastenerNoun && re.test(noun);
  if (detectIsWasher()) return "Washer";
  if (s["Retaining Ring Type"] || nounIs(/retaining rings?|snap rings?|\be-?clips?\b/i)) return "Retaining ring";
  if (/cotter|clevis|hitch|quick[- ]release|ball[- ]lock|detent|lynch|hairpin|wire[- ]lock/i.test(pin)) return pin.trim() + " pin";
  if (nounIs(/\b(cotter|clevis|hitch|quick[- ]release|ball[- ]lock|detent|lynch) pins?\b/i)) return "Pin";
  if (s["Rivet Type"] || /\brivets?\b(?!\s*nut)/i.test(noun)) return "Rivet";
  if (s["Spring Type"] || nounIs(/\b(disc|belleville|wave|compression|extension|torsion|gas|die|constant[- ]force) springs?\b/i)) return "Spring";
  if (/unthreaded/i.test(s["Spacer Type"] || "") || nounIs(/\bunthreaded spacers?\b/i)) return "Spacer";
  if (s["Bearing Type"] || nounIs(/\b(bearings?|bushings?)\b/i)) return "Bearing";
  if (s["Collar Type"] || nounIs(/\bcollars?\b/i)) return "Shaft collar";
  if (nounIs(/\bcouplings?\b/i)) return "Shaft coupling";
  if (nounIs(/\b(pulleys?|sprockets?|gears?|seals?)\b/i)) return "Power-transmission part";
  if (s["Tap Type"] || s["Gage Type"] || nounIs(/\b(taps?|dies?|gages?|gauges?|wrench(es)?)\b/i)) return "Tool";
  if (s["Fitting Type"] || s["Pipe Size"] || nounIs(/\b(pipe|hose|tube) fittings?\b|\bhose barbs?\b|\bbarbed\b|\bnipples?\b/i)) return "Pipe or hose fitting";
  const tt = detectNonScrewThreadType();
  if (tt) return tt + " thread";
  return null;
}

/* A display name for a threaded part's FAMILY ("Shoulder screw", "Standoff", "Flat head screw"),
 * for the thread-mode headline when no family section of ours renders. Added 2026-10-19 after
 * a tester's two reports (`91115A817` standoff, `90278A334` shoulder screw): with nothing else to show,
 * the panel led with pitch Ø, which is not what either part is bought by. Naming the family lets
 * the headline say what the part is and what we don't cover, instead of offering a gaging number.
 * ⚠ Order matters: "shoulder" and "set" before the head-type rule — a shoulder screw carries
 * `Fastener Head Type: Socket` and is not a socket head screw. */
export function detectThreadedFamily(): string {
  const s = getSpecs();
  const noun = productNoun();
  if (/\bshoulder (screws?|bolts?)\b/i.test(noun)) return "Shoulder screw";
  if (/\bstandoffs?\b/i.test(noun)) return "Standoff";
  if (/\bset screws?\b/i.test(noun)) return "Set screw";
  if (/\bthumb screws?\b/i.test(noun)) return "Thumb screw";
  if (/\binserts?\b/i.test(noun)) return "Threaded insert";
  if (/\brivet nuts?\b/i.test(noun)) return "Rivet nut";
  if (/\bthreaded rods?\b/i.test(noun)) return "Threaded rod";
  if (/\bstuds?\b/i.test(noun)) return "Stud";
  const kind = (noun.match(/\b(screw|bolt|nut)s?\b/i)?.[1] || "").toLowerCase();
  /* `Head Style` (the "Head › Style" group) first: button and pan heads both carry
   * `Fastener Head Type: Rounded`, which would name them "Rounded head screw". */
  const head = (s["Head Style"] || s["Fastener Head Type"] || "").trim();
  if (kind && head && /^[a-z ]+$/i.test(head)) {
    return head.charAt(0).toUpperCase() + head.slice(1).toLowerCase() + " head " + kind;
  }
  if (kind) return kind.charAt(0).toUpperCase() + kind.slice(1);
  return "Threaded part";
}

/* FLAT, BUTTON AND PAN HEADS (v0.9.60) — the head families `detectHeadStyle()` deliberately
 * EXCLUDES, because each follows its own standard with its own head table. This reports what the
 * page says and nothing more; which table applies (and whether any does) is the panel's call,
 * made from the cited standard and checked against the page's printed head nominals.
 * McMaster's fields, verified on 92095A181 / 91255A537 / 91772A146 (Head › Style: Button / Pan,
 * `Fastener Head Type: Rounded`) and 91294A128 / 91253A312 / 91771A151 / 92125A130
 * (`Fastener Head Type: Flat`, `Flat Head Profile`, `Countersink Angle`). */
export type RoundFlatHeadKind = "button" | "flat" | "pan";

export interface RoundFlatHead {
  kind: RoundFlatHeadKind;
  /** `Head Profile` / `Flat Head Profile` — "Standard" unless the page says otherwise. */
  profile: string;
  /** `Drive Style`, e.g. "Hex", "Phillips", "Slotted". */
  drive: string;
  /** Countersink angle in degrees for a flat head, when printed. */
  angle: number | null;
}

export function detectRoundFlatHead(): RoundFlatHead | null {
  const s = getSpecs();
  const style = (s["Head Style"] || "").trim();
  const fht = (s["Fastener Head Type"] || "").trim();
  let kind: RoundFlatHeadKind | null = null;
  if (/^button$/i.test(style)) kind = "button";
  else if (/^pan$/i.test(style)) kind = "pan";
  else if (/^flat$/i.test(fht)) kind = "flat";
  if (!kind) return null;
  const profile = (kind === "flat" ? s["Flat Head Profile"] : s["Head Profile"]) || "Standard";
  const ang = (s["Countersink Angle"] || "").match(/(\d+(?:\.\d+)?)\s*°/);
  return { kind, profile: profile.trim(), drive: (s["Drive Style"] || "").trim(), angle: ang ? parseFloat(ang[1]!) : null };
}

/* Is this a threaded FASTENER (screw, bolt, nut, stud, threaded rod), as opposed to another part
 * that merely has a thread (a helical insert, standoff, rod end, spring plunger)? Only fasteners
 * get the assumed commercial class when the page states none: for the rest we can't even assume
 * whether the thread is external or internal — a female standoff was given 2A EXTERNAL limits. */
export function detectIsThreadedFastener(): boolean {
  const s = getSpecs();
  return /\b(screws?|bolts?|nuts?|studs?|threaded rods?)\b/i.test(productNoun())
    || !!s["Fastener Head Type"]
    || FASTENER_STANDARD.test(s["Specifications Met"] || "");
}

/* Standards that name a threaded fastener or a screw thread. ⚠ NOT every `ASME B18`: that series
 * also covers rivets (B18.1), pins (B18.8.x), washers (B18.21/22) and retaining rings (B18.27). */
const FASTENER_STANDARD =
  /ASME\s?B18\.(2|3|5|6|16|24|31)(?![\d])|ASME\s?B1\.1\b|ISO\s?965|ISO\s?4762|ISO\s?4032/i;

export function detectPartType(): PartType {
  const s = getSpecs();
  const name = productName();
  const pin = s["Pin Type"] || "", shaft = s["Shaft Type"] || "", spec = s["Specifications Met"] || "";

  /* ⭐ AN EXPLICIT `Pin Type: Dowel` OUTRANKS EVERY STANDARD CITATION BELOW, and it has to be
   * first. Found by the C3 sweep while closing the dowel family (2026-08-08).
   *
   * ⚠ `ASME B18.8.2` is not a spring-pin standard. Its title is "Taper Pins, Dowel Pins, Straight
   * Pins, Grooved Pins and Spring Pins (Inch Series)" — FIVE pin families in one document. The
   * rule below treats a B18.8.2 citation as proof of a spring pin, so an inch DOWEL pin citing it
   * was routed to `inchSpringGuard()` and told "this pin follows ASME B18.8.2, whose tolerances
   * differ from the ISO 8752 / DIN 1481 metric data" — a sentence about the wrong pin family.
   * 📌 The OUTCOME was accidentally acceptable (we hold no inch data either way, so no numbers
   * appeared), which is why nothing caught it: the part was mislabelled, not miscalculated.
   * ⭐ The general shape, and it is the §0a-13 family again: **a standard that covers several
   * product families cannot identify one.** Same trap as ASME B18.2.1 covering both a hex bolt and
   * a hex cap screw (Trap 1), and B18.8.3M being metric where B18.8.2 is inch (§0a-26).
   * ⚠ Safe to put first because `Pin Type` is McMaster's own structured field: a spring pin page
   * says `Spring` (verified on `92373A219`), never `Dowel`. */
  if (/dowel/i.test(pin)) return "iso286";

  if (/spring/i.test(pin) && /coiled|spiral/i.test(shaft)) return "spring-coiled";
  if (/coiled spring pin|spiral spring pin|coiled pin/i.test(name)) return "spring-coiled";
  if (/ISO\s?8748|ISO\s?8750|ISO\s?8751/i.test(spec)) return "spring-coiled";
  if (/spring/i.test(pin) && /slotted/i.test(shaft)) return "spring-slotted";
  if (/slotted spring pin|roll pin/i.test(name)) return "spring-slotted";
  if (/ISO\s?8752|DIN\s?1481|ISO\s?13337|DIN\s?7346|ASME\s?B18\.8\.2/i.test(spec)) return "spring-slotted";

  /* 🐞 A WASHER IS NOT A SCREW — first tester report, `92146A007` (2026-10-18). A split lock washer
   * cites `ASME B18.21.1` (matches the `ASME B18` rule below) and its title reads "…for Number 6
   * Screw Size" (matches `\bscrew\b`), so it was routed to the thread engine and labelled "Threaded
   * fastener". We hold no washer data, so it must land on `unknown`, before any thread rule. */
  /* Generalised 2026-10-18 from that washer to every family in `detectOutOfScopeFamily()`. */
  if (detectOutOfScopeFamily()) return "unknown";

  // Threaded fasteners -> thread engine (NOT ISO 286). Field-based first (most reliable).
  if (s["Thread Size"] || s["Thread Fit"] || s["Thread Spacing"] || s["Thread Type"]) return "thread";
  if (/\b(screw|bolt|nut|threaded rod|stud)\b/i.test(productNoun())) return "thread";
  if (FASTENER_STANDARD.test(spec)) return "thread";
  if (/class\s?[123][ab]\b/i.test(JSON.stringify(s))) return "thread";

  if (/dowel/i.test(pin) || /dowel/i.test(name)) return "iso286";
  if (/ISO\s?8734|DIN\s?6325|ISO\s?2338/i.test(spec)) return "iso286";
  if (/\bshaft\b/i.test(productNoun())) return "iso286";
  return "unknown";
}

/* Thread fit class: Unified "Class 3A" -> "3A"; metric "6g"/"6H"/"4h6h" -> as written. */
export function detectThreadClass(): string | null {
  const v = specValue("Thread Fit", "Class of Fit", "Thread Class");
  let m = v.match(/class\s*([123][AB])\b/i);
  if (m) return m[1]!.toUpperCase();
  m = v.match(/\b([3-9](?:[a-hA-H])(?:[3-9][a-hA-H])?)\b/);
  if (m) return m[1]!;
  return null;
}

/* ISO 286 fit class cited on the page: "DIN 6325-m6" -> "m6", "ISO 2338-h8" -> "h8".
 *
 * Deliberately strict. Only the class letters this engine actually supports are accepted, and
 * the grade must be a real IT grade (1-18), so a standard designation can't be misread as a fit:
 *   "ASTM F835" -> no match (F835 has 3 digits, no word boundary after two)
 *   "SAE J429"  -> no match (J is not a supported class letter)
 *   "DIN 6325"  -> no match (the N is inside a word, so \b fails before it)
 * Returning null here is what makes the panel withhold instead of guessing m6. */
const DOWEL_CLASS_RE = /\b(js|JS|[defghkmnp]|[DEFGHKMNP])\s?(\d{1,2})\b/;

export function detectDowelClass(): string | null {
  const v = specValue("Specifications Met", "Tolerance Class", "Fit Class", "Class of Fit");
  const m = v.match(DOWEL_CLASS_RE);
  if (!m) return null;
  const grade = parseInt(m[2]!, 10);
  if (grade < 1 || grade > 18) return null;
  return m[1]! + grade;
}

/* The tolerance McMaster itself prints, when it prints one. Used to show the user the number
 * that's already on the page instead of a computed guess. */
export function detectShownTolerance(): { label: string; value: string } | null {
  const s = getSpecs();
  for (const k of Object.keys(s)) {
    if (/tolerance/i.test(k) && !/rating/i.test(k) && /[0-9]/.test(s[k]!)) {
      return { label: k, value: s[k]! };
    }
  }
  return null;
}

/* McMaster's own `Tolerance Rating` field, verbatim, or null when the page has no such row.
 *
 * ⭐ It is NOT a tolerance — it carries no number, which is why detectShownTolerance() excludes
 * `/rating/i` (see `98381A374`, the live decoy that first taught us this). It is a CLASSIFICATION,
 * and that is exactly what makes it useful: it says whether the pin is the standard article. */
export function detectToleranceRating(): string | null {
  const s = getSpecs();
  for (const k of Object.keys(s)) {
    if (/^tolerance rating$/i.test(k.trim())) {
      const v = (s[k] || "").trim();
      return v || null;
    }
  }
  return null;
}

/* ⚠⚠ THE m6 DEFAULT IS SAFE ONLY ON THE *STANDARD* ARTICLE — added 2026-08-10 (session 17), before
 * the `Undersized Dowel Pins` leaf was captured, because it is the most dangerous unclosed path in
 * the codebase and it does not need that capture to close.
 *
 * `detectIsDowelPin()` gates the m6 default so a linear shaft can't inherit a dowel convention.
 * But an UNDERSIZED dowel pin passes that gate — it IS a dowel pin — and m6 is a PLUS deviation
 * where an undersized pin is a MINUS one. On a page that cites no ISO 286 class and prints no
 * numeric tolerance, the panel would have computed an INTERFERENCE fit for a CLEARANCE part:
 * the v0.6.1 bug in its original form, wrong in direction rather than in magnitude.
 * It is masked today only because every such page we hold prints its own `Diameter Tolerance`,
 * so the `assumed && shown` branch defers to McMaster. Nothing in the code depends on that.
 *
 * ⭐ DELIBERATELY VALUE-AGNOSTIC: anything that is not exactly `Standard` is untrusted. A value we
 * have never seen widens the withhold, never the guess — the failure mode is a missing number,
 * which this project has repeatedly ruled better than a wrong one.
 * ✅ VOCABULARY CONFIRMED 2026-08-10, after this shipped: the `Undersized Dowel Pins` category page
 * arrived and its filter panel gives `Tolerance Rating -> ["Undersized"]`, single-valued
 * (`undersizedCategory.dom.test.ts`, gate C0). The rule stands as `!== Standard` anyway — the
 * sibling leaves are still uncaptured, and this is the shape that survives meeting a new one.
 * ⚠⚠ ITS REACH IS LIMITED BY A FIELD WE HAVE NOT CONFIRMED ON A PRODUCT PAGE. The category FACET
 * says the leaf is Undersized; the only undersized product page captured (`98105A077`) carries no
 * `Tolerance Rating` row at all. Suppressing `detectShownTolerance()` fails the leaf sweep 66 times
 * without the row and 0 times with it — so on this leaf the guard may be dormant, and the inch half
 * is resting on McMaster printing its own tolerance. 📥 One product capture settles it. */
export function detectNonStandardToleranceRating(): string | null {
  const v = detectToleranceRating();
  if (v) return /^standard$/i.test(v) ? null : v;
  return ratingFromProductName();
}

/* 🔴 THE SAME DEFECT, ONE LEAF OVER — found 2026-08-11 while opening `Oversized Dowel Pins`, from
 * the CODE and the category page alone, before any product page for that leaf existed.
 *
 * The guard above reads one field. Enumerate the STATES of an oversized page rather than the
 * captures of one, and there are four; three are safe and the fourth is not:
 *   A. rating row + printed band  → defers to McMaster        ✅
 *   B. rating row, no printed band → withholds, explains       ✅
 *   C. no rating row, printed band → defers to McMaster        ✅
 *   D. NO rating row, NO printed band → **computed `m6`, credited to ISO 286-1** 🔴
 * At Ø1/4" that is `+0.0002/+0.0006` on a pin whose real band is `+0.0009/+0.0012` (0.001" oversize)
 * or `+0.0019/+0.0021` (0.002") — **understated 2–5×, and attributed to a standard this leaf never
 * cites.** ⚠ State D is not hypothetical bookkeeping: `98105A077`, the only dowel product page we
 * have captured from a non-standard leaf, carries **no** `Tolerance Rating` row in its distilled
 * form, which is exactly how the last leaf's version of this bug stayed hidden (§0a-39, §0a-42).
 *
 * ⭐ THE FIX IS THE §0a-13 ONE: widen the guard's INPUT rather than the branch that motivated it.
 * McMaster names the leaf in the product title — `Oversized Dowel Pin`, `Undersized Dowel Pin` —
 * and that title is present on every page in both leaves, spec row or not. A page that calls the
 * part oversized has told us it is not the standard article, and that is all this guard needs.
 * ⚠ Deliberately narrow: only `oversized`/`undersized`, the two words that ARE tolerance-rating
 * vocabulary (confirmed single-valued in both leaves' filter panels). `Pull-Out` is an `End Type`,
 * not a rating, and must NOT be added here — it says nothing about the diameter. */
function ratingFromProductName(): string | null {
  const m = productName().match(/\b(over|under)sized\b/i);
  if (!m) return null;
  return m[1]!.toLowerCase() === "over" ? "Oversized" : "Undersized";
}

/* 🔴🔴 THE SAME DEFECT AGAIN, AND THIS COSTUME IS DIFFERENT IN KIND — found 2026-08-30 (session 24)
 * while triaging `plastic-dowel-pins~~` (105 products), from the code and the category page alone,
 * exactly as the oversized version was.
 *
 * ⭐⭐⭐ WHAT IS NEW: every previous guard on the m6 default asks *"is the tolerance RATING something
 * other than Standard?"* — `Oversized`, `Undersized`, a value we have not seen. **On this leaf that
 * question returns the safe-looking answer and the default is still wrong.** The leaf's
 * `Tolerance Rating` facet is single-valued `Standard`, truthfully: a moulded Acetal pin IS the
 * standard article *of its own kind*. It is not a non-standard steel pin. It is not steel.
 * ⇒ `Tolerance Rating: Standard` is TRUE and m6 is STILL wrong, so no amount of widening the
 * rating vocabulary could ever have caught this. The rating field cannot express it.
 *
 * m6 is an ISO 286 fit class for a hardened-steel dowel. This leaf's own printed band is
 * `-0.005" to 0.005"` on all 105 SKUs across Acetal, PTFE, Polycarbonate and PEEK — at Ø1/4" that
 * is `0.2450–0.2550` against m6's `0.25024–0.25059`: **forty times tighter, in the plus direction
 * only, credited to a standard the leaf never mentions anywhere** (0 occurrences of ASME / ISO n /
 * DIN n / MIL- in the whole rendered page).
 *
 * ⚠ STATUS — SAY WHAT THIS IS. This is a LATENT hazard, not an observed live defect: it needs the
 * `assumed && !shown` state, and every product-page capture this project holds prints its own
 * `Diameter Tolerance`, so on real pages the panel defers to McMaster and behaves correctly. That
 * is the same footing the oversized guard was built on, and the same reasoning applies — the
 * comment on the m6 default already says it is *"masked today only because every such page we hold
 * prints its own Diameter Tolerance… nothing in the code depends on that."* This makes something
 * depend on it.
 *
 * ⭐ DELIBERATELY NARROW, and value-agnostic in the SAFE direction only. It matches polymer and wood
 * vocabulary that is evidenced on a page we have actually read, and an unrecognised material widens
 * nothing — it simply is not matched, leaving the existing guards to do their work. A material we
 * have never seen must never turn INTO a licence to apply m6.
 * 📌 `wood` is included ahead of its leaf: `wood-dowel-pins~~` (47 products) is the next leaf in the
 * queue and the argument is identical — but it is a guess about vocabulary, not about a tolerance,
 * and the only thing a wrong guess here can do is withhold a number we were not entitled to. */
const NON_METALLIC = /\b(acetal|delrin|ptfe|teflon|peek|polycarbonate|lexan|nylon|polypropylene|polyethylene|uhmw|hdpe|ldpe|pvc|abs|acrylic|plexiglas|polyester|phenolic|nylon\s*6|garolite|g-?10|fr-?4|rubber|silicone|urethane|polyurethane|wood|birch|maple|oak|beech|bamboo|fiber(?:glass)?|composite|ceramic|glass)\b/i;

/** The page's material when it is NOT a metal, else null. Used only to WITHHOLD the m6 default. */
export function detectNonMetallicMaterial(): string | null {
  const v = specValue("Material", "Body Material", "Pin Material").trim();
  if (!v) return null;
  /* ⚠ A metal name anywhere in the value wins: `Stainless Steel with Nylon Patch` is a steel pin.
   * The withhold must not fire on a coating, a patch or an insert. */
  if (/\b(steel|stainless|alloy|iron|brass|bronze|copper|aluminum|aluminium|titanium|nickel|monel|inconel|zinc|carbide)\b/i.test(v)) {
    return null;
  }
  return NON_METALLIC.test(v) ? v : null;
}

/* External (screw/bolt/stud) vs internal (nut/tapped insert) thread. */
export function detectThreadRole(): "external" | "internal" {
  const name = productName();
  const s = getSpecs();
  const hay = `${name} ${s["Fastener Head Type"] || ""} ${s["Thread Type"] || ""} ${s["Product Type"] || ""}`;
  if (/\bnut\b|threaded insert|tapped|coupling nut/i.test(hay)) return "internal";
  return "external";
}

export function detectHasTolerance(): boolean {
  return detectShownTolerance() != null;
}

export function detectNominalMm(): number | null {
  // Top-level diameter only: a screw's "Head > Diameter" must never be read as the part's size.
  let v = topLevelValue("Diameter", "Pin Diameter");
  if (!v) v = specValue("Pin Diameter");
  let m = v.match(/([\d.]+)\s*mm/i);
  if (m) return parseFloat(m[1]!);
  m = v.match(/(\d+)\s*\/\s*(\d+)\s*"?/);
  if (m) return (parseInt(m[1]!, 10) / parseInt(m[2]!, 10)) * 25.4;
  if (v && /"|in/i.test(v)) { m = v.match(/([\d.]+)/); if (m) return parseFloat(m[1]!) * 25.4; }
  /* 🐞 THE PITCH TRAP, found by Niv from a screenshot 2026-08-04. The bare `([\d.]+)\s*mm` fallback
   * takes the FIRST "<n> mm" in the title — and a metric screw is titled
   *   "…Socket Head Screw, M5 x 0.8 mm Thread, 30 mm Long"
   * whose first match is **0.8, the thread PITCH**. The panel showed "Nominal Ø 0.8 mm" for an M5
   * screw. The head numbers were unaffected (they key off Thread Size), but the field is
   * user-visible, and switching Part type to ISO 286 would have computed a fit for a 0.8 mm shaft.
   *
   * ⇒ Prefer an explicit "M5" thread designation, then a diameter-qualified match. The bare
   * fallback now REFUSES a number that is immediately followed by a pitch/thread word. */
  const title = document.title || "";
  const mThread = title.match(/\bM(\d+(?:\.\d+)?)\s*[x×]/i);
  if (mThread) return parseFloat(mThread[1]!);
  m = title.match(/([\d.]+)\s*mm\s*Diameter/i);
  if (m) return parseFloat(m[1]!);
  m = title.match(/([\d.]+)\s*mm(?!\s*(?:Thread|Pitch|Long|Length))/i);
  if (m) return parseFloat(m[1]!);
  return null;
}

/* Nominal LENGTH off the page (S2b).
 * Mixed fractions matter here in a way they never did for diameter: McMaster prints pin and screw
 * lengths as `1 1/8"` (see the real 91253A312 capture), and a bare fraction regex reads that as
 * 1/8 — an 8x error, silently. Mixed form is therefore matched FIRST.
 * Top-level only, for the same reason as detectNominalMm(): a screw's `Thread > Length` must not
 * be read as the part's overall length. */
export function detectLengthMm(): number | null {
  const v = topLevelValue("Length", "Overall Length", "Pin Length");
  if (!v) return null;
  let m = v.match(/([\d.]+)\s*mm/i);
  if (m) return parseFloat(m[1]!);
  m = v.match(/(\d+)\s+(\d+)\s*\/\s*(\d+)/);            // 1 1/8"
  if (m) return (parseInt(m[1]!, 10) + parseInt(m[2]!, 10) / parseInt(m[3]!, 10)) * 25.4;
  m = v.match(/(\d+)\s*\/\s*(\d+)/);                     // 3/8"
  if (m) return (parseInt(m[1]!, 10) / parseInt(m[2]!, 10)) * 25.4;
  if (/"|\bin\b/i.test(v)) { m = v.match(/([\d.]+)/); if (m) return parseFloat(m[1]!) * 25.4; }
  return null;
}

/* Nominal screw diameter in inches, from McMaster's own "Screw Size Decimal Equivalent" row.
 *
 * ⭐ Live finding 2026-08-04: this is the ONLY unambiguous statement of size on an inch screw
 * page. The Thread Size row reads "10-24" — no hash — and stripping the TPI leaves "10", which
 * for the small numbered sizes collides with the whole-inch sizes ("2-56" -> "2" -> 2 INCHES).
 * See socketcap.lookupInchByNominal for the full trap. Prefer this whenever it is present. */
export function detectScrewNominalInch(): number | null {
  const v = specValue("Screw Size Decimal Equivalent", "Screw Size Decimal Equivalency");
  if (!v || /\bmm\b/i.test(v)) return null;
  const m = v.match(/([\d.]+)/);
  if (!m) return null;
  const n = parseFloat(m[1]!);
  return isFinite(n) && n > 0 ? n : null;
}

/* Nominal length in INCHES, parsed directly rather than via detectLengthMm() / 25.4.
 *
 * ⚠ The round trip is not safe here and that is the whole reason this exists. The ASME B18.3
 * length bands are keyed on exact inch boundaries — 1", 2 1/2", 6" — and McMaster prints exact
 * fractions. Going through millimetres turns 2 1/2" into 63.5 and back into a float that can land
 * either side of the 2.5 band edge, which would silently pick the wrong tolerance row on exactly
 * the sizes most likely to be stocked. Parsing the fraction keeps the comparison exact.
 *
 * Returns null on a page printing millimetres: this feeds the inch table only, and the metric
 * length tolerance (ISO 4759-1) is single-sourced and withheld. */
export function detectLengthInch(): number | null {
  const v = topLevelValue("Length", "Overall Length", "Screw Length");
  if (!v) return null;
  if (/\bmm\b/i.test(v)) return null;
  // Mixed fraction first, and accepting BOTH separators: McMaster prints 1 1/2" and 1-1/2".
  // A bare-fraction regex reads either as 1/2 — the same silent 8x error class as detectLengthMm.
  let m = v.match(/(\d+)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)/);
  if (m) return parseInt(m[1]!, 10) + parseInt(m[2]!, 10) / parseInt(m[3]!, 10);
  m = v.match(/(\d+)\s*\/\s*(\d+)/);
  if (m) return parseInt(m[1]!, 10) / parseInt(m[2]!, 10);
  m = v.match(/([\d.]+)/);
  if (m) return parseFloat(m[1]!);
  return null;
}

/* Is this screw threaded all the way to the head? McMaster prints `Threading: Fully Threaded`
 * or `Partially Threaded` as a top-level field on every screw page seen so far.
 *
 * ⭐⭐ WHY THIS EXISTS — a fully threaded screw HAS NO BODY, and we were quoting one (2026-08-07).
 * ASME B18.2.1 §4.6, read from the standard itself: the body conforms to the **E** limits in
 * Tables 6–9 — but "the diameter of the unthreaded length on short screws that are threaded for
 * full length shall not be less than the **minimum pitch diameter** of the thread nor greater than
 * the **nominal diameter**." §3.4 states the same rule for bolts in different words (there the
 * upper bound is E max). ⇒ On a fully threaded screw the E band is simply the WRONG RULE.
 * For 1/4"-20 that is not a rounding difference: E min is 0.2450, the minimum pitch diameter is
 * **0.2127**. Quoting E understates the permitted variation by 0.032" — the same error direction
 * the ISO 4014 grade gate exists to prevent.
 *
 * Returns null when the page doesn't say, so callers can withhold rather than assume either way. */
export function detectFullyThreaded(): boolean | null {
  const v = topLevelValue("Threading");
  if (!v) return null;
  if (/fully\s+threaded/i.test(v)) return true;
  if (/partially\s+threaded/i.test(v)) return false;
  return null;
}

/* The head height McMaster PRINTS, in inches — the input to Trap 1 on the inch hex path.
 *
 * ⭐ Live `92240A539` prints `Head > Height: 5/32"`, which is the hex CAP SCREW's basic head
 * height at 1/4" (the BOLT's is 11/64). Since the page names neither ASME product, this number is
 * the only thing that decides which table applies — see `resolveInchProductByHeadHeight()`.
 *
 * ⚠⚠ GROUP-SCOPED ON PURPOSE, and this is the whole reason it is a function and not a one-liner.
 * It reads the grouped key `Head Height`, never a bare `Height`. The live capture confirms
 * `Head > Width/Height` carry `row-indented`, so `toMap()` files them under the group key — but
 * `toMap()` ALSO exposes grouped labels bare as a last resort, so `specValue("Height")` would
 * happily return a pin's overall height, or any other family's `Height`, on a page that has no
 * head at all. Feeding that to the resolver would pick an ASME product from an unrelated number.
 *
 * Returns null on a millimetre page: this feeds the INCH tables only. */
export function detectHeadHeightInch(): number | null {
  const v = groupedValue("Head", "Height");
  if (!v || /\bmm\b/i.test(v)) return null;
  let m = v.match(/(\d+)\s*[-\s]\s*(\d+)\s*\/\s*(\d+)/);   // 1-1/8" / 1 1/8"
  if (m) return parseInt(m[1]!, 10) + parseInt(m[2]!, 10) / parseInt(m[3]!, 10);
  m = v.match(/(\d+)\s*\/\s*(\d+)/);                        // 5/32"
  if (m) return parseInt(m[1]!, 10) / parseInt(m[2]!, 10);
  m = v.match(/([\d.]+)/);                                  // 0.19"
  if (m) return parseFloat(m[1]!);
  return null;
}

/* The head width (across flats) McMaster PRINTS, in mm — the metric twin of the reader above, and
 * group-scoped for the same reason.
 *
 * ⭐ Live `91280A661` (M10×120, session 33) cites DIN 931 AND ISO 4014 and prints `Head > Width:
 * 17 mm` — DIN's wrench size; ISO's is 16. With both standards cited, the printed number is the
 * only thing on the page that says which one the part was made to. Every M10 series in McMaster's
 * steel hex-head-screw leaf prints 17 (one prints 16), so this is the common case, not a corner.
 *
 * Returns null on an inch page or when no Head > Width is printed. */
export function detectHeadWidthMm(): number | null {
  const v = groupedValue("Head", "Width");
  if (!v || !/\bmm\b/i.test(v)) return null;
  const m = v.match(/([\d.]+)/);
  return m ? parseFloat(m[1]!) : null;
}

/* Which standard governs this pin's LENGTH tolerance. `din6325` (js14) and `iso8734` (banded ±)
 * are both shippable — they are separately sourced and they give DIFFERENT numbers, so they must
 * stay distinct here; see src/engines/pinLength.ts. Everything else is named so the panel can say
 * *why* it is withholding rather than going silent.
 *
 * ⭐ DIN 6325 is tested before ISO 8734 deliberately, and the reason CHANGED on 2026-08-02.
 * It used to be "only the DIN number is sourced". Both are sourced now, so the ordering is doing
 * real work: 91595A951 cites BOTH standards, and a pin claiming both must satisfy the
 * intersection of the two — i.e. the TIGHTER one. js14 is tighter than the ISO band at every
 * tabulated length (at l=4: ±0.15 vs ±0.25; at l=50: ±0.31 vs ±0.5), so returning din6325 first
 * yields the conservative, correct answer for a dual-cited pin. Do not reorder these two. */
/* 🔴 CLASSES B & D (screenshot audit v0.9.24) — a CITED standard the list didn't recognise was
 * reported as "no standard named," a FALSE statement about the page (the same class of error as the
 * `Mil. Spec.` bug — see detectMilSpec()). Two families were missing:
 *   - `grooved` — grooved pins per ISO 8739–8747 (`98400A722` cites ISO 8745, `5429N113` ISO 8740).
 *     McMaster prints their diameter tolerances; we hold no grooved-pin length table, so the panel
 *     should say "nothing to add," not "this page names no standard."
 *   - `din7979` — pull-out (tapped) dowels per DIN 7979D (`97355A571`, `98432A286`). Its length
 *     tolerance is SINGLE-SOURCED (see DATA.md), so it joins the `missing` withhold with DIN 7 /
 *     ASME-inch — named and not shipped, not silently absent. */
export type DowelLengthStd =
  | "din6325" | "iso8734" | "iso2338" | "din7" | "din7979"
  | "iso8744" | "grooved" | "asme-inch" | null;

export function detectDowelLengthStandard(): DowelLengthStd {
  const spec = getSpecs()["Specifications Met"] || "";
  if (/DIN\s?6325/i.test(spec)) return "din6325";
  if (/ISO\s?8734/i.test(spec)) return "iso8734";
  if (/ISO\s?2338/i.test(spec)) return "iso2338";
  if (/DIN\s?7979/i.test(spec)) return "din7979";        // pull-out (tapped) dowels; ISO 8735 band
  /* ⭐ ISO 8744 SPLIT OUT OF `grooved` 2026-09-16 — it is the ONE grooved standard whose length
   * table we hold, and it must be answered before the family catch-all below swallows it.
   * ⛔ ORDER IS LOAD-BEARING: `grooved`'s regex matches 8744 too, so moving this line below it
   * silently reverts the serve to a withhold. Mutation-checked. The other grooved standards are
   * different pin TYPES and keep their withhold — §0a-6 on what assuming a shared length rule costs. */
  if (/ISO\s?8744/i.test(spec)) return "iso8744";
  if (/ISO\s?87(39|4[0-7])|DIN\s?147[0-7]/i.test(spec)) return "grooved"; // grooved pins ISO 8739–8747 / DIN 1470–1477
  if (/DIN\s?7\b/i.test(spec)) return "din7";           // \b keeps DIN 7346 out (DIN 7979 handled above)
  if (/(?:ASME|ANSI)\s?B18\.8\.2/i.test(spec)) return "asme-inch";
  return null;
}

/* Which standard governs a METRIC socket head cap screw's LENGTH tolerance.
 *
 * ⭐ THIS GATE IS THE WHOLE FEATURE, and it exists because the two standards genuinely disagree —
 * they are not two transcriptions of one number (SOURCING_ISO4759.md §4):
 *   ISO 4762 / DIN 912 → ISO 4759-1 product grade A → `js15`, depends on LENGTH ONLY
 *   ASME B18.3.1M      → a 2-D diameter × length table, LOOSER by up to ~3x
 * M12 x 100: ISO says ±0.70, ASME says ±1.0. M24 x 250: ISO ±0.925, ASME ±3.0.
 * ⚠ So the value must be chosen by WHICH STANDARD THE PART IS SOLD TO, never by the fact that it
 * is a metric socket head cap screw. McMaster sells both families.
 *
 * ⚠ Returns null when the page names neither — and null must render as a WITHHELD ROW naming both,
 * not as a guess. Guiding Principle 1 applies to the CHOICE OF STANDARD, not only to the digits.
 * 📌 `91290A254` prints "Specifications Met: DIN 912, ISO 4762", which is what makes this
 * implementable at all — verified live 2026-08-05.
 *
 * ⚠ ISO is checked FIRST, deliberately, and this is the same reasoning as
 * detectDowelLengthStandard's DIN-6325-before-ISO-8734 ordering: a screw citing BOTH must satisfy
 * the intersection, i.e. the TIGHTER rule, and ISO's js15 is tighter than ASME everywhere the two
 * are tabulated. Do not reorder. */
export type MetricScrewLengthStd = "iso4759" | "asme-b18-3-1m" | null;

export function detectMetricScrewLengthStandard(): MetricScrewLengthStd {
  const spec = getSpecs()["Specifications Met"] || "";
  if (/ISO\s?4762/i.test(spec) || /DIN\s?912\b/i.test(spec)) return "iso4759";
  // \b so B18.3.1 does not swallow B18.3.1M's siblings (B18.3.4M button, B18.3.5M flat).
  if (/(?:ASME|ANSI)\s?B18\.3\.1M\b/i.test(spec)) return "asme-b18-3-1m";
  return null;
}

/* Head style, for the screw families whose PHYSICAL dimensions we can derive (PLAN S3/S4).
 *
 * ⚠ THE TRAP THIS EXISTS TO AVOID: "Flat Head Socket Cap Screw" contains the words "socket" and
 * "cap screw" but is governed by **ISO 10642 / ASME B18.3.5**, whose head diameter and height are
 * nothing like ISO 4762's. `91253A312` — already a regression SKU and a fixture — is exactly that
 * part. Showing it ISO 4762 head dimensions would be the dowel bug all over again: a plausible
 * number, confidently wrong. So every competing head style is excluded FIRST, and the match
 * requires positive evidence of a cheese/cylindrical socket head rather than merely "socket".
 *
 * Returns null for anything not positively identified — the panel then shows nothing new. */
/* "hex-external" = a STANDARD external hex head whose ASME product the page does not name.
 * ⚠ It is deliberately NOT resolved to a product here. Telling a hex bolt from a hex cap screw
 * (Trap 1) needs the two products' BASIC head-height tables, which live in `hexbolt.ts` — and
 * detection's job is to report what the page says, not to reach into an engine. The panel calls
 * `resolveInchProductByHeadHeight()` and withholds when it returns null. */
export type HeadStyle = "socket-head-cap" | "hex-bolt" | "hex-cap-screw" | "hex-external" | null;

export function detectHeadStyle(): HeadStyle {
  const s = getSpecs();
  const name = (document.querySelector("h1")?.textContent || document.title || "");
  const spec = s["Specifications Met"] || "";
  // McMaster's real head-style rows vary by family — `91253A312` carries "Fastener Head Type" and
  // "Flat Head Profile", not "Head Type" — so the haystack is deliberately wide. Over-collecting
  // here only ever makes the EXCLUSION more likely to fire, which is the safe direction.
  const hay = [
    name, spec,
    s["Head Type"] || "", s["Fastener Head Type"] || "", s["Flat Head Profile"] || "",
    s["Drive Style"] || "", s["Screw Head"] || "", s["Head Style"] || "",
  ].join(" ");

  // Excluded head styles: each is a DIFFERENT standard with a different head table.
  if (/\b(flat|countersunk|button|dome|pan|round|cheese head slotted|shoulder|set)\b/i.test(hay)) return null;
  if (/ISO\s?10642|ISO\s?7380|ISO\s?7379|ASME\s?B18\.3\.[2-9]/i.test(spec)) return null;

  // Positive evidence, either the governing standard or an explicit socket-head name.
  if (/ISO\s?4762|DIN\s?912/i.test(spec)) return "socket-head-cap";
  if (/socket\s+head\s+cap\s+screw/i.test(hay)) return "socket-head-cap";
  if (/ASME\s?B18\.3\b/i.test(spec) && /socket\s+head/i.test(hay)) return "socket-head-cap";

  /* 🔴 LIVE FIX 2026-08-04 (session 8) — the three rules above ALL MISS McMaster's real inch
   * pages, which is why Gate G-S3/4 failed on its first live look. On `91251A242`:
   *   - the product is titled "Socket Head **Screw**", not "socket head **cap** screw", so the
   *     name rule misses by one word;
   *   - "Specifications Met" is **ASTM A574** — the MATERIAL/strength spec. McMaster does not
   *     cite ISO 4762, DIN 912 or ASME B18.3 on this page at all, so both standard rules miss.
   * The rules were written from the standards' vocabulary rather than from McMaster's, and the
   * fixtures were written to match the rules — so 240 tests passed against a page shape that
   * does not exist. ⇒ Match McMaster's OWN structured fields instead of its prose.
   *
   * ⚠ Why this is still tight, not a loosening: `Socket Head Profile` is McMaster's dedicated
   * field for this family, and it is required to read **Standard** — a LOW-head socket cap screw
   * (ISO 7984 / DIN 6912) says "Low" there and has a completely different head table, so it must
   * keep falling through. The head-style exclusions above have already run, so flat/button/
   * countersunk are gone before this line is reached. Verified live: 91251A242 carries
   * `Socket Head Profile: Standard` + `Fastener Head Type: Socket`. */
  const profile = s["Socket Head Profile"] || "";
  if (/^standard$/i.test(profile.trim()) && /socket/i.test(s["Fastener Head Type"] || "")) {
    return "socket-head-cap";
  }
  return detectHexHeadStyle(hay, spec);
}

/*
 * S5 — EXTERNAL HEX heads: ASME B18.2.1 (inch) and ISO 4014/4017 (metric).
 *
 * ⏳⏳ **UNVERIFIED AGAINST A REAL McMASTER PAGE.** No hex-head SKU has ever been loaded by this
 * project, so unlike the socket-head rules below — which were REWRITTEN after a live pass proved
 * them wrong (§0a-10) — these are reasoned, not observed. Treat every rule here as a hypothesis.
 * ⚠ The specific thing session 8 got wrong and this cannot yet get right: McMaster writes its own
 * vocabulary, not the standards' ("Socket Head Screw", cites ASTM A574). The equivalent hex-side
 * vocabulary is unknown. **First live hex page: capture the spec table verbatim, then fix this.**
 *
 * ⚠ THE EXCLUSIONS CARRY MORE WEIGHT THAN THE POSITIVES, because "hex" is overloaded across
 * families that each follow a DIFFERENT standard with a different head table:
 *   - hex head MACHINE screws   → ASME B18.6.3, not B18.2.1
 *   - HEAVY hex bolts/screws    → B18.2.1 Tables 3/5, a wider head we do not encode
 *   - hex FLANGE / hex WASHER   → integral flange, a different head entirely
 *   - hex LAG screws            → B18.2.1 Table 9, wood thread
 *   - hex SOCKET / hex DRIVE    → an internal drive; the socket-head path above owns those
 * Every one of these would render plausible, confident, WRONG numbers — the dowel-bug shape.
 */
/*
 * 🔴 SESSION 46 (2026-11-16, Niv on live `94705A711`): McMaster tags some REGULAR-head screws
 * `Hex Head Profile: Heavy`. 94705A711 (3/8"-16) sits in the "High-Pressure Steel Heavy Hex Head
 * Screws" leaf but prints `Head > Width 9/16"`, `Height 15/64"` — the regular hex cap screw's F and
 * basic H. ASME B18.2.1 heavy hex starts at 1/2", so a 3/8" "heavy" cannot be one. The `heavy`
 * exclusion below turned the page away and the panel said "I hold no hex head screw dimension
 * table", which was false: the regular B18.2.1 tables ARE held, double-sourced.
 * ⇒ When the page cites ASME B18.2.1 and its printed width equals the REGULAR table's F (bolt and
 * cap screw share it) and NOT the heavy table's, hand it to `hex-external`. The panel then picks bolt
 * vs cap screw from the printed head height exactly as on a Standard page, and withholds if neither.
 * At 1/2" and up the heavy F is always wider than the regular F, so the two can never be confused.
 */
function heavyTaggedRegularHead(): boolean {
  const s = getSpecs();
  if (!/^heavy$/i.test((s["Hex Head Profile"] || "").trim()) || !/hex/i.test(s["Fastener Head Type"] || "")) return false;
  if (!/ASME\s?B18\.2\.1(?![\d.])/i.test(s["Specifications Met"] || "")) return false;
  const width = groupedValue("Head", "Width");
  if (/\bmm\b/i.test(width)) return false;
  const d = detectScrewNominalInch() ?? fractionInch((s["Thread Size"] || "").replace(/\s*-\s*\d+\s*$/, ""));
  const w = fractionInch(width);
  if (d == null || w == null) return false;
  const heavy = lookupHeavyHex(d);
  if (heavy && Math.abs(heavy.fMax - w) < 0.0006) return false;
  const regular = lookupHexInchByNominal(d, "hex-cap-screw") ?? lookupHexInchByNominal(d, "hex-bolt");
  return regular != null && Math.abs(regular.fMax - w) < 0.0006;
}

/*
 * 🔴 SESSION 51 (2026-12-04, Niv on live `92620A241`): McMaster's 92620A hex head screws cite
 * `ASME B18.2.1 · ASME B18.6.3 · SAE J429` on one page. The B18.6.3 exclusion below turned the page
 * away from the B18.2.1 tables, the B18.6.3 machine-screw section rightly refused its 7/16" head, and
 * the panel said "I hold no hex head screw dimension table" — false again, as in session 46.
 * ⇒ When the page cites BOTH, its printed head decides: a head that is the B18.6.3 row's (width and
 * height in 64ths) stays with the machine-screw section; otherwise, a printed width equal to the
 * REGULAR B18.2.1 F goes to `hex-external`, which picks bolt vs cap screw from the printed height and
 * withholds if neither. 1/4": B18.6.3 head 3/8" vs B18.2.1 7/16"; at 1/2" the widths coincide (3/4")
 * and the B18.6.3 height match (13/32") is what keeps a machine-screw page out.
 */
function dualCitedB1821Head(): boolean {
  const s = getSpecs();
  const spec = s["Specifications Met"] || "";
  if (!/ASME\s?B18\.2\.1(?![\d.])/i.test(spec) || !/ASME\s?B18\.6\.3(?![\d.])/i.test(spec)) return false;
  if (!/^hex$/i.test((s["Fastener Head Type"] || "").trim())) return false;
  const width = groupedValue("Head", "Width");
  if (/\bmm\b/i.test(width)) return false;
  const d = detectScrewNominalInch() ?? fractionInch((s["Thread Size"] || "").replace(/\s*-\s*\d+\s*$/, ""));
  const w = fractionInch(width);
  const h = fractionInch(groupedValue("Head", "Height"));
  if (d == null || w == null) return false;
  const machine = lookupHexMachineHead(d);
  if (machine && h != null && Math.abs(to64ths(machine.aMax) - w) < 0.0006 && Math.abs(to64ths(machine.hMax) - h) < 0.0006) return false;
  const regular = lookupHexInchByNominal(d, "hex-cap-screw") ?? lookupHexInchByNominal(d, "hex-bolt");
  return regular != null && Math.abs(regular.fMax - w) < 0.0006;
}

/* `9/16"`, `1-1/8"`, `1 1/8`, `0.5"` → inches; anything else → null. */
function fractionInch(v: string): number | null {
  const t = (v || "").replace(/["″]/g, "").trim();
  let m = /^(\d+)[\s-]+(\d+)\/(\d+)$/.exec(t);
  if (m) return +m[1]! + +m[2]! / +m[3]!;
  m = /^(\d+)\/(\d+)$/.exec(t);
  if (m) return +m[1]! / +m[2]!;
  m = /^(\d*\.?\d+)$/.exec(t);
  return m ? parseFloat(m[1]!) : null;
}

function detectHexHeadStyle(hay: string, spec: string): HeadStyle {
  if (!/\bhex(agon(al)?)?\b/i.test(hay)) return null;
  // An internal hex is a DRIVE, not a head. The socket path above has already claimed the real
  // ones, so anything still saying "socket"/"drive" here is not an external hex head.
  if (/\b(socket|drive|internal)\b/i.test(hay)) return null;
  if (heavyTaggedRegularHead()) return "hex-external";
  if (/\b(heavy|flange|washer|lag|machine\s+screw|tap\s+bolt|structural)\b/i.test(hay)) return null;
  if (/B18\.2\.3\.[0-9]/i.test(spec)) return null;
  if (/ASME\s?B18\.6\.3/i.test(spec)) return dualCitedB1821Head() ? "hex-external" : null;

  /* METRIC first, and by the standard rather than by the name: ISO 4014/4017 and DIN 931/933 are
   * the only metric hex families we hold a table for. ⚠ The DIN-vs-ISO divergence at M10/M12/M14/
   * M22 is NOT resolved here — detection reports the family, and `hexbolt.ts` + the panel decide
   * what may be shown, exactly as the metric screw length gate does (§0a-14). */
  if (/ISO\s?401[47]|DIN\s?93[13]/i.test(spec)) return "hex-bolt";

  /* INCH. ⚠⚠ TRAP 1: a hex bolt and a hex cap screw are DIFFERENT ASME products with different
   * head heights and body diameters, so this must never fall back to a default. When the page
   * does not say which, return null and show nothing — "a wrong number is worse than no number",
   * and here the wrong number is a head height a buyer sets a wrench clearance from. */
  if (/hex\s+(head\s+)?cap\s+screw/i.test(hay)) return "hex-cap-screw";
  if (/hex\s+(head\s+)?bolt/i.test(hay)) return "hex-bolt";

  /* 🔴 LIVE FIX 2026-08-07 (session 12) — the two rules above MISS McMaster's real hex page, and
   * they miss it by ONE WORD, exactly as the socket-head rules did in session 8 (§0a-10).
   * Verbatim from `92240A539` (captured, `HEX_92240A539`): the product is titled
   * "18-8 Stainless Steel Hex Head **Screw**" — neither ASME product name — so neither regex
   * fires and this function returned null. The panel fell back to pitch Ø only.
   * ⇒ Match McMaster's OWN structured fields, which the live capture proves are present:
   *     Hex Head Profile: Standard   |   Fastener Head Type: Hex   |   Drive Style: External Hex
   *
   * ⚠ Why this is TIGHT, not a loosening — the same argument as the socket-head fix:
   *   - `Hex Head Profile` is McMaster's dedicated field for this family and is required to read
   *     **Standard**, so a HEAVY hex (B18.2.1 Tables 3/5, a wider head we do not encode) says
   *     "Heavy" there and keeps falling through. That is a SECOND, independent guard on top of
   *     the `heavy` exclusion above;
   *   - every competing head style has already been excluded before this line is reached.
   *
   * ⚠⚠ AND IT STOPS SHORT OF THE PRODUCT. These fields identify the FAMILY; nothing on the page
   * says whether ASME B18.2.1 tabulates it as a hex bolt or a hex cap screw, and those have
   * different head heights and body diameters. Returning either one here would be Trap 1 with a
   * confident face on it. `hex-external` hands that decision to the panel, which resolves it from
   * the head height McMaster PRINTS and withholds when it cannot. */
  const hs = getSpecs();
  const hexProfile = hs["Hex Head Profile"] || "";
  if (/^standard$/i.test(hexProfile.trim()) && /hex/i.test(hs["Fastener Head Type"] || "")) {
    return "hex-external";
  }
  return null;
}

/* Slotted spring-pin family. "asme-inch" = ASME B18.8.2 (inch) — we do NOT have that data,
 * so the UI must not show ISO 8752 metric numbers for it. */
export function detectSpringStandard(): "heavy" | "light" | "asme-inch" | null {
  const spec = getSpecs()["Specifications Met"] || "";
  /* Both inch pin standards, matching the coiled sibling below — see its comment. */
  if (/ASME\s?B18\.8\.[24]/i.test(spec)) return "asme-inch";
  if (/ISO\s?8752|DIN\s?1481/i.test(spec)) return "heavy";
  if (/ISO\s?13337|DIN\s?7346/i.test(spec)) return "light";
  return null;
}

/* 🐞🐞 THIS MISSED **ASME B18.8.2** WHILE ITS SLOTTED SIBLING CAUGHT IT (2026-08-07, live
 * `95755A481`) — and `inchSpringGuard`'s own comment already read "Inch spring pins (ASME B18.8.2 /
 * B18.8.4)". **The guard was written for both standards and only one was ever implemented here.**
 *
 * `95755A481` is a 5/16" HEAVY-DUTY COILED pin citing `ASME B18.8.2`. It slipped the guard and was
 * served ISO 8750 METRIC numbers for the "nearest standard size", Ø8 mm — for a pin that is
 * 7.938 mm. ⚠ And McMaster's own printed `For Hole Diameter 0.312"–0.319"` (7.925–8.103 mm)
 * DISAGREES with the Ø8 H12 hole we recommended (8.000–8.150 mm): our range sits high and its top
 * exceeds McMaster's maximum. On a spring pin the hole IS the grip, so that is a real error.
 *
 * ⭐ THE SCOPED-GUARD LESSON, EIGHTH INSTANCE, and the first time it appeared as two SIBLING
 * functions disagreeing rather than one guard being too narrow. ⇒ Both detectors now accept both
 * inch standards: guarding is the safe direction, and a pin sold to either is one we lack data for.
 * ⚠ Enumerate every family that needs a guard when you write it — the comment already had. */
export function detectCoiledStandard(): "standard" | "heavy" | "light" | "asme-inch" | null {
  const spec = getSpecs()["Specifications Met"] || "";
  if (/ASME\s?B18\.8\.[24]/i.test(spec)) return "asme-inch";
  if (/ISO\s?8750/i.test(spec)) return "standard";
  if (/ISO\s?8748/i.test(spec)) return "heavy";
  if (/ISO\s?8751/i.test(spec)) return "light";
  return null;
}

/* ⭐ McMaster's OWN structured duty field — the §0a-10 / §0a-21 lesson, third instance.
 * `95755A481` prints `Duty Rating: Heavy` while the panel said "Assuming ISO 8750 (STANDARD duty)
 * — confirm the duty on the page". The page HAD said it, in a field of its own, and we assumed the
 * opposite. ⚠ Used only to replace that assumption, never to override a cited ISO standard, and
 * the panel says where it came from — inferring the duty from a McMaster field is weaker evidence
 * than a citation and must not be presented as one. */
export function detectDutyRating(): "standard" | "heavy" | "light" | null {
  const v = (specValue("Duty Rating") || "").toLowerCase();
  if (/\bheavy\b/.test(v)) return "heavy";
  if (/\blight\b/.test(v)) return "light";
  if (/\bstandard\b/.test(v)) return "standard";
  return null;
}

export function detect(): DetectionResult {
  const std = detectStandard();
  const cls = detectThreadClass();
  const dcls = detectDowelClass();
  return {
    isProductPage: isProductPage(),
    partType: detectPartType(),
    standardsCited: std ? [std] : [],
    nominalMm: detectNominalMm(),
    hasShownTolerance: detectHasTolerance(),
    ...(cls ? { threadClass: cls } : {}),
    ...(dcls ? { dowelClass: dcls } : {}),
    units: detectUnits() === "inch" ? "in" : "mm",
    specs: getSpecs(),
  };
}
