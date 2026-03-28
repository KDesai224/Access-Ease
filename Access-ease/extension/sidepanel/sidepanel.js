const $ = (sel) => document.querySelector(sel);

function send(type, payload = {}) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type, ...payload }, (response) => {
      if (chrome.runtime.lastError) {
        console.warn("Access-Ease", type, chrome.runtime.lastError.message);
        resolve({ ok: false, reason: chrome.runtime.lastError.message });
        return;
      }
      resolve(response ?? { ok: false, reason: "no_response" });
    });
  });
}

async function getPanelWindowId() {
  const w = await chrome.windows.getCurrent();
  return w?.id ?? null;
}

function showToast(text) {
  const el = $("#toast");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    el.hidden = true;
  }, 2200);
}

function tabRow(tab, { draggable = false, slot = false, onActivate, windowId } = {}) {
  const li = document.createElement("li");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "tab-item" + (slot ? " slot" : "");
  btn.dataset.tabId = String(tab.id);
  if (draggable) btn.setAttribute("draggable", "true");

  const fav = document.createElement("img");
  fav.className = "favicon";
  fav.alt = "";
  if (tab.favIconUrl) {
    fav.src = tab.favIconUrl;
    fav.onerror = () => {
      fav.removeAttribute("src");
    };
  }

  const meta = document.createElement("div");
  meta.className = "tab-meta";
  const title = document.createElement("div");
  title.className = "tab-title";
  title.textContent = tab.title || "New tab";
  const sub = document.createElement("div");
  sub.className = "tab-sub";
  try {
    sub.textContent = tab.url ? new URL(tab.url).hostname : "";
  } catch {
    sub.textContent = "";
  }
  meta.append(title, sub);
  btn.append(fav, meta);

  btn.addEventListener("click", () => onActivate?.(tab.id));

  if (draggable) {
    btn.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("application/x-access-ease-tab", String(tab.id));
      e.dataTransfer.effectAllowed = "move";
    });
  }

  if (slot) {
    btn.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      btn.classList.add("drag-over");
    });
    btn.addEventListener("dragleave", () => btn.classList.remove("drag-over"));
    btn.addEventListener("drop", async (e) => {
      e.preventDefault();
      btn.classList.remove("drag-over");
      const hiddenId = Number(e.dataTransfer.getData("application/x-access-ease-tab"), 10);
      const visibleId = tab.id;
      if (!hiddenId || hiddenId === visibleId) return;
      const wid = windowId ?? (await getPanelWindowId());
      if (wid == null) {
        showToast("Could not detect browser window.");
        return;
      }
      const res = await send("SWAP_TABS", {
        windowId: wid,
        visibleTabId: visibleId,
        hiddenTabId: hiddenId,
      });
      if (res?.ok) render(res);
      else showToast("Could not swap tabs.");
    });
  }

  li.append(btn);
  return li;
}

function hiddenTabRow(tab, { onActivate, onUnhide }) {
  const li = document.createElement("li");
  li.className = "hidden-tab-row";

  const rowLi = tabRow(tab, {
    draggable: true,
    onActivate,
  });
  const tabBtn = rowLi.querySelector(".tab-item");
  if (!tabBtn) return rowLi;
  tabBtn.classList.add("tab-item--in-row");
  rowLi.removeChild(tabBtn);

  const unhide = document.createElement("button");
  unhide.type = "button";
  unhide.className = "btn unhide-tab-btn";
  unhide.textContent = "Unhide";
  unhide.title = "Show this tab in the strip (another tab will move to resting)";
  unhide.addEventListener("click", (e) => {
    e.stopPropagation();
    onUnhide?.(tab.id);
  });

  li.append(tabBtn, unhide);
  return li;
}

function renderPinned(wrapEl, pinned) {
  wrapEl.innerHTML = "";
  if (!pinned?.length) {
    wrapEl.hidden = true;
    return;
  }
  wrapEl.hidden = false;
  const label = document.createElement("p");
  label.className = "hint subtle";
  label.textContent = "Pinned (always visible in the strip)";
  const ul = document.createElement("ul");
  ul.className = "tab-list";
  ul.setAttribute("role", "list");
  for (const t of pinned) {
    const row = tabRow(t, {
      draggable: false,
      onActivate: (id) => send("ACTIVATE_TAB", { tabId: id }).then(() => refresh()),
    });
    const pill = document.createElement("span");
    pill.className = "pinned-pill";
    pill.textContent = "Pinned";
    row.querySelector(".tab-meta").appendChild(pill);
    ul.appendChild(row);
  }
  wrapEl.append(label, ul);
}

