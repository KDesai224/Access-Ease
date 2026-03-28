import { getSettings, getWindowVisibleOrder, setWindowVisibleOrder } from "./storage.js";

function sortByIndex(tabs) {
  return [...tabs].sort((a, b) => a.index - b.index);
}

function sortByRecency(tabs) {
  return [...tabs].sort((a, b) => {
    const ar = typeof a.lastAccessed === "number" ? a.lastAccessed : -1;
    const br = typeof b.lastAccessed === "number" ? b.lastAccessed : -1;
    if (br !== ar) return br - ar;
    return a.index - b.index;
  });
}

async function computeVisibility(windowId, settings, tabs) {
  const maxN = settings.maxVisibleTabs;
  const pinned = tabs.filter((t) => t.pinned);
  const unpinned = tabs.filter((t) => !t.pinned);
  const activeId = tabs.find((t) => t.active && !t.pinned)?.id ?? null;
  const idSet = new Set(unpinned.map((t) => t.id));

  const lockedOrder = await getWindowVisibleOrder(windowId);
  const lockedIds = (lockedOrder || []).filter((id) => idSet.has(id));

  const nextVisibleIds = [];
  const pushId = (id) => {
    if (nextVisibleIds.includes(id) || nextVisibleIds.length >= maxN) return;
    nextVisibleIds.push(id);
  };

  for (const id of lockedIds) pushId(id);

  if (activeId != null && !nextVisibleIds.includes(activeId)) {
    nextVisibleIds.unshift(activeId);
    if (nextVisibleIds.length > maxN) nextVisibleIds.pop();
  }

  for (const t of sortByRecency(unpinned)) {
    if (nextVisibleIds.length >= maxN) break;
    pushId(t.id);
  }

  const visibleIdsSet = new Set(nextVisibleIds);
  const visible = nextVisibleIds.map((id) => unpinned.find((t) => t.id === id)).filter(Boolean);
  const hidden = sortByIndex(unpinned).filter((t) => !visibleIdsSet.has(t.id));

  return { pinned, visible, hidden, visibleUnpinnedIds: nextVisibleIds };
}

/**
 * Syncs the tab strip to the computed visible set. Uses per-tab show/hide so one bad ID
 * does not cancel the whole batch (Chrome rejects the entire array if any ID is invalid).
 */
export async function reconcileWindow(windowId) {
  const settings = await getSettings();
  let tabs = await chrome.tabs.query({ windowId });
  if (!tabs.length) return { visible: [], hidden: [], pinned: [] };

  const { pinned, visible, hidden } = await computeVisibility(windowId, settings, tabs);
  const wantVisible = new Set(visible.map((t) => t.id));

  const canShow = typeof chrome.tabs?.show === "function";
  const canHide = typeof chrome.tabs?.hide === "function";

  tabs = await chrome.tabs.query({ windowId });

  if (canShow) {
    for (const t of tabs) {
      if (t.pinned || !wantVisible.has(t.id) || !t.hidden) continue;
      try {
        await chrome.tabs.show(t.id);
      } catch (e) {
        console.warn("Access-Ease: tabs.show", e);
      }
    }
    tabs = await chrome.tabs.query({ windowId });
  }

  if (canHide) {
    for (const t of tabs) {
      if (t.pinned || wantVisible.has(t.id) || t.hidden || t.active) continue;
      try {
        await chrome.tabs.hide(t.id);
      } catch (e) {
        console.warn("Access-Ease: tabs.hide", e);
      }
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
 * Brings a hidden tab into the visible strip by swapping it with the least-recently-used
 * visible unpinned tab (preferring not to evict the active tab), then activates it.
 */
export async function unhideTab(windowId, tabId) {
  const settings = await getSettings();
  const tabs = await chrome.tabs.query({ windowId });
  const unpinned = tabs.filter((t) => !t.pinned);
  const idSet = new Set(unpinned.map((t) => t.id));
  if (!idSet.has(tabId)) return;

  const computed = await computeVisibility(windowId, settings, tabs);
  const visibleIds = computed.visibleUnpinnedIds || computed.visible.map((t) => t.id);
  if (visibleIds.includes(tabId)) {
    await activateTab(tabId);
    return;
  }

  const visibleTabs = unpinned.filter((t) => visibleIds.has(t.id));
  const activeId = unpinned.find((t) => t.active)?.id;
  const sortedLru = sortByRecency(visibleTabs);
  const victim = sortedLru.find((t) => t.id !== activeId) || sortedLru[sortedLru.length - 1];
  if (!victim) return;

  await swapVisibleForHidden(windowId, victim.id, tabId);
  await activateTab(tabId);
}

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
  if (!tabs.length) {
    return { maxVisibleTabs: settings.maxVisibleTabs, pinned: [], visible: [], hidden: [] };
  }
  const { pinned, visible, hidden } = await computeVisibility(windowId, settings, tabs);
  return { maxVisibleTabs: settings.maxVisibleTabs, pinned, visible, hidden };
}
