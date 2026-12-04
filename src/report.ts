/* report.ts — "Report this page" (beta). Shared by the popup (which sends the report) and the
 * content script (which supplies the page snapshot).
 *
 * A report goes to Niv's Google Apps Script web app (release/report-receiver.gs), which saves the
 * screenshot and page HTML to his Drive and adds a row to the feedback Sheet's "Reports" tab.
 *
 * The screenshot needs `activeTab`. Clicking the toolbar icon grants it; so, verified live on
 * 2026-10-18 (Niv's panel-link report carried a 232 KB screenshot), does the popup that the panel's
 * link opens through `chrome.action.openPopup()`. If a Chrome ever refuses, the popup still sends
 * the HTML snapshot, which includes the rendered panel. */

/** The deployed web app's /exec URL (Apps Script project "Tolerance Lens — report receiver", deployed 2026-10-18). */
export const REPORT_ENDPOINT =
  "https://script.google.com/macros/s/AKfycbzH_24awGFzedx9zZj0n8CIJ1zuh6OxLKeWH-8nxbpUME2hO9xnjbl6NjgrRpvkReJu/exec";
/** Must match TOKEN in release/report-receiver.gs. Not a secret — it only filters stray traffic. */
export const REPORT_TOKEN = "wy9QjHoZY3avIu8R";

export interface PageSnapshot { part: string; url: string; html: string }

export interface ReportPayload extends PageSnapshot {
  token: string;
  note: string;
  email: string;
  version: string;
  source: "toolbar" | "panel";
  screenshot: string;   // data: URL, or "" when Chrome didn't allow one
}

/** "/92146A007/" → "92146A007"; "" when the path isn't a product page. */
export function partFromPath(path: string): string {
  const m = path.match(/^\/(\d{3,7}[A-Z]\d{1,5})\/?$/i);
  return m ? m[1]!.toUpperCase() : "";
}

export function buildPayload(p: Omit<ReportPayload, "token">): ReportPayload {
  return { token: REPORT_TOKEN, ...p, note: p.note.trim(), email: p.email.trim() };
}

/** POST as text/plain so the browser sends no CORS preflight (Apps Script can't answer one). */
export async function sendReport(payload: ReportPayload, endpoint = REPORT_ENDPOINT): Promise<void> {
  if (!endpoint) throw new Error("Reporting isn't set up yet.");
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload),
  });
  const out = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
  if (!res.ok || !out || !out.ok) throw new Error((out && out.error) || "HTTP " + res.status);
}
