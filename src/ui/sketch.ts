/* Schematic part sketches (S2).
 *
 * SCHEMATIC, NOT TO SCALE — deliberate (PLAN D3). A to-scale 1/2"-13 x 6" screw renders as an
 * unreadable sliver at 360 px panel width, and extreme aspect ratios read as rendering bugs.
 * Fixed proportions per archetype always read correctly, and the sketch's job is to answer
 * "which dimension is this?", not "how long is it?".
 *
 * This module owns the CALLOUT LETTERS. `dimensions.ts` prints whatever letter the caller puts in
 * `DimensionSpec.callout`, so if the panel picked letters itself the table and the sketch would
 * drift apart the moment a family gains or loses a dimension — the sketch would point at B while
 * the table called it A. `calloutLetters()` is the single source of truth for both; the panel must
 * build its DimensionSpecs from it.
 *
 * Marks are drawn only for the keys actually passed in, so a family whose socket size isn't
 * sourced yet simply doesn't draw that callout instead of pointing at nothing.
 */
import type { Archetype } from "../types";

/** Canonical dimension order per archetype — also the letter order (A, B, C...).
 *  A key listed here MUST have a mark in that archetype's sketch; `tests/sketch.test.ts`
 *  asserts the invariant in both directions. */
const CANONICAL: Partial<Record<Archetype, string[]>> = {
  "dowel-pin": ["diameter", "length"],
  "spring-pin": ["free-od", "length"],
  // Order matters: it IS the letter order, and it is chosen to match how a buyer reads the part —
  // the head first (it sets the counterbore), then the socket, then the shank.
  "socket-head-cap": ["head-dia", "head-height", "socket-size", "body-dia", "length"],
  /* Hex bolts lead with across-flats because it is the WRENCH SIZE — the first thing anyone looks
   * up on a hex head, and the number this family exists to get right. */
  "hex-bolt": ["across-flats", "across-corners", "head-height", "body-dia", "length"],
  /* Round-head grooved drive stud (ASME B18.8.2). Head first — its Ø and height are the numbers
   * McMaster omits and this archetype exists to surface — then the grooved shank diameter, then
   * length.
   * ⚠ `length` was ADDED 2026-09-11. The comment here used to read "No length key: ASME B18.8.2
   * states no length tolerance for grooved products" — which is false (§8.5.2 states ±0.01 in.;
   * see `pinLength.ts`).
   * 📌 This array's ORDER no longer decides this archetype's callouts: from 2026-09-15 the panel
   * feeds it real symbols (`D` head Ø · `k` head height · `d` shank Ø · `L` length) through
   * `calloutLabels()`, per the N1 rule below. The order still matters as the POSITIONAL FALLBACK
   * if a symbol is ever missing, so leave it reading head → head → shank → length. */
  "grooved-head-pin": ["head-dia", "head-height", "body-dia", "length"],
  /* Pull-out (tapped) dowel pin. The dimensions are a plain dowel's — the tapped hole is not one
   * we quote — so the KEYS and therefore the letters are identical to `dowel-pin`. That is
   * deliberate: A is the diameter and B is the length on both, so a reader moving between a plain
   * and a pull-out page reads the same drawing vocabulary. Only the picture differs. */
  "pull-out-pin": ["diameter", "length"],
  /* Hex nut (DIN 934 / ASME B18.2.2). Flats first — the wrench size, same reasoning as the bolt —
   * then the nut's height. */
  "hex-nut": ["across-flats", "nut-height"],
  /* Flat (countersunk), button and pan heads (v0.9.60): head Ø, then head height — the two numbers
   * McMaster prints bare and these tables bound — then length (session 39). A flat head's length is
   * measured OVERALL and a button/pan head's from UNDER the head, so the mark starts at a different
   * face per archetype; see `headLengthMarkAt`. */
  "flat-head": ["head-dia", "head-height", "head-angle", "socket-size", "length"],
  "button-head": ["head-dia", "head-height", "socket-size", "length"],
  "pan-head": ["head-dia", "head-height", "length"],
  /* Retaining rings (DIN 471 shaft / DIN 472 bore): the ring's free Ø, its thickness, then the
   * groove Ø and width the ring sits in. The panel feeds the standard's own symbols (d₃ s d₂ m). */
  "retaining-ring-ext": ["free-dia", "thickness", "groove-dia", "groove-width"],
  "retaining-ring-int": ["free-dia", "thickness", "groove-dia", "groove-width"],
  /* ISO 3547 wrapped bush (0.9.60), drawn in half section: outside Ø before press-fit, wall, the
   * bore once pressed in, then length. Housing and shaft are table rows with no mark. */
  "bushing": ["outside-dia", "wall", "assembled-id", "length"],
  "flanged-bushing": ["outside-dia", "wall", "assembled-id", "length"],
  /* ASME B18.21.1 split lock washer (0.9.63): face view with the split, then the section the two
   * cross-section limits live on. Inside Ø first — it is the one band; the rest are one-sided. */
  "split-washer": ["id", "od", "thickness", "width"],
  /* ASME B18.21.1 Type B flat washer: the split washer's face and section, without the split or helix. */
  "flat-washer": ["id", "od", "thickness"],
  /* ASME B18.3 hex socket set screw (0.9.63): thread major Ø D, socket J in the end view, cup point C
   * at the tip, length. */
  "set-screw": ["major-dia", "socket-size", "cup-dia", "length"],
};

const LETTERS = "ABCDEFGH";

/** Map the present keys to callout letters, in the archetype's canonical order.
 *  Keys the sketch doesn't know about still get a letter (they render in the table with no
 *  callout on the drawing) rather than being dropped — a missing row is worse than a missing mark. */
export function calloutLetters(archetype: Archetype, keys: string[]): Record<string, string> {
  const order = CANONICAL[archetype] ?? [];
  const ordered = order.filter((k) => keys.includes(k));
  const unknown = keys.filter((k) => !order.includes(k));
  const out: Record<string, string> = {};
  [...ordered, ...unknown].forEach((k, i) => { out[k] = LETTERS[i] ?? ""; });
  return out;
}

/*
 * ⭐ CALLOUTS ARE THE STANDARD'S OWN SYMBOLS WHEN WE HAVE THEM (Niv's call, 2026-08-04).
 *
 * The panel used to show BOTH: a positional letter in the callout column AND the standard's symbol
 * beside the label — so a single dimension carried two different letters, and the one that matched
 * the drawing was not the one the eye landed on. Using `dk` / `k` / `s` / `ds` as the callout
 * itself collapses that to one system, and it is the system ISO 4762 and ASME B18.3 already use,
 * so a buyer cross-checking against the standard reads the same letter on our sketch.
 *
 * ⚠ Note the symbols are PER STANDARD, not per dimension: head diameter is `dk` under ISO 4762 and
 * `A` under ASME B18.3. That is correct and intended — each page shows the vocabulary of the
 * standard that governs that part.
 *
 * Falls back to positional letters, deliberately, in three cases — a half-symbol drawing would be
 * worse than either scheme alone:
 *   1. no symbol map supplied;
 *   2. ANY present dimension lacks a symbol (all-or-nothing);
 *   3. two dimensions would share a symbol, which would make the drawing ambiguous.
 */
export function calloutLabels(
  archetype: Archetype, keys: string[], symbols?: Record<string, string>,
): Record<string, string> {
  const letters = calloutLetters(archetype, keys);
  if (!symbols || !keys.length) return letters;

  const vals = keys.map((k) => (symbols[k] ?? "").trim());
  if (vals.some((v) => !v)) return letters;
  if (new Set(vals).size !== vals.length) return letters;

  const out: Record<string, string> = {};
  keys.forEach((k, i) => { out[k] = vals[i]!; });
  return out;
}

/* --- SVG primitives ------------------------------------------------------
 * Arrowheads are drawn as explicit polygons rather than <marker defs>: marker ids are
 * document-global, and this panel is injected into McMaster's own page, where a colliding id
 * would silently repoint their arrows or ours. */
function arrow(pts: string): string { return '<polygon class="mtol-sk-arrow" points="' + pts + '"/>'; }
function line(x1: number, y1: number, x2: number, y2: number, cls = "mtol-sk-dim"): string {
  return '<line class="' + cls + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>';
}
/* A PILL, not a circle — because callouts are now the standard's symbols and those run to two or
 * three characters (`dk`, `ds`). A fixed 8.5 px circle fits "A" and clips "dk". The pill collapses
 * to a circle at one character, so single-letter callouts look exactly as they did.
 * (`.mtol-sk-badge` styles fill/stroke only, so it applies to a <rect> unchanged.) */
function badge(cx: number, cy: number, label: string): string {
  const n = Math.max(1, label.length);
  const h = 17;
  const w = n === 1 ? h : 10 + n * 7;
  const x = Math.round((cx - w / 2) * 10) / 10;
  return '<rect class="mtol-sk-badge" x="' + x + '" y="' + (cy - h / 2) +
    '" width="' + w + '" height="' + h + '" rx="' + (h / 2) + '"/>' +
    '<text class="mtol-sk-letter" x="' + cx + '" y="' + cy + '">' + label + "</text>";
}
/** A mark is focusable and carries data-dim-key so row <-> callout highlighting is pure CSS + a
 *  class toggle, with no coupling back to the table renderer. */
