/* background.ts — opens the popup in report mode when the panel's "Report this page" link asks.
 * Content scripts can't open the popup themselves. Replies { ok } so the panel can fall back to
 * telling the user to click the toolbar icon (openPopup needs Chrome 127+ and a focused window). */
chrome.runtime.onMessage.addListener((msg: { type?: string }, _sender, sendResponse) => {
  if (!msg || msg.type !== "MTOL_REPORT") return;
  chrome.action.setPopup({ popup: "popup.html#report" })
    .then(() => chrome.action.openPopup())
    .then(() => sendResponse({ ok: true }), () => sendResponse({ ok: false }))
    .finally(() => { chrome.action.setPopup({ popup: "popup.html" }); });
  return true;   // keep the channel open for the async reply
});
