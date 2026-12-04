import { build } from "esbuild";
import { cpSync, rmSync, mkdirSync, readFileSync, existsSync } from "node:fs";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });

await build({
  entryPoints: { content: "src/content.ts", popup: "src/popup.ts", background: "src/background.ts" },
  outdir: "dist",
  bundle: true,
  format: "iife",
  target: "chrome110",
  legalComments: "none",
  minify: false,
});

// static assets -> dist
cpSync("static", "dist", { recursive: true });

/* 🐞 POSTCONDITION: EVERY FILE THE MANIFEST NAMES MUST EXIST IN `dist/`. Added 2026-08-11.
 *
 * Chrome refuses to load an unpacked extension whose manifest points at a missing file — Niv got
 * `Could not load icon 'icons/icon16.png'` and the extension would not reload at all. The cause was
 * a HALF-POPULATED `dist/`: line 4 above wipes the folder before esbuild runs, so any failure
 * between the wipe and the copy leaves a directory that looks built and is not. (Here esbuild threw
 * a platform error, then the JS bundles were restored by hand and `icons/` was missed.)
 *
 * ⚠ The danger is specifically that a partial `dist/` is INDISTINGUISHABLE from a good one by
 * eye — the files you look at are present; the one you forgot is the one Chrome checks first.
 * ⇒ The build now fails loudly instead of producing an unloadable folder. A build that exits 0 is
 * a promise that `dist/` will load. */
const manifest = readFileSync("dist/manifest.json", "utf8");
const referenced = [...new Set(manifest.match(/[\w./-]+\.(?:png|js|html|css)/g) ?? [])];
const missing = referenced.filter((f) => !existsSync(`dist/${f}`));
if (missing.length) {
  console.error("BUILD INCOMPLETE — dist/manifest.json references files that are not in dist/:");
  for (const f of missing) console.error("  missing: dist/" + f);
  console.error("Chrome will refuse to load this folder. Re-run `npm run build`.");
  process.exit(1);
}

console.log(
  `Built extension -> dist/ (load unpacked from there) — ${referenced.length} manifest assets verified`,
);
