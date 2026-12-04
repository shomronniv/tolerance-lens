/* popup.ts — opens the tolerance panel on the active McMaster tab, and sends "Report this page". */
import { buildPayload, sendReport, type PageSnapshot } from "./report";

const $ = (id: string) => document.getElementById(id);
const hint = $("hint");
const status = $("status");
/* Opened by the panel's link (background.ts sets popup.html#report) rather than the toolbar icon.
 * Recorded in the report's "Opened from" column. */
const fromPanel = location.hash === "#report";

function activeTab(): Promise<chrome.tabs.Tab | undefined> {
  return new Promise((r) => chrome.tabs.query({ active: true, currentWindow: true }, (t) => r(t[0])));
}

function onMcMaster(tab: chrome.tabs.Tab | undefined): tab is chrome.tabs.Tab & { id: number } {
  if (tab && tab.id != null && /mcmaster\.com/.test(tab.url || "")) return true;
  if (hint) hint.textContent = "Open a McMaster-Carr page first.";
  return false;
}

function setStatus(text: string, cls = ""): void {
  if (!status) return;
  status.textContent = text;
  status.className = cls;
}

$("open")?.addEventListener("click", async () => {
  const tab = await activeTab();
  if (!onMcMaster(tab)) return;
  chrome.tabs.sendMessage(tab.id, { type: "MTOL_OPEN" });
  window.close();
});

function showForm(): void {
  ($("main") as HTMLElement).hidden = true;
  ($("report-form") as HTMLElement).hidden = false;
  ($("note") as HTMLTextAreaElement).focus();
}

$("report")?.addEventListener("click", async () => {
  if (onMcMaster(await activeTab())) showForm();
});
if (fromPanel) showForm();

$("send")?.addEventListener("click", async () => {
  const send = $("send") as HTMLButtonElement;
  const tab = await activeTab();
  if (!tab || tab.id == null || !/mcmaster\.com/.test(tab.url || "")) {
    setStatus("Open a McMaster-Carr page first.", "err");
    return;
  }
  send.disabled = true;
  setStatus("Sending…");
  try {
    // Make sure the panel is showing, so both the screenshot and the HTML carry what it says.
    await chrome.tabs.sendMessage(tab.id, { type: "MTOL_OPEN" }).catch(() => {});
    await new Promise((r) => setTimeout(r, 400));
    let screenshot = "";
    try {
      screenshot = await chrome.tabs.captureVisibleTab(tab.windowId, { format: "jpeg", quality: 80 });
    } catch { /* no activeTab granted — send the HTML snapshot alone (see report.ts) */ }
    const snap = (await chrome.tabs.sendMessage(tab.id, { type: "MTOL_SNAPSHOT" })) as PageSnapshot | undefined;
    await sendReport(buildPayload({
      part: snap?.part ?? "", url: snap?.url ?? tab.url ?? "", html: snap?.html ?? "",
      note: ($("note") as HTMLTextAreaElement).value,
      email: ($("email") as HTMLInputElement).value,
      version: chrome.runtime.getManifest().version,
      source: fromPanel ? "panel" : "toolbar",
      screenshot,
    }));
    setStatus("Thanks — report sent.", "ok");
    setTimeout(() => window.close(), 1500);
  } catch (e) {
    send.disabled = false;
    setStatus("Couldn't send: " + (e instanceof Error ? e.message : String(e)), "err");
  }
});
