import { getSettings, getWindowVisibleOrder, setWindowVisibleOrder } from "./storage.js";

function sortByIndex(tabs) {
  return [...tabs].sort((a, b) => a.index - b.index);
}

function sortByRecency(tabs) {
  // lastAccessed is provided by Chromium; fall back to index if missing.
  return [...tabs].sort((a, b) => {
    const ar = typeof a.lastAccessed === "number" ? a.lastAccessed : -1;
    const br = typeof b.lastAccessed === "number" ? b.lastAccessed : -1;
    if (br !== ar) return br - ar;
    return a.index - b.index;
  });
}

function canHideTabs() {
  return typeof chrome?.tabs?.hide === "function";
}

function canShowTabs() {
  return typeof chrome?.tabs?.show === "function";
}

async function computeVisibility(windowId, settings, tabs) {
  const maxN = settings.maxVisibleTabs;
  const pinned = tabs.filter((t) => t.pinned);
  const unpinned = tabs.filter((t) => !t.pinned);

  const active = tabs.find((t) => t.active && !t.pinned);
  const activeId = active ? active.id : null;

  const idSet = new Set(unpinned.map((t) => t.id));

  // If the user has dragged tabs before, `windowVisibleOrder` is treated as
  // a slot lock. Otherwise, it should stay empty so the default is "most recent N".
  const lockedOrder = await getWindowVisibleOrder(windowId);
  const lockedIds = (lockedOrder || []).filter((id) => idSet.has(id));

  const nextVisibleIds = [];
  const pushId = (id) => {
    if (nextVisibleIds.includes(id)) return;
    if (nextVisibleIds.length >= maxN) return;
    nextVisibleIds.push(id);
  };

  // Keep slots in the locked order first.
  for (const id of lockedIds) pushId(id);

  // Ensure the active tab is visible.
  if (activeId != null) {
    if (!nextVisibleIds.includes(activeId)) {
      // Put active near the front because it matters for attention.
      nextVisibleIds.unshift(activeId);
      if (nextVisibleIds.length > maxN) nextVisibleIds.pop();
    }
  }

  // Fill remaining slots by recency.
  for (const t of sortByRecency(unpinned)) {
    if (nextVisibleIds.length >= maxN) break;
    pushId(t.id);
  }

  const visibleIdsSet = new Set(nextVisibleIds);
  // Return arrays in a stable "slot" order (nextVisibleIds).
  const visible = nextVisibleIds.map((id) => unpinned.find((t) => t.id === id)).filter(Boolean);

  const orderedByIndex = sortByIndex(unpinned);
  const hidden = orderedByIndex.filter((t) => !visibleIdsSet.has(t.id));

  return { pinned, visible, hidden, visibleUnpinnedIds: nextVisibleIds, activeId };
}

/**
 * Decide which unpinned tabs stay visible (shown in tab strip).
 * Pinned tabs are never hidden. Active unpinned tab is always visible.
 */
export async function reconcileWindow(windowId) {
  const settings = await getSettings();
  const tabs = await chrome.tabs.query({ windowId });
  if (!tabs.length) return { visible: [], hidden: [] };
  const { pinned, visible, hidden, visibleUnpinnedIds } = await computeVisibility(
    windowId,
    settings,
    tabs,
  );

  const visibleIds = new Set(visible.map((t) => t.id));
  const unpinnedIds = tabs.filter((t) => !t.pinned).map((t) => t.id);
  const toHide = unpinnedIds.filter((id) => !visibleIds.has(id));
  const toShow = unpinnedIds.filter((id) => visibleIds.has(id));

  if (toHide.length && canHideTabs()) {
    try {
      await chrome.tabs.hide(toHide);
    } catch (e) {
      console.warn("Access-Ease: tabs.hide failed", e);
    }
  }
  if (toShow.length && canShowTabs()) {
    try {
      await chrome.tabs.show(toShow);
    } catch (e) {
      console.warn("Access-Ease: tabs.show failed", e);
    }
  }

  return { visible, hidden, pinned };
}

export async function activateTab(tabId) {
  const tab = await chrome.tabs.get(tabId);
  await chrome.tabs.update(tabId, { active: true });
  await reconcileWindow(tab.windowId);
}

/**
 * Swap: replace visibleTabId slot with hiddenTabId in preferred order, then reconcile.
 */
export async function swapVisibleForHidden(windowId, visibleTabId, hiddenTabId) {
  const settings = await getSettings();
  const tabs = await chrome.tabs.query({ windowId });
  const unpinned = tabs.filter((t) => !t.pinned);
  const ids = new Set(unpinned.map((t) => t.id));
  if (!ids.has(visibleTabId) || !ids.has(hiddenTabId)) return;

  const computed = await computeVisibility(windowId, settings, tabs);
  const currentSlotOrder = computed.visibleUnpinnedIds || computed.visible.map((t) => t.id);

  let locked = await getWindowVisibleOrder(windowId);
  locked = (locked || []).filter((id) => ids.has(id));
  if (!locked.length) locked = currentSlotOrder;

  let idx = locked.indexOf(visibleTabId);
  if (idx === -1) {
    // Visible tab isn't in our lock array yet; align locks to current slot order.
    locked = currentSlotOrder;
    idx = locked.indexOf(visibleTabId);
  }
  if (idx === -1) return;

  const nextLocked = [...locked];
  nextLocked[idx] = hiddenTabId;
  await setWindowVisibleOrder(
    windowId,
    nextLocked.filter((id) => ids.has(id)).slice(0, settings.maxVisibleTabs),
  );
  await reconcileWindow(windowId);
}

export async function getSnapshot(windowId) {
  const settings = await getSettings();
  const tabs = await chrome.tabs.query({ windowId });
  if (!tabs.length)
    return { maxVisibleTabs: settings.maxVisibleTabs, pinned: [], visible: [], hidden: [] };

  const { pinned, visible, hidden } = await computeVisibility(windowId, settings, tabs);
  return { maxVisibleTabs: settings.maxVisibleTabs, pinned, visible, hidden };
}
