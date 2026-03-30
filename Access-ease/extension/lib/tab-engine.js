import {
  getSettings,
  getWindowHiddenGroupId,
  setWindowHiddenGroupId,
  clearWindowHiddenGroupId,
} from "./storage.js";

const HIDDEN_GROUP_TITLE = "Hidden Tabs";
const HIDDEN_GROUP_COLOR = "grey";
const OVERFLOW_TAB_PATH = "overflow/overflow.html";

function overflowUrlPrefix() {
  return chrome.runtime.getURL(OVERFLOW_TAB_PATH);
}

function isOverflowTab(tab) {
  const prefix = overflowUrlPrefix();
  const u = tab?.url || tab?.pendingUrl || "";
  return typeof u === "string" && u.startsWith(prefix);
}

function asTabSummary(tab) {
  return {
    id: tab.id,
    title: tab.title || "Untitled tab",
    url: tab.url || tab.pendingUrl || "",
    favIconUrl: tab.favIconUrl || "",
    windowId: tab.windowId,
    index: tab.index,
    active: Boolean(tab.active),
    pinned: Boolean(tab.pinned),
    groupId: typeof tab.groupId === "number" ? tab.groupId : chrome.tabGroups.TAB_GROUP_ID_NONE,
  };
}

async function getWindowTabs(windowId) {
  return chrome.tabs.query({ windowId });
}

async function cleanupOverflowTabs(windowId) {
  const tabs = await getWindowTabs(windowId);
  const overflowTabs = tabs.filter(isOverflowTab);
  for (const t of overflowTabs) {
    await chrome.tabs.remove(t.id).catch(() => {});
  }
}

async function resolveHiddenGroup(windowId, tabsInWindow) {
  const stored = await getWindowHiddenGroupId(windowId);
  const allGroups = await chrome.tabGroups.query({ windowId }).catch(() => []);

  const hiddenCandidates = allGroups.filter(
    (g) => g.id === stored || g.title === HIDDEN_GROUP_TITLE,
  );

  if (!hiddenCandidates.length) {
    await clearWindowHiddenGroupId(windowId);
    return null;
  }

  const primary =
    hiddenCandidates.find((g) => g.id === stored) ||
    hiddenCandidates.sort((a, b) => a.id - b.id)[0];

  const duplicateIds = hiddenCandidates.filter((g) => g.id !== primary.id).map((g) => g.id);
  if (duplicateIds.length) {
    const duplicateTabs = tabsInWindow.filter((t) => duplicateIds.includes(t.groupId));
    if (duplicateTabs.length) {
      await chrome.tabs
        .group({ groupId: primary.id, tabIds: duplicateTabs.map((t) => t.id) })
        .catch(() => {});
    }
  }

  await chrome.tabGroups
    .update(primary.id, {
      title: HIDDEN_GROUP_TITLE,
      color: HIDDEN_GROUP_COLOR,
      collapsed: true,
    })
    .catch(() => {});

  await setWindowHiddenGroupId(windowId, primary.id);
  return primary.id;
}

async function ensureHiddenGroup(windowId, existingGroupId = null, seedTabId = null) {
  if (existingGroupId != null) {
    await chrome.tabGroups
      .update(existingGroupId, {
        title: HIDDEN_GROUP_TITLE,
        color: HIDDEN_GROUP_COLOR,
        collapsed: true,
      })
      .catch(() => {});
    await setWindowHiddenGroupId(windowId, existingGroupId);
    return existingGroupId;
  }

  if (seedTabId == null) {
    throw new Error("Hidden group does not exist and no seed tab provided");
  }
  const groupId = await chrome.tabs.group({ tabIds: [seedTabId] });
  await chrome.tabGroups.update(groupId, {
    title: HIDDEN_GROUP_TITLE,
    color: HIDDEN_GROUP_COLOR,
    collapsed: true,
  });

  if (typeof groupId === "number") {
    await setWindowHiddenGroupId(windowId, groupId);
    return groupId;
  }
  throw new Error("Could not create hidden group");
}

async function classify(windowId) {
  let tabs = await getWindowTabs(windowId);
  const hiddenGroupId = await resolveHiddenGroup(windowId, tabs);
  tabs = await getWindowTabs(windowId);

  const overflowTabs = tabs.filter(isOverflowTab);
  const pinned = tabs.filter((t) => t.pinned);
  const hidden = hiddenGroupId == null ? [] : tabs.filter((t) => t.groupId === hiddenGroupId);
  const visible = tabs.filter(
    (t) => !t.pinned && !isOverflowTab(t) && (hiddenGroupId == null || t.groupId !== hiddenGroupId),
  );

  return {
    tabs,
    pinned,
    visible,
    hidden,
    overflowTabs,
    hiddenGroupId,
  };
}

