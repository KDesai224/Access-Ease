import { getSettings, setMaxVisibleTabs } from "../lib/storage.js";
import {
  reconcileWindow,
  activateTab,
  swapVisibleForHidden,
  unhideTab,
  getSnapshot,
} from "../lib/tab-engine.js";

let focusedWindowId = null;

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});

function updateHiddenBadge(n) {
  const text = n > 0 ? String(n) : "";
  try {
    chrome.action.setBadgeText({ text });
    chrome.action.setBadgeBackgroundColor({ color: "#2f6f5e" });
  } catch {
    /* ignore badge failures */
  }
}

const debouncers = new Map();
const reconcileCooldownUntil = new Map();
const reconcileChains = new Map();

function suppressReconcile(windowId, ms = 1200) {
  reconcileCooldownUntil.set(String(windowId), Date.now() + ms);
}

function isReconcileSuppressed(windowId) {
  const until = reconcileCooldownUntil.get(String(windowId)) || 0;
  if (Date.now() >= until) {
    reconcileCooldownUntil.delete(String(windowId));
    return false;
  }
  return true;
}

function getSuppressionRemainingMs(windowId) {
  const until = reconcileCooldownUntil.get(String(windowId)) || 0;
  return Math.max(0, until - Date.now());
}

function scheduleReconcile(windowId, { force = false } = {}) {
  if (!force && isReconcileSuppressed(windowId)) {
    const waitMs = getSuppressionRemainingMs(windowId) + 25;
    const key = String(windowId);
    if (debouncers.has(key)) clearTimeout(debouncers.get(key));
    const t = setTimeout(() => {
      debouncers.delete(key);
      scheduleReconcile(windowId, { force: true });
    }, Math.max(40, waitMs));
    debouncers.set(key, t);
    return;
  }
  const key = String(windowId);
  if (debouncers.has(key)) clearTimeout(debouncers.get(key));
  const t = setTimeout(async () => {
    debouncers.delete(key);
    const prior = reconcileChains.get(key) || Promise.resolve();
    const next = prior
      .catch(() => {})
      .then(async () => {
        const res = await reconcileWindow(windowId);
        if (focusedWindowId === windowId) updateHiddenBadge(res.hidden?.length ?? 0);
        // Notify sidepanel so it refreshes automatically
        chrome.runtime.sendMessage({ type: "TABS_CHANGED", windowId }).catch(() => {});
      })
      .catch((e) => {
        console.warn("Access-Ease reconcile", e);
      })
      .finally(() => {
        if (reconcileChains.get(key) === next) reconcileChains.delete(key);
      });
    reconcileChains.set(key, next);
  }, 80);
  debouncers.set(key, t);
}

async function reconcileAllWindows() {
  const wins = await chrome.windows.getAll({ populate: false });
  for (const w of wins) {
    if (w.type === "normal") scheduleReconcile(w.id);
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await reconcileAllWindows();
  try {
    const win = await chrome.windows.getCurrent();
    if (win?.id != null) {
      focusedWindowId = win.id;
      scheduleReconcile(win.id);
    }
  } catch {
    /* ignore */
  }
});

chrome.runtime.onStartup.addListener(() => {
  reconcileAllWindows();
  chrome.windows
    .getCurrent()
    .then((win) => {
      if (win?.id != null) {
        focusedWindowId = win.id;
        scheduleReconcile(win.id);
      }
    })
    .catch(() => {});
});

chrome.tabs.onCreated.addListener((tab) => {
  if (tab.windowId != null) scheduleReconcile(tab.windowId, { force: true });
});

chrome.tabs.onRemoved.addListener((_tabId, info) => {
  if (info.windowId != null) scheduleReconcile(info.windowId);
});

chrome.tabs.onActivated.addListener((info) => {
  scheduleReconcile(info.windowId);
});

chrome.tabs.onMoved.addListener((_tabId, info) => {
  scheduleReconcile(info.windowId);
});

chrome.tabs.onUpdated.addListener((_tabId, info, tab) => {
  if (info.pinned !== undefined) {
    scheduleReconcile(tab.windowId);
  }
});

chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) {
    focusedWindowId = null;
    updateHiddenBadge(0);
    return;
  }
  focusedWindowId = windowId;
  scheduleReconcile(windowId);
});