function mark(key: string, label: string, svg: string): string {
  return '<g class="mtol-sk-mark" data-dim-key="' + key + '" tabindex="0" role="img" aria-label="' +
    label + '">' + svg + "</g>";
}

/* --- Archetype geometry --------------------------------------------------
 * Coordinates are hand-placed in a 210x100 box. Keep the part body inside x 26..168, y 22..62 so
 * the diameter dimension has room on the right and the length dimension below. */

/** Side view, chamfered both ends — reads as a pin at a glance and matches the real end form. */
function dowelBody(): string {
  return '<path class="mtol-sk-body" d="M31,22 H163 L168,27 V57 L163,62 H31 L26,57 V27 Z"/>';
}

/* --- pull-out (tapped) dowel pin -----------------------------------------------------------
 * 🔴 AUDIT §G — Niv, 2026-09-05, on `97355A571` and `98432A286`: *"sketch do not fit the product."*
 * Both pages rendered the PLAIN `dowel-pin` cylinder — while the panel three inches below devoted a
 * whole *Thread — not on the page* block to the tapped hole the drawing didn't show. Class C's shape
 * once more: the withhold reasoning was fixed, the picture was not.
 *
 * ⭐ DRAWN TO THE DRAFTING CONVENTION FOR AN INTERNAL THREAD IN SECTION, not invented: the drilled
 * hole (the thread's CREST, which for a hole is the minor Ø) is the solid outline, and the thread
 * ROOT — the major Ø the screw's crest reaches — is the thinner pair of lines outside it. That is
 * what a machinist reads as "tapped", and it is how McMaster's own CAD drawing of `97355A571`
 * dimensions it (`M8 x 1.25mm` against the bore, thread depth called off the left face).
 * The blind hole ends in the drill point every tapped hole has.
 *
 * ⚠ The BODY is `dowelBody()` unchanged, and the two dimension marks are the plain pin's, reused
 * verbatim — so the badge positions here are ones already proven against clipping on real pages
 * (v0.7.7). Only the hole is new geometry. Same reasoning as the hex archetype's borrowed badges.
 * 📌 NOT DRAWN YET: the vent flat on `98432A286` (`Shaft Type: Flat`). It is a real difference and
 * it is honest to leave it out rather than draw a flat we do not dimension — the tapped hole is
 * what both pins have and what both drawings were missing. */
function pullOutBody(): string {
  return dowelBody() +
    /* Drilled hole with its conical point, opening at the left face (x=26).
     * ⭐ DEPTH SET FROM McMASTER'S OWN DRAWINGS, not by eye: `98432A286` calls off *8mm Thread
     * Depth* on a 40 mm pin and `97355A571` 16 mm on 40 — so the tapped end takes a fifth to a
     * quarter of the length, not the ~40% the first attempt drew. 26→62 of a 26→168 body is 25%. */
    '<path class="mtol-sk-slot-fill" d="M26,34 H56 L62,42 L56,50 H26 Z"/>' +
    /* Thread root: thin lines outside the bore, ending at the run-out SHORT OF THE DRILL POINT —
     * which is not decoration, it is what a blind tapped hole actually is. */
    '<path class="mtol-sk-thread" d="M26,30 H56 M26,54 H56 M56,30 V54"/>';
}

function diameterMark(key: string, letter: string): string {
  return mark(key, "Diameter, callout " + letter,
    line(168, 22, 186, 22, "mtol-sk-ext") + line(168, 62, 186, 62, "mtol-sk-ext") +
    line(182, 22, 182, 62) +
    arrow("182,22 179,29.5 185,29.5") + arrow("182,62 179,54.5 185,54.5") +
    badge(199, 42, letter));
}

function lengthMark(letter: string): string {
  return mark("length", "Length, callout " + letter,
    line(26, 62, 26, 84, "mtol-sk-ext") + line(168, 62, 168, 84, "mtol-sk-ext") +
    line(26, 80, 168, 80) +
    arrow("26,80 33.5,77 33.5,83") + arrow("168,80 160.5,77 160.5,83") +
    badge(97, 93, letter));
}

/* --- socket head cap screw ------------------------------------------------
 * Side view, head on the left, shank running right. Schematic proportions: a real 1/4"-20 x 3"
 * screw would render as a hairline shank next to a dot of a head, which reads as a rendering bug
 * rather than a screw (PLAN D3).
 *   head    x 30..66,  y 18..66
 *   socket  x 30..46,  y 32..52   (the hex recess, seen side-on as a rectangular pocket)
 *   shank   x 66..160, y 32..52
 */
function socketCapBody(): string {
  return '<path class="mtol-sk-body" d="M30,18 H66 V32 H160 V52 H66 V66 H30 Z"/>' +
    // The socket recess is what makes this readable as a socket head cap rather than a plain head.
    '<rect class="mtol-sk-slot-fill" x="30" y="32" width="16" height="20"/>';
}

/** Vertical dimension to the LEFT of the head. */
function headDiaMark(letter: string): string {
  return mark("head-dia", "Head diameter, callout " + letter,
    line(30, 18, 14, 18, "mtol-sk-ext") + line(30, 66, 14, 66, "mtol-sk-ext") +
    line(18, 18, 18, 66) +
    arrow("18,18 15,25.5 21,25.5") + arrow("18,66 15,58.5 21,58.5") +
    badge(9, 42, letter));
}

/** Horizontal dimension BELOW the head. Below rather than above because the badge is offset
 *  perpendicular from the line's midpoint, and above would push it off the top of the viewBox. */
function headHeightMark(letter: string): string {
  return mark("head-height", "Head height, callout " + letter,
    line(30, 66, 30, 78, "mtol-sk-ext") + line(66, 66, 66, 78, "mtol-sk-ext") +
    line(30, 74, 66, 74) +
    arrow("30,74 37.5,71 37.5,77") + arrow("66,74 58.5,71 58.5,77") +
    badge(48, 90, letter));
}

/** Leader out of the socket recess. A dimension line inside the head would be unreadable at
 *  360 px panel width, and the socket's across-flats is the recess's vertical extent. */
function socketSizeMark(letter: string): string {
  return mark("socket-size", "Hex socket size, callout " + letter,
    line(38, 42, 104, 12, "mtol-sk-ext") +
    line(38, 32, 46, 32) + line(38, 52, 46, 52) +
    badge(112, 10, letter));
}

/** Vertical dimension to the RIGHT of the shank. */
function bodyDiaMark(letter: string): string {
  return mark("body-dia", "Body diameter, callout " + letter,
    line(160, 32, 178, 32, "mtol-sk-ext") + line(160, 52, 178, 52, "mtol-sk-ext") +
    line(174, 32, 174, 52) +
    arrow("174,32 171,39.5 177,39.5") + arrow("174,52 171,44.5 177,44.5") +
    badge(191, 42, letter));
}

/** Horizontal dimension below the SHANK, deliberately starting at the underside of the head.
 *
 * ⚠ That start point is the drawing carrying real information, not a styling choice. ASME B18.3
 * measures a socket head cap screw's length from the BEARING SURFACE of the head, so the head
 * height is NOT included — unlike a flat/countersunk head, where length is overall. Drawing the
 * arrow from x=66 (the under-head face) rather than x=30 (the top of the head) is what stops the
 * sketch from quietly asserting the wrong convention. The panel says so in words too; a length
 * tolerance is meaningless without stating which convention it is on (MEMORY §0a).
 *
 * It shares its left extension line with headHeightMark's right one at x=66, which is correct
 * draughting: they meet at the same face. */
function screwLengthMark(letter: string): string {
  return mark("length", "Length under head, callout " + letter,
    line(66, 66, 66, 78, "mtol-sk-ext") + line(160, 52, 160, 78, "mtol-sk-ext") +
    line(66, 74, 160, 74) +
    arrow("66,74 73.5,71 73.5,77") + arrow("160,74 152.5,71 152.5,77") +
    badge(113, 90, letter));
}

/* --- hex head bolt (S5) ---------------------------------------------------
 * TWO VIEWS, and the second one is not decoration. A hex head seen side-on shows its width across
 * FLATS as the head's vertical extent; the width across CORNERS is not visible in that view at
 * all. Drawing one view and dimensioning both off it would assert something false about the part —
 * the same class of error as drawing a length arrow from the wrong face on the socket-head sketch.
 * So the flats are dimensioned on the side view, where they are real, and an END VIEW hexagon
 * carries the corners.
 *
 *   side view:  head  x 30..62, y 18..66   (a flat facing the viewer ⇒ height IS across-flats)
 *               shank x 62..160, y 32..52
 *   end view:   hexagon centred (150,17), circumradius 12, flat-left/right — so its VERTICAL
 *               extent is the across-corners distance and its horizontal extent is the flats.
 *
 * ⚠ Badge positions are deliberately reused from the archetypes already proven on real pages
 * (cx=9 / cx=48,cy=90 / cx=191 / cx=113,cy=90). Badge clipping has been a live bug twice
 * (v0.7.3 and v0.7.7), both times found by eye rather than by reasoning — so this archetype
 * borrows coordinates known to survive a 3-character symbol rather than inventing new ones.
 * The one new position (185,17) is checked by the sweep in sketch.test.ts like every other. */
function hexBoltBody(): string {
  return '<path class="mtol-sk-body" d="M30,18 H62 V32 H160 V52 H62 V66 H30 Z"/>' +
    // End-view hexagon: what makes this read as a HEX head rather than a plain square one.
    '<polygon class="mtol-sk-body" points="160.4,23 150,29 139.6,23 139.6,11 150,5 160.4,11"/>';
}