function pickVisibleTabToHide(visibleTabs, preferredAvoidTabId) {
  const pool = visibleTabs.filter((t) => t.id !== preferredAvoidTabId);
  if (!pool.length) return null;
  const nonActive = pool.filter((t) => !t.active);
  const source = nonActive.length ? nonActive : pool;
  return [...source].sort((a, b) => b.index - a.index)[0] || null;
}

export async function reconcileWindow(windowId) {
  const { maxVisibleTabs } = await getSettings();

  let state = await classify(windowId);
  const rankedVisible = [...state.visible].sort((a, b) => a.index - b.index);
  const activeVisible = rankedVisible.find((t) => t.active);

  let shouldHide = [];
  if (rankedVisible.length > maxVisibleTabs) {
    if (activeVisible) {
      const keepIds = new Set([activeVisible.id]);
      for (const t of rankedVisible) {
        if (keepIds.size >= maxVisibleTabs) break;
        if (t.id === activeVisible.id) continue;
        keepIds.add(t.id);
      }
      shouldHide = rankedVisible.filter((t) => !keepIds.has(t.id));
    } else {
      shouldHide = rankedVisible.slice(maxVisibleTabs);
    }
  }

  if (shouldHide.length) {
    const hideIds = shouldHide.map((t) => t.id);
    let groupId = state.hiddenGroupId;
    if (groupId == null) {
      groupId = await ensureHiddenGroup(windowId, null, hideIds[0]);
      const remaining = hideIds.slice(1);
      if (remaining.length) await chrome.tabs.group({ groupId, tabIds: remaining });
    } else {
      await ensureHiddenGroup(windowId, groupId);
      await chrome.tabs.group({ groupId, tabIds: hideIds });
    }
    await chrome.tabGroups
      .update(groupId, { title: HIDDEN_GROUP_TITLE, color: HIDDEN_GROUP_COLOR, collapsed: true })
      .catch(() => {});
  }

  state = await classify(windowId);

  // Auto-fill visible slots when user has fewer visible tabs than the max.
  const need = maxVisibleTabs - state.visible.length;
  if (need > 0 && state.hidden.length) {
    const toRestore = [...state.hidden].sort((a, b) => a.index - b.index).slice(0, need);
    await chrome.tabs.ungroup(toRestore.map((t) => t.id)).catch(() => {});
    state = await classify(windowId);
  }

  await cleanupOverflowTabs(windowId);
  state = await classify(windowId);

  return {
    maxVisibleTabs,
    pinned: state.pinned.map(asTabSummary),
    visible: state.visible.map(asTabSummary),
    hidden: state.hidden.map(asTabSummary),
    overflowCount: state.overflowTabs.length,
  };
}

export async function swapVisibleForHidden(windowId, visibleTabId, hiddenTabId) {
  const state = await classify(windowId);
  const visibleTab = state.visible.find((t) => t.id === visibleTabId);
  const hiddenTab = state.hidden.find((t) => t.id === hiddenTabId);
  if (!visibleTab || !hiddenTab) return;

  const groupId = await ensureHiddenGroup(windowId, state.hiddenGroupId);
  const targetIndex = visibleTab.index;

  await chrome.tabs.group({ groupId, tabIds: [visibleTab.id] });
  await chrome.tabs.ungroup([hiddenTab.id]);
  await chrome.tabs.move(hiddenTab.id, { index: targetIndex });
  await chrome.tabs.update(hiddenTab.id, { active: true }).catch(() => {});

  await reconcileWindow(windowId);
}

export async function unhideTab(windowId, tabId) {
  const { maxVisibleTabs } = await getSettings();
  const state = await classify(windowId);

  const hiddenTab = state.hidden.find((t) => t.id === tabId);
  if (!hiddenTab) {
    await chrome.tabs.update(tabId, { active: true }).catch(() => {});
    await reconcileWindow(windowId);
    return;
  }

  if (state.visible.length < maxVisibleTabs) {
    await chrome.tabs.ungroup([tabId]);
    await chrome.tabs.update(tabId, { active: true }).catch(() => {});
    await reconcileWindow(windowId);
    return;
  }

  const victim = pickVisibleTabToHide(state.visible, tabId);
  if (!victim) {
    await chrome.tabs.ungroup([tabId]);
    await chrome.tabs.update(tabId, { active: true }).catch(() => {});
    await reconcileWindow(windowId);
    return;
  }

  await swapVisibleForHidden(windowId, victim.id, tabId);
}

export async function activateTab(tabId) {
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab) return;

  if (tab.pinned) return;

  const state = await classify(tab.windowId);
  const hidden = state.hidden.some((t) => t.id === tabId);
  if (hidden) {
    await unhideTab(tab.windowId, tabId);
  }
}

export async function getSnapshot(windowId) {
  const { maxVisibleTabs } = await getSettings();
  const state = await classify(windowId);

  return {
    maxVisibleTabs,
    pinned: state.pinned.map(asTabSummary),
    visible: state.visible.map(asTabSummary),
    hidden: state.hidden.map(asTabSummary),
    overflowCount: state.overflowTabs.length,
  };
}