async function pushSettingsToApi() {
  const s = await getSettings();
  if (!s.syncEnabled) return;
  try {
    await fetch(`${s.apiBaseUrl}/api/v1/settings/${s.deviceId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        maxVisibleTabs: s.maxVisibleTabs,
        updatedAt: Date.now(),
      }),
    });
  } catch {
    /* offline */
  }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.maxVisibleTabs || changes.syncEnabled) {
    reconcileAllWindows();
    pushSettingsToApi();
  }
});

async function resolveMessageWindowId(msg) {
  if (msg?.windowId != null) return msg.windowId;
  const last = await chrome.windows.getLastFocused({ windowTypes: ["normal"] });
  if (last?.id != null) return last.id;
  const cur = await chrome.windows.getCurrent();
  return cur?.id ?? null;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    try {
    if (msg?.type === "GET_STATE") {
      const wid = await resolveMessageWindowId(msg);
      if (wid == null) {
        sendResponse({ ok: false, reason: "no_window" });
        return;
      }
      // Lightweight state read. Avoid mutating tab state on every UI refresh
      // (overflow page and sidepanel poll this frequently).
      const snap = await getSnapshot(wid);
      sendResponse({ ok: true, windowId: wid, ...snap });
      return;
    }
    if (msg?.type === "ACTIVATE_TAB" && msg.tabId) {
      const tab = await chrome.tabs.get(msg.tabId);
      await activateTab(msg.tabId);
      scheduleReconcile(tab.windowId);
      sendResponse({ ok: true, windowId: tab.windowId });
      return;
    }
    if (msg?.type === "SWAP_TABS" && msg.windowId && msg.visibleTabId && msg.hiddenTabId) {
      await swapVisibleForHidden(msg.windowId, msg.visibleTabId, msg.hiddenTabId);
      scheduleReconcile(msg.windowId);
      const snap = await getSnapshot(msg.windowId);
      sendResponse({ ok: true, windowId: msg.windowId, ...snap });
      return;
    }
    if (msg?.type === "UNHIDE_TAB" && msg.windowId != null && msg.tabId) {
      await unhideTab(msg.windowId, msg.tabId);
      scheduleReconcile(msg.windowId);
      const snap = await getSnapshot(msg.windowId);
      sendResponse({ ok: true, windowId: msg.windowId, ...snap });
      return;
    }
    if (msg?.type === "SET_MAX_VISIBLE" && msg.value != null) {
      const v = await setMaxVisibleTabs(msg.value);
      await reconcileAllWindows();
      sendResponse({ ok: true, maxVisibleTabs: v });
      return;
    }
    if (msg?.type === "REFRESH_STATE") {
      const wid = await resolveMessageWindowId(msg);
      if (wid == null) {
        sendResponse({ ok: false, reason: "no_window" });
        return;
      }
      await reconcileWindow(wid);
      const snap = await getSnapshot(wid);
      sendResponse({ ok: true, windowId: wid, ...snap });
      return;
    }
    if (msg?.type === "OPEN_OPTIONS") {
      await chrome.runtime.openOptionsPage();
      sendResponse({ ok: true });
      return;
    }
    if (msg?.type === "PULL_REMOTE_SETTINGS") {
      const s = await getSettings();
      if (!s.syncEnabled) {
        sendResponse({ ok: false, reason: "sync_off" });
        return;
      }
      try {
        const res = await fetch(`${s.apiBaseUrl}/api/v1/settings/${s.deviceId}`);
        if (!res.ok) throw new Error(String(res.status));
        const data = await res.json();
        if (data?.maxVisibleTabs) {
          await setMaxVisibleTabs(data.maxVisibleTabs);
          await reconcileAllWindows();
        }
        sendResponse({ ok: true, maxVisibleTabs: data?.maxVisibleTabs });
      } catch (e) {
        sendResponse({ ok: false, error: String(e) });
      }
      return;
    }
    sendResponse({ ok: false, reason: "unknown_message" });
    } catch (e) {
      console.warn("Access-Ease message", msg?.type, e);
      sendResponse({ ok: false, reason: "error", error: String(e?.message || e) });
    }
  })();
  return true;
});