/** Vertical dimension to the LEFT of the head — in this view the head's height IS the flats. */
function acrossFlatsMark(letter: string): string {
  return mark("across-flats", "Width across flats, callout " + letter,
    line(30, 18, 14, 18, "mtol-sk-ext") + line(30, 66, 14, 66, "mtol-sk-ext") +
    line(18, 18, 18, 66) +
    arrow("18,18 15,25.5 21,25.5") + arrow("18,66 15,58.5 21,58.5") +
    badge(9, 42, letter));
}

/** Vertical dimension on the END VIEW, corner to corner. */
function acrossCornersMark(letter: string): string {
  return mark("across-corners", "Width across corners, callout " + letter,
    line(160.4, 5, 174, 5, "mtol-sk-ext") + line(160.4, 29, 174, 29, "mtol-sk-ext") +
    line(170, 5, 170, 29) +
    arrow("170,5 167,11 173,11") + arrow("170,29 167,23 173,23") +
    badge(185, 17, letter));
}

/** Horizontal dimension below the head. Same placement as the socket-head equivalent. */
function hexHeadHeightMark(letter: string): string {
  return mark("head-height", "Head height, callout " + letter,
    line(30, 66, 30, 78, "mtol-sk-ext") + line(62, 66, 62, 78, "mtol-sk-ext") +
    line(30, 74, 62, 74) +
    arrow("30,74 37.5,71 37.5,77") + arrow("62,74 54.5,71 54.5,77") +
    badge(46, 90, letter));
}

/** ⚠ Drawn from the UNDER-HEAD face, like the socket-head length and for the same reason: both
 *  ISO 4014 and ASME B18.2.1 measure a hex bolt's length from the bearing surface, not overall.
 *  The drawing must not quietly assert the other convention. */
function hexLengthMark(letter: string): string {
  return mark("length", "Length under head, callout " + letter,
    line(62, 66, 62, 78, "mtol-sk-ext") + line(160, 52, 160, 78, "mtol-sk-ext") +
    line(62, 74, 160, 74) +
    arrow("62,74 69.5,71 69.5,77") + arrow("160,74 152.5,71 152.5,77") +
    badge(111, 90, letter));
}

/* --- hex nut (DIN 934 / ASME B18.2.2) ---------------------------------------------------------
 * Drawn the way McMaster's own CAD drawing of 90591A100 is: an END VIEW hexagon (corners up/down)
 * dimensioned flat-to-flat, and a SIDE VIEW in projection with it showing three faces.
 * ⚠ Side-on, the nut's vertical extent is ACROSS CORNERS, not across flats — the flats are only a
 * true width on the end view, so `s`/`F` is dimensioned there (v0.9.58; v0.9.57 put it on the side
 * view, Niv's screenshot vs McMaster's drawing showed it).
 *   side view: x 30..62, y 14.3..69.7, face edges y 28.2 / 55.8 (aligned with the hexagon's corners)
 *   end view:  hexagon centred (130,42), circumradius 27.7, flats x 106 / 154; bore r 11 */
function hexNutBody(): string {
  return '<path class="mtol-sk-body" d="M30,14.3 H62 V69.7 H30 Z"/>' +
    '<line class="mtol-sk-ext" x1="30" y1="28.2" x2="62" y2="28.2"/>' +
    '<line class="mtol-sk-ext" x1="30" y1="55.8" x2="62" y2="55.8"/>' +
    '<polygon class="mtol-sk-body" points="130,14.3 154,28.2 154,55.8 130,69.7 106,55.8 106,28.2"/>' +
    '<circle class="mtol-sk-body" cx="130" cy="42" r="11"/>';
}

/** Width across flats — horizontal, under the END VIEW, flat to flat. */
function nutFlatsMark(letter: string): string {
  return mark("across-flats", "Width across flats, callout " + letter,
    line(106, 55.8, 106, 82, "mtol-sk-ext") + line(154, 55.8, 154, 82, "mtol-sk-ext") +
    line(106, 78, 154, 78) +
    arrow("106,78 113.5,75 113.5,81") + arrow("154,78 146.5,75 146.5,81") +
    badge(130, 91, letter));
}

/** Horizontal dimension below the side view — the bolt head-height placement, under the nut's key. */
function nutHeightMark(letter: string): string {
  return mark("nut-height", "Nut height, callout " + letter,
    line(30, 69.7, 30, 82, "mtol-sk-ext") + line(62, 69.7, 62, 82, "mtol-sk-ext") +
    line(30, 78, 62, 78) +
    arrow("30,78 37.5,75 37.5,81") + arrow("62,78 54.5,75 54.5,81") +
    badge(46, 91, letter));
}

/* --- round-head grooved drive stud (ASME B18.8.2, screenshot audit v0.9.24 §C) ------------------
 * Drawn to MATCH McMaster's own CAD drawing of 98108A210 (checked against it 2026-09-01): the SHANK
 * runs left, and the domed head sits on the RIGHT as a smooth cap wider than the shank. McMaster
 * dimensions it exactly this way: shank Ø on the left, head Ø on the right, head height below the
 * dome, one groove slot down the shank.
 * ⭐ PROPORTIONS REDRAWN 2026-09-05 (Niv: "looks not proportional", confirmed against a to-scale
 * render of Stud No. 2 — 0.086″ shank, 0.154″ head Ø, 0.0645″ head ht). The first dome was as TALL
 * as it was wide (48×48) and read as a bullet nose; the real head is a SHALLOW cap, ht ≈ 0.42 × Ø,
 * and the shank is ≈ 0.56 × head Ø, not 0.42. Table 8.2.1-2 keeps these ratios near-constant
 * across stud sizes, so one fixed schematic serves all of them.
 *   shank  x30..120, y28.5..55.5 (Ø27)     dome  bearing face x120 (y18..66, Ø48) → apex (140,42)
 * Badge positions reuse the proven safe spots (cx9 left, cx199 right, cy90 below) that the
 * viewBox sweep in sketch.test.ts already guards. */
function groovedHeadBody(): string {
  return '<path class="mtol-sk-body" d="M30,28.5 H120 V18 A20,24 0 0 1 120,66 V55.5 H30 Z"/>' +
    // The groove, seen edge-on as a slot down the shank (McMaster draws a single central slot).
    '<line class="mtol-sk-slot" x1="44" y1="42" x2="112" y2="42"/>' +
    '<line class="mtol-sk-slot" x1="44" y1="38" x2="112" y2="38"/>' +
    '<line class="mtol-sk-slot" x1="44" y1="46" x2="112" y2="46"/>';
}

/** Shank diameter — vertical dimension to the LEFT of the shank, where McMaster puts its 0.144″. */
function studShankDiaMark(letter: string): string {
  return mark("body-dia", "Shank diameter, callout " + letter,
    line(30, 28.5, 14, 28.5, "mtol-sk-ext") + line(30, 55.5, 14, 55.5, "mtol-sk-ext") +
    line(18, 28.5, 18, 55.5) +
    arrow("18,28.5 15,36 21,36") + arrow("18,55.5 15,48 21,48") +
    badge(9, 42, letter));
}

/** Head diameter — vertical dimension to the RIGHT of the dome, its full radial extent. */
function studHeadDiaMark(letter: string): string {
  return mark("head-dia", "Head diameter, callout " + letter,
    line(142, 18, 186, 18, "mtol-sk-ext") + line(142, 66, 186, 66, "mtol-sk-ext") +
    line(182, 18, 182, 66) +
    arrow("182,18 179,25.5 185,25.5") + arrow("182,66 179,58.5 185,58.5") +
    badge(199, 42, letter));
}

/** Head height — horizontal dimension below the dome, bearing face (x120) to apex (x140).
 *  ⚠ The span is only 20 units, so the arrowheads are shortened to 6 — the standard 7.5 pair
 *  would leave their tips 5 units apart and read as one blob. */
function studHeadHeightMark(letter: string): string {
  return mark("head-height", "Head height, callout " + letter,
    line(120, 66, 120, 78, "mtol-sk-ext") + line(140, 42, 140, 78, "mtol-sk-ext") +
    line(120, 74, 140, 74) +
    arrow("120,74 126,71.5 126,76.5") + arrow("140,74 134,71.5 134,76.5") +
    badge(130, 90, letter));
}

/** Length — shank end (x30) to the head's BEARING SURFACE (x120), never to the dome apex (x140).
 *
 * ⚠ THE SPAN IS THE STANDARD'S OWN CONVENTION, not a drawing convenience. ASME B18.8.2 §8.5.1(b):
 * the length of round-head grooved drive studs "shall be measured from the extreme end of the shank
 * to the bearing surface of the head." Dimensioning to the apex would picture a span ~20 units
 * longer than the number in the table beside it — the same class of trap as ISO 2338-vs-DIN 7 on
 * whether the crowns count, and the reason that one is called out in the panel copy too.
 *
 * 📌 Geometry reuses the proven `dowel-pin` values — dim line y=80, badge cy=93 — because the
 * viewBox bottom (max-y 104) was set by exactly that badge. Head height already occupies y=74 over
 * x120–140, so the two lines sit on different rows and their badges are 55 units apart in x. */