function render(state) {
  const pinnedWrap = $("#pinned-wrap");
  const visibleEl = $("#visible-slots");
  const hiddenEl = $("#hidden-list");
  const hiddenCount = $("#hidden-count");
  const statVis = $("#stat-visible");
  const statMax = $("#stat-max");

  const windowId = state.windowId;
  visibleEl.innerHTML = "";
  hiddenEl.innerHTML = "";

  const maxV = state.maxVisibleTabs ?? 4;
  statMax.textContent = String(maxV);
  const spMax = $("#sp-max-value");
  if (spMax) spMax.textContent = String(maxV);
  const visible = state.visible || [];
  const hidden = state.hidden || [];
  const pinned = state.pinned || [];

  hiddenCount.textContent = String(hidden.length);
  statVis.textContent = String(visible.length);

  renderPinned(pinnedWrap, pinned);

  for (const t of visible) {
    visibleEl.appendChild(
      tabRow(t, {
        draggable: false,
        slot: true,
        windowId,
        onActivate: (id) => send("ACTIVATE_TAB", { tabId: id }).then(() => refresh()),
      }),
    );
  }

  for (const t of hidden) {
    hiddenEl.appendChild(
      hiddenTabRow(t, {
        onActivate: (id) => send("ACTIVATE_TAB", { tabId: id }).then(() => refresh()),
        onUnhide: async (id) => {
          const wid = await getPanelWindowId();
          if (wid == null) {
            showToast("Could not detect browser window.");
            return;
          }
          const out = await send("UNHIDE_TAB", { windowId: wid, tabId: id });
          if (out?.ok) render(out);
          else showToast("Could not unhide tab.");
        },
      }),
    );
  }

  if (!hidden.length) {
    const empty = document.createElement("li");
    empty.className = "empty-row";
    empty.textContent = "Nothing resting — you are within your visible limit.";
    hiddenEl.appendChild(empty);
  }
}

async function syncYoutubeFocusToggle() {
  const el = $("#yt-focus-toggle");
  if (!el) return;
  const data = await chrome.storage.local.get(["youtubeFocusEnabled"]);
  el.checked = data.youtubeFocusEnabled === undefined ? true : Boolean(data.youtubeFocusEnabled);
}

function syncTabHideWarning() {
  const el = $("#tab-hide-unavailable");
  if (el) el.hidden = typeof chrome.tabs?.hide === "function";
}

async function refresh() {
  const windowId = await getPanelWindowId();
  if (windowId == null) {
    showToast("Could not detect browser window.");
    return;
  }
  const res = await send("GET_STATE", { windowId });
  if (res?.ok) render(res);
  else showToast(res?.reason === "no_window" ? "Could not load this window." : "Could not load tabs.");
  await syncYoutubeFocusToggle();
  syncTabHideWarning();
}

function sendToActiveTab(message) {
  return new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs?.[0]?.id;
      if (!tabId) {
        reject(new Error("no_active_tab"));
        return;
      }

      chrome.tabs.sendMessage(tabId, message, (response) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve(response);
      });
    });
  });
}

async function refreshArticleToolsButton() {
  const btn = $("#article-tools-toggle");
  if (!btn) return;

  btn.disabled = true;
  btn.setAttribute("aria-pressed", "false");
  btn.textContent = "Checking...";

  try {
    const status = await sendToActiveTab({ action: "get-ease-status" });
    const enabled = Boolean(status?.enabled);
    btn.disabled = false;
    btn.setAttribute("aria-pressed", String(enabled));
    btn.textContent = enabled ? "Disable on this page" : "Enable on this page";
  } catch {
    btn.disabled = true;
    btn.setAttribute("aria-pressed", "false");
    btn.textContent = "Unavailable on this page";
  }
}

$("#btn-refresh").addEventListener("click", async () => {
  const windowId = await getPanelWindowId();
  if (windowId == null) {
    showToast("Could not detect browser window.");
    return;
  }
  const res = await send("REFRESH_STATE", { windowId });
  if (res?.ok) {
    render(res);
    showToast("Updated.");
  } else showToast("Could not refresh.");
});

$("#btn-options").addEventListener("click", () => {
  send("OPEN_OPTIONS");
});

$("#yt-focus-toggle")?.addEventListener("change", async () => {
  const el = $("#yt-focus-toggle");
  if (!el) return;
  await chrome.storage.local.set({ youtubeFocusEnabled: el.checked });
});

$("#sp-max-minus")?.addEventListener("click", async () => {
  const windowId = await getPanelWindowId();
  if (windowId == null) return;
  const res = await send("GET_STATE", { windowId });
  if (!res?.ok) return;
  const cur = Number(res.maxVisibleTabs) || 4;
  const v = Math.max(1, cur - 1);
  const out = await send("SET_MAX_VISIBLE", { value: v });
  if (out?.ok) await refresh();
  else showToast("Could not update limit.");
});

$("#sp-max-plus")?.addEventListener("click", async () => {
  const windowId = await getPanelWindowId();
  if (windowId == null) return;
  const res = await send("GET_STATE", { windowId });
  if (!res?.ok) return;
  const cur = Number(res.maxVisibleTabs) || 4;
  const v = Math.min(20, cur + 1);
  const out = await send("SET_MAX_VISIBLE", { value: v });
  if (out?.ok) await refresh();
  else showToast("Could not update limit.");
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.youtubeFocusEnabled) return;
  syncYoutubeFocusToggle();
});

$("#rest-toggle").addEventListener("click", () => {
  const btn = $("#rest-toggle");
  const panel = $("#rest-panel");
  const open = btn.getAttribute("aria-expanded") === "true";
  btn.setAttribute("aria-expanded", String(!open));
  panel.hidden = open;
});

$("#article-tools-toggle")?.addEventListener("click", async () => {
  const btn = $("#article-tools-toggle");
  if (!btn || btn.disabled) return;

  btn.disabled = true;
  btn.textContent = "Working...";

  try {
    await sendToActiveTab({ action: "toggle-ease" });
    await refreshArticleToolsButton();
  } catch {
    btn.disabled = true;
    btn.setAttribute("aria-pressed", "false");
    btn.textContent = "Unavailable on this page";
  }
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "TABS_CHANGED") {
    refresh();
    refreshArticleToolsButton();
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    refresh();
    refreshArticleToolsButton();
  }
});

refresh();
refreshArticleToolsButton();
