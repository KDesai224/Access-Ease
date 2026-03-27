const DEFAULT_MAX_VISIBLE = 4;

export async function getSettings() {
  const data = await chrome.storage.local.get([
    "maxVisibleTabs",
    "windowVisibleOrder",
    "deviceId",
    "apiBaseUrl",
    "syncEnabled",
  ]);
  let deviceId = data.deviceId;
  if (!deviceId) {
    deviceId = crypto.randomUUID();
    await chrome.storage.local.set({ deviceId });
  }
  return {
    maxVisibleTabs: Math.min(20, Math.max(1, Number(data.maxVisibleTabs) || DEFAULT_MAX_VISIBLE)),
    windowVisibleOrder: data.windowVisibleOrder || {},
    deviceId,
    apiBaseUrl: data.apiBaseUrl || "http://127.0.0.1:3847",
    syncEnabled: Boolean(data.syncEnabled),
  };
}

export async function setMaxVisibleTabs(n) {
  const v = Math.min(20, Math.max(1, Math.round(Number(n))));
  await chrome.storage.local.set({ maxVisibleTabs: v });
  return v;
}

export async function setWindowVisibleOrder(windowId, orderedTabIds) {
  const { windowVisibleOrder } = await chrome.storage.local.get("windowVisibleOrder");
  const next = { ...(windowVisibleOrder || {}), [String(windowId)]: orderedTabIds };
  await chrome.storage.local.set({ windowVisibleOrder: next });
}

export async function getWindowVisibleOrder(windowId) {
  const { windowVisibleOrder } = await chrome.storage.local.get("windowVisibleOrder");
  const list = (windowVisibleOrder || {})[String(windowId)];
  return Array.isArray(list) ? list.map(Number) : [];
}