function studLengthMark(letter: string): string {
  return mark("length", "Length, callout " + letter,
    line(30, 55.5, 30, 84, "mtol-sk-ext") + line(120, 66, 120, 84, "mtol-sk-ext") +
    line(30, 80, 120, 80) +
    arrow("30,80 37.5,77 37.5,83") + arrow("120,80 112.5,77 112.5,83") +
    badge(75, 93, letter));
}

/* --- flat (countersunk), button and pan heads (v0.9.60, redrawn after Niv's live look) --------
 * 🔴 The first drawings were "not true graphically" (Niv, 2026-10-19, on 92224A120 and others):
 * boxy heads at made-up proportions, a 60° cone on a 90° screw, a plain bar for the thread. These
 * are drawn the way McMaster's own CAD drawings are — SIDE VIEW plus an END VIEW showing the drive —
 * at TRUE proportions taken from one representative row of each standard (shank Ø = 22 units):
 *   button  ISO 7380 M6:      dk 1.75 d, k 0.55 d, flat top dL ≈ 0.57 dk, dome to the bearing face
 *   pan     B18.6.3 #6 rec.:  A 1.96 d, H 0.70 d, straight sides rounding into the top
 *   flat    DIN 7991 M6:      dk 2 d, a TRUE 90° cone (cone length = (dk − d)/2), small top land
 * The shank carries the drafting convention for an external thread — solid major Ø, thin minor-Ø
 * lines, thin crest lines — and a chamfered point. The drive shows twice: as HIDDEN (dashed) lines
 * in the head on the side view, and face-on in the end view (hex socket / Phillips cross / slot).
 * Schematic still holds for SIZE (PLAN D3): the shape is true, the scale is fixed.
 * Badge positions are the proven ones: head Ø at cx 9 on the left, head height at cy 91 below. */
interface HeadGeom {
  body: string;
  /** Where the head is widest (x) and its top/bottom there — the head-Ø mark attaches here. */
  diaX: number; diaTop: number; diaBot: number;
  /** Head-height span: the head's leftmost point, and the face where the head meets the shank. */
  leftX: number; leftLow: number; rightX: number; rightLow: number;
}

const SHANK_TOP = 31, SHANK_BOT = 53;

/** Shank from the head to x=150, chamfered point, thread per the drafting convention. */
function threadedShank(x0: number): string {
  let crest = "";
  for (let x = x0 + 6; x < 144; x += 5) crest += "M" + x + "," + SHANK_TOP + " L" + (x + 3) + "," + SHANK_BOT + " ";
  return '<path class="mtol-sk-body" d="M' + x0 + "," + SHANK_TOP + " H147 L150," + (SHANK_TOP + 3) +
    " V" + (SHANK_BOT - 3) + " L147," + SHANK_BOT + " H" + x0 + ' Z"/>' +
    '<path class="mtol-sk-thread" d="M' + (x0 + 3) + "," + (SHANK_TOP + 2.5) + " H147 M" + (x0 + 3) + "," +
    (SHANK_BOT - 2.5) + " H147 " + crest + '"/>';
}

/** The drive face-on, in the END VIEW: the head's circle with the recess inside. */
function endView(drive: string): string {
  const cx = 192, cy = 42, r = 17;
  let recess = "";
  if (/phillips/i.test(drive)) {
    recess = '<path class="mtol-sk-slot-fill" d="M' + (cx - 1.6) + "," + (cy - 7) +
      ' h3.2 v5.4 h5.4 v3.2 h-5.4 v5.4 h-3.2 v-5.4 h-5.4 v-3.2 h5.4 Z"/>';
  } else if (/slot/i.test(drive)) {
    recess = '<rect class="mtol-sk-slot-fill" x="' + (cx - r + 2) + '" y="' + (cy - 1.8) +
      '" width="' + (2 * r - 4) + '" height="3.6"/>';
  } else if (/hex/i.test(drive)) {
    const pts = [0, 1, 2, 3, 4, 5].map((i) => {
      const a = Math.PI / 6 + i * Math.PI / 3;
      return (cx + 6 * Math.cos(a)).toFixed(1) + "," + (cy + 6 * Math.sin(a)).toFixed(1);
    }).join(" ");
    recess = '<polygon class="mtol-sk-slot-fill" points="' + pts + '"/>';
  }
  return '<circle class="mtol-sk-body" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/>' + recess;
}

/** The drive as HIDDEN lines inside the head, entering from its top face at x=xTop. */
function hiddenRecess(drive: string, xTop: number): string {
  if (/phillips/i.test(drive)) {
    return '<path class="mtol-sk-hidden" d="M' + xTop + ",35.5 L" + (xTop + 7) + ",42 L" + xTop + ',48.5"/>';
  }
  if (/slot/i.test(drive)) return '<path class="mtol-sk-hidden" d="M' + xTop + ",40 H" + (xTop + 5) + " V44 H" + xTop + '"/>';
  if (/hex/i.test(drive)) return '<path class="mtol-sk-hidden" d="M' + xTop + ",36.5 H" + (xTop + 7) + " V47.5 H" + xTop + '"/>';
  return "";
}

/* Bearing face x=48, dk 38.5 (y 22.75..61.25), k 12 → apex at x=36. A CONTINUOUS low dome with only
 * a slight flat at the apex — what tells a button head from a pan head at a glance. */
const BUTTON_GEOM: HeadGeom = {
  body: '<path class="mtol-sk-body" d="M48,22.75 C41.5,23 37,29.5 36.3,36 Q36,42 36.3,48 C37,54.5 41.5,61 48,61.25 Z"/>',
  diaX: 48, diaTop: 22.75, diaBot: 61.25, leftX: 36.3, leftLow: 48, rightX: 48, rightLow: 61.25,
};
/* Bearing face x=48, A 43 (y 20.5..63.5), H 15 → top at x=33. STRAIGHT cylindrical sides and a
 * near-flat top joined by small radii — taller and squarer than the button dome. */
const PAN_GEOM: HeadGeom = {
  body: '<path class="mtol-sk-body" d="M48,20.5 H38.5 C35,20.5 33,23.5 33,27.5 V56.5 C33,60.5 35,63.5 38.5,63.5 H48 Z"/>',
  diaX: 48, diaTop: 20.5, diaBot: 63.5, leftX: 33, leftLow: 56.5, rightX: 48, rightLow: 63.5,
};
/* Top face x=34 (dk 44, y 20..64), a 1.5 land, then a true 90° cone to the shank (Δr 11 → 11 long).
 * ⚠ Head Ø is the TOP FACE's diameter — where a countersunk head is widest; for ISO 10642 and ASME
 * B18.3 the max there is a theoretical sharp, which the panel says in words. With a head angle on
 * the sketch (session 39) the Ø is dimensioned on the END VIEW instead — see `headAngleMark`. */
const FLAT_GEOM: HeadGeom = {
  body: '<path class="mtol-sk-body" d="M34,20 H35.5 L46.5,31 V53 L35.5,64 H34 Z"/>',
  diaX: 34, diaTop: 20, diaBot: 64, leftX: 34, leftLow: 64, rightX: 46.5, rightLow: SHANK_BOT,
};

function headDiaMarkAt(g: HeadGeom, letter: string): string {
  return mark("head-dia", "Head diameter, callout " + letter,
    line(g.diaX, g.diaTop, 14, g.diaTop, "mtol-sk-ext") + line(g.diaX, g.diaBot, 14, g.diaBot, "mtol-sk-ext") +
    line(18, g.diaTop, 18, g.diaBot) +
    arrow("18," + g.diaTop + " 15," + (g.diaTop + 7.5) + " 21," + (g.diaTop + 7.5)) +
    arrow("18," + g.diaBot + " 15," + (g.diaBot - 7.5) + " 21," + (g.diaBot - 7.5)) +
    badge(9, 42, letter));
}

/** Head height under the head. The span is short (12–15 units), so the arrowheads are 5 long. */
function headHeightMarkAt(g: HeadGeom, letter: string): string {
  const a = g.leftX, b = g.rightX;
  return mark("head-height", "Head height, callout " + letter,
    line(a, g.leftLow + 2, a, 80, "mtol-sk-ext") + line(b, g.rightLow + 2, b, 80, "mtol-sk-ext") +
    line(a, 76, b, 76) +
    arrow(a + ",76 " + (a + 5) + ",73.8 " + (a + 5) + ",78.2") +
    arrow(b + ",76 " + (b - 5) + ",73.8 " + (b - 5) + ",78.2") +
    badge(Math.round((a + b) / 2), 91, letter));
}

/** Length, drawn ABOVE the screw (head height already owns the row below it).
 * ⚠ THE START FACE IS THE STANDARD'S CONVENTION, as on every other length mark here: `diaX` is the
 * flat head's TOP face (countersunk heads are measured overall — they sit flush, so the head is part
 * of the length) and the button/pan head's BEARING face (measured under the head). McMaster prints
 * the same split on every page: "Length is measured from the top of the head" vs "…under the head". */
function headLengthMarkAt(g: HeadGeom, letter: string, overall: boolean): string {
  const a = g.diaX, b = 150;
  return mark("length", (overall ? "Length overall" : "Length under head") + ", callout " + letter,
    line(a, g.diaTop - 2, a, 6, "mtol-sk-ext") + line(b, SHANK_TOP + 1, b, 6, "mtol-sk-ext") +
    line(a, 10, b, 10) +
    arrow(a + ",10 " + (a + 7.5) + ",7 " + (a + 7.5) + ",13") +
    arrow(b + ",10 " + (b - 7.5) + ",7 " + (b - 7.5) + ",13") +
    badge(Math.round((a + b) / 2), 10, letter));
}

