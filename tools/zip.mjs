/*
 * zip.mjs — package `dist/` for the Chrome Web Store.
 *
 *     npm run build && npm run zip      →  tolerance-lens-<version>.zip
 *
 * ROADMAP R1 (release/CODE_CHANGES.md item 5). The old script called `zip`, which Windows does not
 * ship. ⚠ `Compress-Archive` was not the answer either: on Windows PowerShell 5.1 it writes entry
 * names with BACKSLASHES (`icons\icon16.png`), which is not a valid zip path and can be rejected on
 * upload. So this writes the archive itself — Node's zlib, no dependency, same bytes on every OS.
 *
 * ⭐ THE POINT IS THE CHECKS, NOT THE ZIP. It exits non-zero unless:
 *   · `manifest.json` is at the ROOT of the archive (not under `dist/`),
 *   · the manifest version matches package.json (a stale `dist/` is the easy mistake),
 *   · nothing outside the extension's own file types is inside. Tests, fixtures and captures hold
 *     Niv's cart and username; they must never reach a public upload.
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative, sep, extname } from "node:path";
import { deflateRawSync } from "node:zlib";

const DIST = "dist";
const ALLOWED = new Set([".js", ".css", ".html", ".json", ".png"]);

function fail(msg) { console.error("ZIP REFUSED — " + msg); process.exit(1); }

if (!existsSync(join(DIST, "manifest.json"))) fail("dist/manifest.json missing. Run `npm run build` first.");

const manifest = JSON.parse(readFileSync(join(DIST, "manifest.json"), "utf8"));
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
if (manifest.version !== pkg.version) {
  fail(`dist/ is version ${manifest.version} but package.json is ${pkg.version}. Rebuild.`);
}

function walk(dir) {
  return readdirSync(dir).sort().flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
// Forward slashes always — the whole reason this script exists.
const files = walk(DIST).map((p) => ({ path: p, name: relative(DIST, p).split(sep).join("/") }));

const stray = files.filter((f) => !ALLOWED.has(extname(f.name).toLowerCase()));
if (stray.length) fail("unexpected files in dist/: " + stray.map((f) => f.name).join(", "));
if (!files.some((f) => f.name === "manifest.json")) fail("manifest.json is not at the archive root.");

// CRC-32 (IEEE), table-driven.
const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Fixed timestamp (1980-01-01) so the same dist/ always gives the same zip.
const DOS_TIME = 0, DOS_DATE = (0 << 9) | (1 << 5) | 1;

const locals = [], centrals = [];
let offset = 0;
for (const f of files) {
  const data = readFileSync(f.path);
  const deflated = deflateRawSync(data, { level: 9 });
  const name = Buffer.from(f.name, "utf8");
  const crc = crc32(data);

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);          // version needed
  local.writeUInt16LE(0x0800, 6);      // flags: UTF-8 names
  local.writeUInt16LE(8, 8);           // deflate
  local.writeUInt16LE(DOS_TIME, 10);
  local.writeUInt16LE(DOS_DATE, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(deflated.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(name.length, 26);
  local.writeUInt16LE(0, 28);
  locals.push(local, name, deflated);

  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);        // version made by
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0x0800, 8);
  central.writeUInt16LE(8, 10);
  central.writeUInt16LE(DOS_TIME, 12);
  central.writeUInt16LE(DOS_DATE, 14);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(deflated.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(name.length, 28);
  central.writeUInt32LE(offset, 42);   // extra/comment/disk/attrs stay 0
  centrals.push(central, name);

  offset += local.length + name.length + deflated.length;
}

const centralSize = centrals.reduce((n, b) => n + b.length, 0);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(centralSize, 12);
end.writeUInt32LE(offset, 16);

const out = `tolerance-lens-${pkg.version}.zip`;
writeFileSync(out, Buffer.concat([...locals, ...centrals, end]));
console.log(`zipped ${files.length} files -> ${out} (manifest at root, v${pkg.version})`);
