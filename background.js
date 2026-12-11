// FormVault — Open-Tab Backfill
async function backfillTabs() {
  try {
    const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
    for (const tab of tabs) {
      if (!tab.id) continue;
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ["content/form_watcher.js"]
        });
      } catch {}
    }
  } catch {}
}

chrome.runtime.onInstalled.addListener(() => {
  backfillTabs();
});

chrome.runtime.onStartup.addListener(() => {
  backfillTabs();
});