/** Countersink angle — drawn the way McMaster's own flat-head drawings do it: the two cone flanks
 * EXTENDED past the head's top face, and an arc between them OUTSIDE the part, centred where the
 * flanks meet (inside the shank, x 57.5). A first try put the arc across the head itself; it read as
 * part of the outline, not a dimension (rendered and rejected, session 39). This takes the left-hand
 * slot, so the flat head's Ø moves to the END VIEW — again as McMaster draws it. */
function headAngleMark(letter: string): string {
  const cx = 57.5, cy = 42, r = 38, k = Math.SQRT1_2;
  const tx = cx - r * k, ty = cy - r * k, by = cy + r * k;          // (30.6, 15.1) and (30.6, 68.9)
  const f = (n: number) => n.toFixed(1);
  // arrowheads along the arc's tangent at each end, pointing onto the extended flank
  const up = f(tx) + "," + f(ty) + " " + f(tx - 5.3 + 2.1) + "," + f(ty + 5.3 + 2.1) + " " + f(tx - 5.3 - 2.1) + "," + f(ty + 5.3 - 2.1);
  const dn = f(tx) + "," + f(by) + " " + f(tx - 5.3 + 2.1) + "," + f(by - 5.3 - 2.1) + " " + f(tx - 5.3 - 2.1) + "," + f(by - 5.3 + 2.1);
  return mark("head-angle", "Head angle, callout " + letter,
    line(35.5, 20, f2(tx - 2.5), f2(ty - 2.5), "mtol-sk-ext") + line(35.5, 64, f2(tx - 2.5), f2(by + 2.5), "mtol-sk-ext") +
    '<path class="mtol-sk-dim" fill="none" d="M' + f(tx) + "," + f(ty) + " A" + r + "," + r + " 0 0 0 " + f(tx) + "," + f(by) + '"/>' +
    arrow(up) + arrow(dn) +
    badge(9, 42, letter));
}
function f2(n: number): number { return Math.round(n * 10) / 10; }

/** Flat head Ø on the END VIEW (circle cx 192, r 17): a horizontal dimension above the circle. */
function headDiaEndMark(letter: string): string {
  const l = 175, r = 209, y = 20;
  return mark("head-dia", "Head diameter, callout " + letter,
    line(l, 40, l, y - 4, "mtol-sk-ext") + line(r, 40, r, y - 4, "mtol-sk-ext") +
    line(l, y, r, y) +
    arrow(l + "," + y + " " + (l + 7.5) + "," + (y - 3) + " " + (l + 7.5) + "," + (y + 3)) +
    arrow(r + "," + y + " " + (r - 7.5) + "," + (y - 3) + " " + (r - 7.5) + "," + (y + 3)) +
    badge(192, 9, letter));
}

/** Hex socket across flats on the END VIEW (session 40): the hex there has its flats vertical at
 *  x 186.8 / 197.2, so extension lines drop from them below the head circle (bottom y 59) and the
 *  arrows point in from outside — the 10 px span is too narrow for arrows inside it. */
function headSocketEndMark(letter: string): string {
  const l = 186.8, r = 197.2, y = 66;
  return mark("socket-size", "Hex socket size, callout " + letter,
    line(l, 44, l, y + 4, "mtol-sk-ext") + line(r, 44, r, y + 4, "mtol-sk-ext") +
    line(l - 9, y, r + 9, y) +
    arrow(l + "," + y + " " + (l - 7.5) + "," + (y - 3) + " " + (l - 7.5) + "," + (y + 3)) +
    arrow(r + "," + y + " " + (r + 7.5) + "," + (y - 3) + " " + (r + 7.5) + "," + (y + 3)) +
    badge(192, 82, letter));
}

function headSketch(
  g: HeadGeom, L: Record<string, string>, keys: string[], drive: string, overall = false,
): string {
  return threadedShank(g.rightX) + g.body + hiddenRecess(drive, g.leftX) + endView(drive) +
    (keys.includes("socket-size") ? headSocketEndMark(L["socket-size"]!) : "") +
    (keys.includes("head-dia")
      ? (overall && keys.includes("head-angle") ? headDiaEndMark(L["head-dia"]!) : headDiaMarkAt(g, L["head-dia"]!))
      : "") +
    (keys.includes("head-height") ? headHeightMarkAt(g, L["head-height"]!) : "") +
    (keys.includes("head-angle") && overall ? headAngleMark(L["head-angle"]!) : "") +
    (keys.includes("length") ? headLengthMarkAt(g, L["length"]!, overall) : "");
}

/* --- retaining rings (DIN 471 / DIN 472) ----------------------------------------------------
 * Two views side by side. LEFT: the ring face-on, drawn the way DIN 471 / DIN 472 draw it: open at
 * the bottom, widest at the back and tapering towards the opening, with the two lugs and their plier
 * holes at the opening — lugs pointing IN on a bore ring (its outside must stay round to seat in the
 * groove), OUT on a shaft ring (its inside must). The free Ø runs across it — the INSIDE Ø on a shaft
 * ring, the OUTSIDE Ø on a bore ring, which is what DIN 471 and DIN 472 each call d3. RIGHT: a
 * section through the shaft (or bore wall) at the groove, centre line through the axis, ring seated
 * in it: groove Ø d2, then groove width m and ring thickness s on the SAME groove so the two read
 * against each other. The groove is drawn wider than the ring (14 vs 8) — not to scale, but at the
 * real m/s ratio (~1.1) the two widths are indistinguishable at panel size.
 *   face, bore ring   outer R 33 at (48,52); inner r 28 at (48,55) (back 8 → sides 5); gap 78°–102°
 *   face, shaft ring  inner r 24 at (48,50); outer R 31 at (48,48) (back 9 → sides 7); gap 78°–102°
 *   section           x 108..196; shaft y 30..74 (or bore walls y 14..30 and 74..90);
 *                     groove x 144..158, depth 5; ring x 147..155, 12 deep */
/** A lug hole as a sub-path, punched through the ring by `fill-rule="evenodd"` — so the card's own
 *  background shows through it, whatever colour that is (a white-filled circle read as a white dot). */
function lugHole(cx: number, cy: number): string {
  return " M" + (cx - 2.6) + "," + cy + " a2.6,2.6 0 1,0 5.2,0 a2.6,2.6 0 1,0 -5.2,0 Z";
}
function ringFace(internal: boolean): string {
  return '<path class="mtol-sk-body" fill-rule="evenodd" d="' + (internal
    ? "M54.86,84.28 A33,33 0 1,0 41.14,84.28 L41.5,74 Q41.5,70.5 38,70" +
      " L22.62,66.83 A28,28 0 1,1 73.38,66.83 L58,70 Q54.5,70.5 54.5,74 Z" +
      lugHole(34, 76) + lugHole(62, 76)
    : "M52.99,73.47 A24,24 0 1,0 43.01,73.47 L42.5,87 Q42.5,91 38.5,91" +
      " L31,90 Q26.5,89 27,84 L28.07,71.75 A31,31 0 1,1 67.93,71.75 L69,84 Q69.5,89 65,90" +
      " L57.5,91 Q53.5,91 53.5,87 Z" +
      lugHole(35.5, 83.5) + lugHole(60.5, 83.5)) + '"/>';
}
function ringFreeDiaMark(letter: string, internal: boolean): string {
  /* A shaft ring's d3 is its bore, so the line spans the hole; a bore ring's d3 is its outside, so
   * it is dimensioned above the ring between extension lines off the outer edge. */
  return mark("free-dia", "Free diameter, callout " + letter, internal
    ? line(15, 52, 15, 5, "mtol-sk-ext") + line(81, 52, 81, 5, "mtol-sk-ext") + line(15, 9, 81, 9) +
      arrow("15,9 22.5,6 22.5,12") + arrow("81,9 73.5,6 73.5,12") + badge(48, 9, letter)
    : line(24, 50, 72, 50) + arrow("24,50 31.5,47 31.5,53") + arrow("72,50 64.5,47 64.5,53") +
      badge(48, 50, letter));
}
function ringSection(internal: boolean): string {
  const axis = '<line class="mtol-sk-axis" x1="102" y1="52" x2="202" y2="52"/>';
  return internal
    ? '<path class="mtol-sk-body" d="M108,14 H196 V30 H158 V25 H144 V30 H108 Z"/>' +
      '<path class="mtol-sk-body" d="M108,90 H196 V74 H158 V79 H144 V74 H108 Z"/>' + axis +
      '<rect class="mtol-sk-slot-fill" x="147" y="25" width="8" height="12"/>' +
      '<rect class="mtol-sk-slot-fill" x="147" y="67" width="8" height="12"/>'
    : '<path class="mtol-sk-body" d="M108,30 H144 V35 H158 V30 H196 V74 H158 V69 H144 V74 H108 Z"/>' + axis +
      '<rect class="mtol-sk-slot-fill" x="147" y="23" width="8" height="12"/>' +
      '<rect class="mtol-sk-slot-fill" x="147" y="69" width="8" height="12"/>';
}
/** A narrow width: arrows outside the two faces, pointing in. */
function narrowWidth(x1: number, x2: number, y: number): string {
  return line(x1 - 8, y, x2 + 8, y) +
    arrow(x1 + "," + y + " " + (x1 - 7.5) + "," + (y - 3) + " " + (x1 - 7.5) + "," + (y + 3)) +
    arrow(x2 + "," + y + " " + (x2 + 7.5) + "," + (y - 3) + " " + (x2 + 7.5) + "," + (y + 3));
}
/* Bore ring: m above the top wall, s just inside the bore under the same ring. Shaft ring: the top
 * ring stands proud of the shaft, so s goes above it and m below the bottom groove. */
