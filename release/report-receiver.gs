/**
 * Tolerance Lens — "Report this page" receiver (Google Apps Script).
 *
 * Writes to the Sheet "Tolerance Lens — beta feedback (Responses)" (SHEET_ID). Each report from the extension
 * saves its screenshot and page-HTML snapshot into the Drive folder "Tolerance Lens — reports" and
 * adds one row to the Sheet's "Reports" tab. Setup steps: release/REPORT_BUTTON_SETUP.md.
 *
 * TOKEN must match REPORT_TOKEN in src/report.ts. It is not a secret (it ships inside the
 * extension); it only keeps random traffic to this URL from filling the Sheet.
 */
const TOKEN = "wy9QjHoZY3avIu8R";
const SHEET_ID = "YOUR_SHEET_ID";   // the feedback Sheet
const FOLDER_NAME = "Tolerance Lens — reports";
const TAB_NAME = "Reports";
const HEADERS = ["Timestamp", "Part number", "Note", "Email", "Version", "Opened from",
                 "Page URL", "Screenshot", "Page HTML"];
const MAX_HTML = 3 * 1024 * 1024;   // a McMaster product page is ~200 KB
const MAX_NOTE = 5000;

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.token !== TOKEN) return reply({ ok: false, error: "bad token" });

    const part = clean(d.part, 20) || "page";
    const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd_HH-mm-ss");
    const base = stamp + "_" + part.replace(/[^\w-]/g, "_");
    const folder = reportsFolder();

    let shotUrl = "(none)";
    const m = typeof d.screenshot === "string" && d.screenshot.match(/^data:(image\/(?:jpeg|png));base64,(.+)$/);
    if (m) {
      const ext = m[1] === "image/png" ? ".png" : ".jpg";
      const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], base + ext);
      shotUrl = folder.createFile(blob).getUrl();
    }

    let htmlUrl = "(none)";
    if (typeof d.html === "string" && d.html.length && d.html.length <= MAX_HTML) {
      htmlUrl = folder.createFile(base + ".html", d.html, MimeType.HTML).getUrl();
    }

    reportsTab().appendRow([
      new Date(), part, clean(d.note, MAX_NOTE), clean(d.email, 200), clean(d.version, 20),
      clean(d.source, 20), clean(d.url, 500), shotUrl, htmlUrl,
    ]);
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

/* Plain-text values only; a leading = + - @ would make the Sheet treat it as a formula. */
function clean(v, max) {
  const s = (typeof v === "string" ? v : "").slice(0, max).trim();
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function reportsFolder() {
  const it = DriveApp.getFoldersByName(FOLDER_NAME);
  return it.hasNext() ? it.next() : DriveApp.createFolder(FOLDER_NAME);
}

function reportsTab() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sh = ss.getSheetByName(TAB_NAME);
  if (!sh) {
    sh = ss.insertSheet(TAB_NAME);
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
  }
  return sh;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
