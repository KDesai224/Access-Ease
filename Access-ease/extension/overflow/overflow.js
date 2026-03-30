const listEl = document.getElementById("hidden-list");
const hintEl = document.getElementById("hint");

function send(type, payload = {}) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type, ...payload }, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, reason: chrome.runtime.lastError.message });
        return;
      }
      resolve(response ?? { ok: false });
    });
  });
}

async function getWindowId() {
  const win = await chrome.windows.getCurrent();
  return win?.id ?? null;
}

function renderEmpty(message) {
  listEl.innerHTML = "";
  const li = document.createElement("li");
  li.className = "empty";
  li.textContent = message;
  listEl.appendChild(li);
}

async function restoreTab(windowId, tabId) {
  await send("UNHIDE_TAB", { windowId, tabId });
  await refresh();
}

function renderTabs(windowId, hidden) {
  listEl.innerHTML = "";
  if (!hidden.length) {
    renderEmpty("No hidden tabs right now.");
    return;
  }
  hidden.forEach((tab) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "item";
    const img = document.createElement("img");
    img.className = "fav";
    img.src = tab.favIconUrl || "";
    img.alt = "";
    img.addEventListener("error", () => {
      img.style.display = "none";
    });

    const meta = document.createElement("div");
    meta.className = "meta";

    const title = document.createElement("div");
    title.className = "title";
    title.textContent = tab.title || "Untitled tab";

    const sub = document.createElement("div");
    sub.className = "sub";
    sub.textContent = tab.url || "";

    meta.appendChild(title);
    meta.appendChild(sub);

    const restore = document.createElement("span");
    restore.className = "btn restore";
    restore.textContent = "Restore";

    btn.appendChild(img);
    btn.appendChild(meta);
    btn.appendChild(restore);
    btn.addEventListener("click", () => restoreTab(windowId, tab.id));
    li.appendChild(btn);
    listEl.appendChild(li);
  });
}

async function refresh() {
  const windowId = await getWindowId();
  if (windowId == null) {
    renderEmpty("Could not find a browser window.");
    return;
  }
  const state = await send("GET_STATE", { windowId });
  if (!state?.ok) {
    renderEmpty("Could not load hidden tabs.");
    return;
  }
  const hidden = Array.isArray(state.hidden) ? state.hidden : [];
  document.title = hidden.length ? `Hidden Tabs (${hidden.length})` : "Hidden Tabs";
  hintEl.textContent = hidden.length
    ? "Pick a tab to restore. One visible tab will be swapped into hiding."
    : "No hidden tabs right now.";
  renderTabs(windowId, hidden);
}

document.getElementById("refresh")?.addEventListener("click", refresh);

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "TABS_CHANGED") refresh();
});

refresh();