function ringThicknessMark(letter: string, internal: boolean): string {
  const [y0, y1, y] = internal ? [37, 46, 42] : [23, 5, 9];
  return mark("thickness", "Ring thickness, callout " + letter,
    line(147, y0, 147, y1, "mtol-sk-ext") + line(155, y0, 155, y1, "mtol-sk-ext") +
    narrowWidth(147, 155, y) + badge(126, y, letter));
}
function grooveWidthMark(letter: string, internal: boolean): string {
  const [y0, y1, y] = internal ? [25, 5, 9] : [74, 98, 94];
  return mark("groove-width", "Groove width, callout " + letter,
    line(144, y0, 144, y1, "mtol-sk-ext") + line(158, y0, 158, y1, "mtol-sk-ext") +
    narrowWidth(144, 158, y) + badge(126, y, letter));
}
function grooveDiaMark(letter: string, internal: boolean): string {
  const [top, bot] = internal ? [25, 79] : [35, 69];
  return mark("groove-dia", "Groove diameter, callout " + letter,
    line(158, top, 176, top, "mtol-sk-ext") + line(158, bot, 176, bot, "mtol-sk-ext") +
    line(172, top, 172, bot) +
    arrow("172," + top + " 169," + (top + 7.5) + " 175," + (top + 7.5)) +
    arrow("172," + bot + " 169," + (bot - 7.5) + " 175," + (bot - 7.5)) +
    badge(186, 52, letter));
}
function ringSketch(L: Record<string, string>, keys: string[], internal: boolean): string {
  return ringFace(internal) + ringSection(internal) +
    (keys.includes("free-dia") ? ringFreeDiaMark(L["free-dia"]!, internal) : "") +
    (keys.includes("thickness") ? ringThicknessMark(L["thickness"]!, internal) : "") +
    (keys.includes("groove-dia") ? grooveDiaMark(L["groove-dia"]!, internal) : "") +
    (keys.includes("groove-width") ? grooveWidthMark(L["groove-width"]!, internal) : "");
}

/* --- wrapped bush (ISO 3547) ------------------------------------------------
 * Half section on the dowel's footprint (x 26..168, y 22..62) so the proven Ø and length marks are
 * reused unchanged. The two cut walls are the darker fill; between them the far wall's inside, with
 * the butt joint every wrapped bush has. The flanged variant adds the flange in section at the left. */
function bushBody(flanged: boolean): string {
  return '<rect class="mtol-sk-body" x="26" y="30" width="142" height="24"/>' +
    '<line class="mtol-sk-thread" x1="97" y1="30" x2="97" y2="54"/>' +
    '<line class="mtol-sk-ext" x1="20" y1="42" x2="174" y2="42" stroke-dasharray="6 3"/>' +
    (flanged
      ? '<path class="mtol-sk-slot-fill" d="M26,10 H34 V22 H168 V30 H26 Z"/>' +
        '<path class="mtol-sk-slot-fill" d="M26,74 H34 V62 H168 V54 H26 Z"/>'
      : '<rect class="mtol-sk-slot-fill" x="26" y="22" width="142" height="8"/>' +
        '<rect class="mtol-sk-slot-fill" x="26" y="54" width="142" height="8"/>');
}

/** Wall s₃ on the top wall's left end, arrows from outside (the gap is too small for them inside). */
function wallMark(letter: string): string {
  return mark("wall", "Wall thickness, callout " + letter,
    line(26, 22, 14, 22, "mtol-sk-ext") + line(26, 30, 14, 30, "mtol-sk-ext") +
    line(18, 14, 18, 38) +
    arrow("18,22 15,14.5 21,14.5") + arrow("18,30 15,37.5 21,37.5") +
    badge(3, 46, letter));
}

/** The bore once pressed in, dimensioned inside the bush. */
function assembledIdMark(letter: string): string {
  return mark("assembled-id", "Inside diameter pressed in, callout " + letter,
    line(110, 30, 110, 54) +
    arrow("110,30 107,37.5 113,37.5") + arrow("110,54 107,46.5 113,46.5") +
    badge(141, 42, letter));
}

function bushSketch(L: Record<string, string>, keys: string[], flanged: boolean): string {
  return bushBody(flanged) +
    (keys.includes("outside-dia") ? diameterMark("outside-dia", L["outside-dia"]!) : "") +
    (keys.includes("wall") ? wallMark(L["wall"]!) : "") +
    (keys.includes("assembled-id") ? assembledIdMark(L["assembled-id"]!) : "") +
    (keys.includes("length") ? lengthMark(L["length"]!) : "");
}

/* --- split lock washer (ASME B18.21.1) ----------------------------------------
 *   face      centre (48,52); outside R 38, inside r 24; the split at −60° (upper right)
 *   section   edge-on, axis vertical at x 150; cut ends x 112..126 and 174..188, 12 deep; the right
 *             end sits 4 higher — the helix the split leaves — and the far wall joins them */
function washerFace(): string {
  return '<path class="mtol-sk-body" d="M69.8,20.87 A38,38 0 1,1 64.06,17.56 L57.38,29.91' +
    ' A24,24 0 1,0 62.44,32.83 Z"/>';
}
function washerSection(): string {
  return '<line class="mtol-sk-axis" x1="150" y1="30" x2="150" y2="70"/>' +
    '<line class="mtol-sk-thread" x1="126" y1="46" x2="174" y2="42"/>' +
    '<line class="mtol-sk-thread" x1="126" y1="58" x2="174" y2="54"/>' +
    '<rect class="mtol-sk-slot-fill" x="112" y="46" width="14" height="12"/>' +
    '<rect class="mtol-sk-slot-fill" x="174" y="42" width="14" height="12"/>';
}
function washerIdMark(letter: string): string {
  return mark("id", "Inside diameter, callout " + letter,
    line(24, 52, 72, 52) + arrow("24,52 31.5,49 31.5,55") + arrow("72,52 64.5,49 64.5,55") +
    badge(48, 52, letter));
}
function washerOdMark(letter: string): string {
  return mark("od", "Outside diameter, callout " + letter,
    line(10, 52, 10, 5, "mtol-sk-ext") + line(86, 52, 86, 5, "mtol-sk-ext") + line(10, 9, 86, 9) +
    arrow("10,9 17.5,6 17.5,12") + arrow("86,9 78.5,6 78.5,12") + badge(48, 9, letter));
}
/** Thickness on the left cut end: too thin for arrows inside, so they point in from outside. */
function washerThicknessMark(letter: string): string {
  return mark("thickness", "Section thickness, callout " + letter,
    line(112, 46, 98, 46, "mtol-sk-ext") + line(112, 58, 98, 58, "mtol-sk-ext") +
    line(102, 38, 102, 66) +
    arrow("102,46 99,38.5 105,38.5") + arrow("102,58 99,65.5 105,65.5") +
    badge(102, 78, letter));
}
function washerWidthMark(letter: string): string {
  return mark("width", "Section width, callout " + letter,
    line(174, 42, 174, 26, "mtol-sk-ext") + line(188, 42, 188, 26, "mtol-sk-ext") +
    narrowWidth(174, 188, 30) + badge(181, 16, letter));
}
/* Flat washer: the same face (no split) and the same left cut end, so the A / B / T marks are shared. */
function flatWasherBody(): string {
  return '<path class="mtol-sk-body" fill-rule="evenodd" d="M10,52 a38,38 0 1,0 76,0 a38,38 0 1,0 -76,0 Z' +
    ' M24,52 a24,24 0 1,0 48,0 a24,24 0 1,0 -48,0 Z"/>' +
    '<line class="mtol-sk-axis" x1="150" y1="30" x2="150" y2="70"/>' +
    '<line class="mtol-sk-thread" x1="126" y1="46" x2="174" y2="46"/>' +
    '<line class="mtol-sk-thread" x1="126" y1="58" x2="174" y2="58"/>' +
    '<rect class="mtol-sk-slot-fill" x="112" y="46" width="14" height="12"/>' +
    '<rect class="mtol-sk-slot-fill" x="174" y="46" width="14" height="12"/>';
}
function flatWasherSketch(L: Record<string, string>, keys: string[]): string {
  return flatWasherBody() +
    (keys.includes("id") ? washerIdMark(L["id"]!) : "") +
    (keys.includes("od") ? washerOdMark(L["od"]!) : "") +
    (keys.includes("thickness") ? washerThicknessMark(L["thickness"]!) : "");
}
function washerSketch(L: Record<string, string>, keys: string[]): string {
  return washerFace() + washerSection() +
    (keys.includes("id") ? washerIdMark(L["id"]!) : "") +
    (keys.includes("od") ? washerOdMark(L["od"]!) : "") +
    (keys.includes("thickness") ? washerThicknessMark(L["thickness"]!) : "") +
    (keys.includes("width") ? washerWidthMark(L["width"]!) : "");
}

