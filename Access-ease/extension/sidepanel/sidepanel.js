const $ = (sel) => document.querySelector(sel);

function send(type, payload = {}) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type, ...payload }, resolve);
  });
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

  if (slot && windowId != null) {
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
      const res = await send("SWAP_TABS", {
        windowId,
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

  statMax.textContent = String(state.maxVisibleTabs ?? 4);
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
      tabRow(t, {
        draggable: true,
        onActivate: (id) => send("ACTIVATE_TAB", { tabId: id }).then(() => refresh()),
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

async function refresh() {
  const res = await send("GET_STATE");
  if (res?.ok) render(res);
  else showToast("Could not load tabs.");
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
  const res = await send("REFRESH_STATE");
  if (res?.ok) {
    render(res);
    showToast("Updated.");
  }
});

$("#btn-options").addEventListener("click", () => {
  send("OPEN_OPTIONS");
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