/* --- hex socket set screw (ASME B18.3) ----------------------------------------
 *   side view  headless threaded body; hex socket hidden at the left face; on a cup tip, the concave
 *              cup hidden at the right face
 *   end view   the socket face-on, the same Ø as the side view
 * 🔴 Niv, 0.9.63 check on 91375A532 (1/4"-20 × 3/16"): "sketch is out of proportion", then "the sized
 * of the diameters in the sketches is also out of proportion". A set screw has no head to carry the
 * shape, so its size IS what it looks like. So this sketch alone is drawn from the page:
 *   - Ø follows the thread size, the same at every length. The table runs 0.06–2 in., 33×, too wide
 *     for true scale at this width, so the scale is compressed (d^0.4): bigger always draws bigger,
 *     but a 1/4" is not drawn exactly 3.4× a #1. Over 1 in. is capped.
 *   - length = the page's true length ÷ Ø × the drawn Ø, exact within one screw.
 *   - a screw too long for the panel gets a break in the body, the drafting sign for "shortened",
 *     rather than a false shape. */
export interface SetScrewProportions {
  /** Major Ø in inches, from the page. */
  majorIn?: number;
  /** Length ÷ major Ø, from the page. */
  lengthOverDia?: number;
  /** Cup point Ø ÷ major Ø. */
  cupOverDia?: number;
  /** Socket across flats ÷ major Ø. */
  socketOverDia?: number;
}
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
/** Under this drawn length, the length arrows go outside the extension lines. */
const SET_SHORT_LEN = 24;
const SET_MAX_LEN = 110;

/** Pixel layout, centred in the viewBox. Missing or unusable values draw a mid-size screw. */
export function setScrewLayout(p: SetScrewProportions = {}, withMajorMark = true) {
  const dia = p.majorIn && p.majorIn > 0 ? clamp(44 * Math.pow(p.majorIn, 0.4), 14, 44) : 26;
  const ratio = p.lengthOverDia && p.lengthOverDia > 0 ? p.lengthOverDia : 2;
  const broken = ratio * dia > SET_MAX_LEN;
  const len = clamp(ratio * dia, 8, SET_MAX_LEN);
  const r = dia / 2;
  const short = len < SET_SHORT_LEN;
  /* A short screw's outside length arrows need the marks on both sides further out. */
  const markGap = short ? 24 : 14;
  const majorGap = short ? 22 : 12;
  const left = withMajorMark ? majorGap + 23 : 0;
  const width = left + len + markGap + 18.5 + 2 * r;
  const x0 = Math.round(-10 + (226 - width) / 2 + left);
  const x1 = x0 + len;
  return {
    ratio, dia, len, r, short, broken, x0, x1, top: 42 - r, bot: 42 + r, dimY: 42 + r + 10,
    majorX: x0 - majorGap, markX: x1 + markGap, cx: x1 + markGap + 18.5 + r,
    cupR: clamp(p.cupOverDia ?? 0.5, 0.3, 0.7) * r,
    /* Half the socket's across-flats. */
    flatR: clamp(p.socketOverDia ?? 0.5, 0.3, 0.6) * r,
  };
}
type SetLayout = ReturnType<typeof setScrewLayout>;
const n1 = (v: number): number => Math.round(v * 10) / 10;

/** The outline: whole, or two pieces either side of a wavy break on a shortened screw. */
function setScrewOutline(g: SetLayout, ch: number): string {
  const top = n1(g.top), bot = n1(g.bot), x0 = g.x0, x1 = n1(g.x1);
  const lIn = x0 + ch, rIn = n1(x1 - ch), topC = n1(top + ch), botC = n1(bot - ch);
  const leftEnd = " H" + lIn + " L" + x0 + "," + botC + " V" + topC + " Z";
  const rightStart = " H" + rIn + " L" + x1 + "," + topC + " V" + botC + " L" + rIn + "," + bot;
  if (!g.broken) {
    return '<path class="mtol-sk-body" d="M' + lIn + "," + top + rightStart + leftEnd + '"/>';
  }
  const mid = n1((g.x0 + g.x1) / 2), mL = mid - 4, mR = mid + 4, y1 = n1(top + g.dia / 3), y2 = n1(top + 2 * g.dia / 3);
  return '<path class="mtol-sk-body" d="M' + lIn + "," + top + " H" + mL +
    " C" + (mL + 4) + "," + y1 + " " + (mL - 4) + "," + y2 + " " + mL + "," + bot + leftEnd + '"/>' +
    '<path class="mtol-sk-body" d="M' + mR + "," + top + rightStart + " H" + mR +
    " C" + (mR - 4) + "," + y2 + " " + (mR + 4) + "," + y1 + " " + mR + "," + top + ' Z"/>';
}
function setScrewBody(g: SetLayout, cupTip: boolean): string {
  const hexR = g.flatR / Math.cos(Math.PI / 6);
  const pts = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = Math.PI / 6 + i * Math.PI / 3;
    return (g.cx + hexR * Math.cos(a)).toFixed(1) + "," + (42 + hexR * Math.sin(a)).toFixed(1);
  }).join(" ");
  const ch = n1(Math.min(3, g.len / 4, g.r / 3));
  const inset = n1(Math.min(2.5, g.dia / 8));
  const step = clamp(g.dia / 6, 3, 5);
  const mid = (g.x0 + g.x1) / 2;
  const inGap = (x: number) => g.broken && x + 3 > mid - 6 && x < mid + 6;
  let crest = "";
  for (let x = g.x0 + step; x < g.x1 - ch - 3; x += step) {
    if (!inGap(x)) crest += "M" + n1(x) + "," + n1(g.top) + " L" + n1(x + 3) + "," + n1(g.bot) + " ";
  }
  const a = g.x0 + ch, z = n1(g.x1 - ch);
  const run = (y: number) => g.broken
    ? "M" + a + "," + y + " H" + n1(mid - 6) + " M" + n1(mid + 6) + "," + y + " H" + z + " "
    : "M" + a + "," + y + " H" + z + " ";
  const depth = n1(Math.min(g.len * 0.4, g.dia * 0.4));
  const cupDepth = n1(Math.min(g.len * 0.2, g.cupR * 0.6));
  return setScrewOutline(g, ch) +
    '<path class="mtol-sk-thread" d="' + run(n1(g.top + inset)) + run(n1(g.bot - inset)) + crest + '"/>' +
    '<path class="mtol-sk-hidden" d="M' + g.x0 + "," + n1(42 - g.flatR) + " H" + n1(g.x0 + depth) + " V" + n1(42 + g.flatR) + " H" + g.x0 + '"/>' +
    (cupTip ? '<path class="mtol-sk-hidden" d="M' + n1(g.x1) + "," + n1(42 - g.cupR) + " Q" + n1(g.x1 - 2 * cupDepth) + ",42 " + n1(g.x1) + "," + n1(42 + g.cupR) + '"/>' : "") +
    '<circle class="mtol-sk-body" cx="' + n1(g.cx) + '" cy="42" r="' + n1(g.r) + '"/>' +
    '<polygon class="mtol-sk-slot-fill" points="' + pts + '"/>';
}
/** Thread major Ø on the side view: dimensioned from the left, clear of the socket and the cup. */
function setMajorMark(g: SetLayout, letter: string): string {
  const x = g.majorX, a = n1(g.top), b = n1(g.bot);
  return mark("major-dia", "Thread major diameter, callout " + letter,
    line(g.x0, a, x - 4, a, "mtol-sk-ext") + line(g.x0, b, x - 4, b, "mtol-sk-ext") +
    line(x, n1(a - 10), x, n1(b + 10)) +
    arrow(x + "," + a + " " + (x - 3) + "," + n1(a - 7.5) + " " + (x + 3) + "," + n1(a - 7.5)) +
    arrow(x + "," + b + " " + (x - 3) + "," + n1(b + 7.5) + " " + (x + 3) + "," + n1(b + 7.5)) +
    badge(x - 14, 42, letter));
}
/** Socket across flats on the end view: too narrow for arrows inside, so they point in from outside. */
function setSocketMark(g: SetLayout, letter: string): string {
  const l = n1(g.cx - g.flatR), r = n1(g.cx + g.flatR), y = n1(g.dimY);
  return mark("socket-size", "Hex socket size, callout " + letter,
    line(l, 44, l, y + 4, "mtol-sk-ext") + line(r, 44, r, y + 4, "mtol-sk-ext") +
    line(n1(l - 9), y, n1(r + 9), y) +
    arrow(l + "," + y + " " + n1(l - 7.5) + "," + (y - 3) + " " + n1(l - 7.5) + "," + (y + 3)) +
    arrow(r + "," + y + " " + n1(r + 7.5) + "," + (y - 3) + " " + n1(r + 7.5) + "," + (y + 3)) +
    badge(n1(g.cx), y + 16, letter));
}
/** Cup point Ø at the tip: too narrow for arrows inside, so they point in from outside. */
function cupDiaMark(g: SetLayout, letter: string): string {
  const x = n1(g.markX), a = n1(42 - g.cupR), b = n1(42 + g.cupR);
  return mark("cup-dia", "Cup point diameter, callout " + letter,
    line(n1(g.x1), a, x + 4, a, "mtol-sk-ext") + line(n1(g.x1), b, x + 4, b, "mtol-sk-ext") +
    line(x, n1(a - 10), x, n1(b + 10)) +
    arrow(x + "," + a + " " + (x - 3) + "," + n1(a - 7.5) + " " + (x + 3) + "," + n1(a - 7.5)) +
    arrow(x + "," + b + " " + (x - 3) + "," + n1(b + 7.5) + " " + (x + 3) + "," + n1(b + 7.5)) +
    badge(x, n1(b + 22), letter));
}
function setLengthMark(g: SetLayout, letter: string): string {
  const y = n1(g.dimY), a = g.x0, b = n1(g.x1);
  /* Inside arrows need 15 of drawn length plus a gap; a shorter screw takes them from outside. */
  const o = g.short ? -7.5 : 7.5;
  return mark("length", "Length, callout " + letter,
    line(a, n1(g.bot + 1), a, y + 4, "mtol-sk-ext") + line(b, n1(g.bot + 1), b, y + 4, "mtol-sk-ext") +
    line(g.short ? a - 10 : a, y, g.short ? n1(b + 10) : b, y) +
    arrow(a + "," + y + " " + (a + o) + "," + (y - 3) + " " + (a + o) + "," + (y + 3)) +
    arrow(b + "," + y + " " + n1(b - o) + "," + (y - 3) + " " + n1(b - o) + "," + (y + 3)) +
    badge(n1((a + b) / 2), y + 16, letter));
}
function setScrewSketch(L: Record<string, string>, keys: string[], p?: SetScrewProportions): string {
  const g = setScrewLayout(p, keys.includes("major-dia"));
  return setScrewBody(g, keys.includes("cup-dia")) +
    (keys.includes("major-dia") ? setMajorMark(g, L["major-dia"]!) : "") +
    (keys.includes("socket-size") ? setSocketMark(g, L["socket-size"]!) : "") +
    (keys.includes("cup-dia") ? cupDiaMark(g, L["cup-dia"]!) : "") +
    (keys.includes("length") ? setLengthMark(g, L["length"]!) : "");
}

/** Per-page detail a drawing may use. `drive` picks the recess drawn on the head sketches. */
export interface SketchOpts { drive?: string; setScrew?: SetScrewProportions }

type Builder = (letters: Record<string, string>, keys: string[], opts: SketchOpts) => string;

const BUILD: Partial<Record<Archetype, Builder>> = {
  "dowel-pin": (L, keys) => dowelBody() +
    (keys.includes("diameter") ? diameterMark("diameter", L["diameter"]!) : "") +
    (keys.includes("length") ? lengthMark(L["length"]!) : ""),
  "spring-pin": (L, keys) => dowelBody() +
    // The slot is what distinguishes a spring pin from a dowel in a side view.
    '<line class="mtol-sk-slot" x1="31" y1="42" x2="163" y2="42"/>' +
    (keys.includes("free-od") ? diameterMark("free-od", L["free-od"]!) : "") +
    (keys.includes("length") ? lengthMark(L["length"]!) : ""),
  "socket-head-cap": (L, keys) => socketCapBody() +
    (keys.includes("head-dia") ? headDiaMark(L["head-dia"]!) : "") +
    (keys.includes("head-height") ? headHeightMark(L["head-height"]!) : "") +
    (keys.includes("socket-size") ? socketSizeMark(L["socket-size"]!) : "") +
    (keys.includes("body-dia") ? bodyDiaMark(L["body-dia"]!) : "") +
    (keys.includes("length") ? screwLengthMark(L["length"]!) : ""),
  "hex-bolt": (L, keys) => hexBoltBody() +
    (keys.includes("across-flats") ? acrossFlatsMark(L["across-flats"]!) : "") +
    (keys.includes("across-corners") ? acrossCornersMark(L["across-corners"]!) : "") +
    (keys.includes("head-height") ? hexHeadHeightMark(L["head-height"]!) : "") +
    // The shank dimension is identical in placement to the socket-head one, so it is reused.
    (keys.includes("body-dia") ? bodyDiaMark(L["body-dia"]!) : "") +
    (keys.includes("length") ? hexLengthMark(L["length"]!) : ""),
  // Identical marks to `dowel-pin` — see the CANONICAL comment: same dimensions, different picture.
  "pull-out-pin": (L, keys) => pullOutBody() +
    (keys.includes("diameter") ? diameterMark("diameter", L["diameter"]!) : "") +
    (keys.includes("length") ? lengthMark(L["length"]!) : ""),
  "hex-nut": (L, keys) => hexNutBody() +
    (keys.includes("across-flats") ? nutFlatsMark(L["across-flats"]!) : "") +
    (keys.includes("nut-height") ? nutHeightMark(L["nut-height"]!) : ""),
  "flat-head": (L, keys, o) => headSketch(FLAT_GEOM, L, keys, o.drive ?? "", true),
  "button-head": (L, keys, o) => headSketch(BUTTON_GEOM, L, keys, o.drive ?? ""),
  "pan-head": (L, keys, o) => headSketch(PAN_GEOM, L, keys, o.drive ?? ""),
  "grooved-head-pin": (L, keys) => groovedHeadBody() +
    (keys.includes("head-dia") ? studHeadDiaMark(L["head-dia"]!) : "") +
    (keys.includes("head-height") ? studHeadHeightMark(L["head-height"]!) : "") +
    (keys.includes("body-dia") ? studShankDiaMark(L["body-dia"]!) : "") +
    (keys.includes("length") ? studLengthMark(L["length"]!) : ""),
  "retaining-ring-ext": (L, keys) => ringSketch(L, keys, false),
  "retaining-ring-int": (L, keys) => ringSketch(L, keys, true),
  "bushing": (L, keys) => bushSketch(L, keys, false),
  "flanged-bushing": (L, keys) => bushSketch(L, keys, true),
  "split-washer": (L, keys) => washerSketch(L, keys),
  "flat-washer": (L, keys) => flatWasherSketch(L, keys),
  "set-screw": (L, keys, o) => setScrewSketch(L, keys, o.setScrew),
};

/** Inline SVG for the archetype, drawing only the callouts whose keys are present.
 *  Returns "" for an archetype with no sketch yet — the panel then just renders the table. */
export function renderSketch(
  archetype: Archetype, keys: string[], labels?: Record<string, string>, opts: SketchOpts = {},
): string {
  const build = BUILD[archetype];
  if (!build || !keys.length) return "";
  /* The caller passes the SAME map it lettered the table with. That is what keeps the drawing and
   * the table in step — the original reason this module owned the letters at all. */
  const letters = labels ?? calloutLetters(archetype, keys);
  const known = keys.filter((k) => (CANONICAL[archetype] ?? []).includes(k));
  if (!known.length) return "";
  /* ⚠ THE viewBox MARGINS ARE ALL LOAD-BEARING — every one was added to stop a real clipped badge,
   * and each was found by LOOKING at a rendered page, never by reasoning. Do not tighten them.
   *   LEFT  (min-x = -10): `socket-head-cap` head-Ø badge sits at cx=9 — fits a 17-wide circle,
   *     overflows to x=-3 once `dk` widens it to a pill. (v0.7.3, found on a DIN 912 page.)
   *   RIGHT (max-x = 216): `dowel-pin`/`spring-pin` diameter badge sits at cx=199 — fits "A"
   *     (right edge 207.5) but `d₁` reaches 211 and a 3-char symbol would reach 214.5.
   *     (v0.7.7, found by Niv on 91612A221 the moment the spring pin gained `d₁`.)
   *   BOTTOM (max-y = 104): `dowel-pin`/`spring-pin` length badge sits at cy=93, so its bottom
   *     edge is 101.5 for ANY label — this one was clipped for every length callout ever drawn,
   *     and went unnoticed because until v0.7.6 no spring pin had a length. (v0.7.7.)
   * 📌 The guard test in sketch.test.ts now sweeps EVERY archetype on BOTH axes; it originally
   * covered only socket-head-cap on x, which is why the two above survived. */
  /* ⚠ `/-/g`, not `"-"`. `String.replace` with a string pattern replaces only the FIRST match, so
   * a three-word archetype announced itself to a screen reader as "grooved head-pin" — and the new
   * `pull-out-pin` would have shipped as "pull out-pin". The accessible name is the only name a
   * non-sighted reader gets for the drawing; it should be words. */
  return '<svg class="mtol-sketch" viewBox="-10 0 226 104" role="group" aria-label="Schematic ' +
    archetype.replace(/-/g, " ") + ' — not to scale" focusable="false">' +
    build(letters, known, opts) + "</svg>";
}

/** Two-way hover/focus highlight between table rows and sketch callouts.
 *  Both sides already carry `data-dim-key`, so this needs no knowledge of either renderer.
 *  Safe to call after every re-render: the nodes are new each time, so no listener accumulates. */
export function wireSketch(root: ParentNode): void {
  const nodes = Array.from(root.querySelectorAll("[data-dim-key]"));
  if (!nodes.length) return;
  const setActive = (key: string, on: boolean): void => {
    for (const n of nodes) {
      if (n.getAttribute("data-dim-key") === key) n.classList.toggle("mtol-dim-active", on);
    }
  };
  for (const n of nodes) {
    const key = n.getAttribute("data-dim-key");
    if (!key) continue;
    n.addEventListener("mouseenter", () => setActive(key, true));
    n.addEventListener("mouseleave", () => setActive(key, false));
    n.addEventListener("focus", () => setActive(key, true));
    n.addEventListener("blur", () => setActive(key, false));
  }
}

/** Exposed for the invariant test. */
export const CANONICAL_KEYS = CANONICAL;
export const SKETCHED_ARCHETYPES = Object.keys(BUILD) as Archetype[];
