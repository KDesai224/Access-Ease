const $ = (sel) => document.querySelector(sel);

function showToast(text) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = text;
  el.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.hidden = true; }, 2200);
}

// ── YouTube focus toggle ──────────────────────────────────────────────────
async function syncYoutubeFocusToggle() {
  const el = $("#yt-focus-toggle");
  if (!el) return;
  const data = await chrome.storage.local.get(["youtubeFocusEnabled"]);
  el.checked = data.youtubeFocusEnabled === undefined ? true : Boolean(data.youtubeFocusEnabled);
}

$("#yt-focus-toggle")?.addEventListener("change", async () => {
  const el = $("#yt-focus-toggle");
  if (!el) return;
  await chrome.storage.local.set({ youtubeFocusEnabled: el.checked });
  showToast(el.checked ? "YouTube focus on" : "YouTube focus off");
});

// ── Article tools toggle ──────────────────────────────────────────────────
function sendToActiveTab(message) {
  return new Promise((resolve, reject) => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tabId = tabs?.[0]?.id;
      if (!tabId) { reject(new Error("no_active_tab")); return; }
      chrome.tabs.sendMessage(tabId, message, (response) => {
        if (chrome.runtime.lastError) { reject(new Error(chrome.runtime.lastError.message)); return; }
        resolve(response);
      });
    });
  });
}

async function refreshArticleToolsButton() {
  const btn = $("#article-tools-toggle");
  if (!btn) return;
  btn.disabled = true;
  btn.textContent = "Checking...";
  try {
    const status = await sendToActiveTab({ action: "get-ease-status" });
    const enabled = Boolean(status?.enabled);
    btn.disabled = false;
    btn.setAttribute("aria-pressed", String(enabled));
    btn.textContent = enabled ? "Disable reading tools" : "Enable reading tools";
  } catch {
    btn.disabled = false;
    btn.textContent = "Enable reading tools";
    btn.setAttribute("aria-pressed", "false");
  }
}

$("#article-tools-toggle")?.addEventListener("click", async () => {
  const btn = $("#article-tools-toggle");
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.textContent = "Working...";
  try {
    await sendToActiveTab({ action: "toggle-ease" });
    await refreshArticleToolsButton();
  } catch {
    btn.disabled = false;
    btn.textContent = "Enable reading tools";
  }
});

// ── Dynamic → Static toggle ───────────────────────────────────────────────
async function refreshDynamicStaticButton() {
  const btn = $("#dynamic-static-toggle");
  if (!btn) return;
  try {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (!tab?.id) { btn.textContent = "🎭 Static view: Off"; return; }
    const isWeb = /^https?:/i.test(tab.url || "");
    if (!isWeb) {
      btn.setAttribute("aria-pressed", "false");
      btn.textContent = "🎭 Static view: Unsupported on this page";
        btn.style.color = "#243a5e";
      return;
    }
    const res = await chrome.tabs.sendMessage(tab.id, { action: "get-dynamic-static-status" });
    if (res?.blocked) {
      btn.setAttribute("aria-pressed", "false");
      btn.textContent = "🎭 Static view: Unavailable on this site";
      btn.style.color = "#243a5e";
      return;
    }
    const on = res?.enabled === true;
    btn.setAttribute("aria-pressed", String(on));
    btn.textContent = on ? "🎭 Static view: On — click to restore" : "🎭 Static view: Off";
    btn.style.color = on ? "#8fb6d8" : "";
  } catch {
    btn.textContent = "🎭 Static view: Off";
  }
}

$("#dynamic-static-toggle")?.addEventListener("click", async () => {
  const btn = $("#dynamic-static-toggle");
  if (!btn) return;
  btn.disabled = true;
  btn.textContent = "Applying...";
  try {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (!tab?.id) { showToast("No active tab found"); return; }
    const isWeb = /^https?:/i.test(tab.url || "");
    if (!isWeb) {
      showToast("Static view works on normal web pages only");
      btn.textContent = "🎭 Static view: Unsupported on this page";
      btn.style.color = "#243a5e";
      btn.setAttribute("aria-pressed", "false");
      return;
    }
    const res = await chrome.tabs.sendMessage(tab.id, { action: "toggle-dynamic-static" })
      .catch(() => null);
    if (res?.blocked) {
      showToast("Static view is disabled on this site");
      btn.textContent = "🎭 Static view: Unavailable on this site";
      btn.style.color = "#243a5e";
      btn.setAttribute("aria-pressed", "false");
      return;
    }
    if (res === null) {
      // Content script not ready — try injecting it first
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content/dynamic-static.js"]
      });
      const retry = await chrome.tabs.sendMessage(tab.id, { action: "toggle-dynamic-static" }).catch(() => null);
      if (retry?.blocked) {
        showToast("Static view is disabled on this site");
        btn.textContent = "🎭 Static view: Unavailable on this site";
        btn.style.color = "#243a5e";
        btn.setAttribute("aria-pressed", "false");
        return;
      }
    }
    await refreshDynamicStaticButton();
  } catch(e) {
    showToast("Reload the page first, then try again");
    btn.textContent = "🎭 Simplified view: Off";
  } finally {
    btn.disabled = false;
  }
});


// ── Help & setup ──────────────────────────────────────────────────────────
$("#btn-options")?.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "OPEN_OPTIONS" });
});

$("#btn-options-shortcut")?.addEventListener("click", () => {
  chrome.runtime.openOptionsPage?.();
});

// ── Init ──────────────────────────────────────────────────────────────────
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.youtubeFocusEnabled) return;
  syncYoutubeFocusToggle();
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    syncYoutubeFocusToggle();
    refreshArticleToolsButton();
    refreshDynamicStaticButton();
  }
});

syncYoutubeFocusToggle();
refreshArticleToolsButton();
refreshDynamicStaticButton();

// ── Tab management ────────────────────────────────────────────────────────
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
  const w = await chrome.windows.getCurrent();
  return w?.id ?? null;
}

function renderHiddenTabs(hidden) {
  const list = document.getElementById("hidden-list");
  const count = document.getElementById("hidden-count");
  const total = document.getElementById("stat-total");
  const hiddenStat = document.getElementById("stat-hidden");
  if (!list) return;

  list.innerHTML = "";
  if (count) count.textContent = String(hidden.length);
  if (hiddenStat) hiddenStat.textContent = String(hidden.length);

  if (!hidden.length) {
    const li = document.createElement("li");
    li.className = "empty-row";
    li.textContent = "No hidden tabs — all tabs are visible.";
    list.appendChild(li);
    return;
  }

  hidden.forEach(tab => {
    const li = document.createElement("li");
    li.style.cssText = "display:flex;align-items:center;gap:8px;padding:8px 4px;border-bottom:1px solid var(--border);cursor:pointer;";
    const img = document.createElement("img");
    img.src = tab.favIconUrl || "";
    img.width = 14;
    img.height = 14;
    img.style.cssText = "flex-shrink:0;border-radius:2px;";
    img.addEventListener("error", () => {
      img.style.display = "none";
    });

    const text = document.createElement("span");
    text.style.cssText =
      "flex:1;min-width:0;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
    text.textContent = tab.title || "Tab";

    const showBtn = document.createElement("button");
    showBtn.style.cssText =
      "flex-shrink:0;background:#0747a1;color:#ffffff;border:none;border-radius:8px;padding:4px 10px;font-size:13px;cursor:pointer;";
    showBtn.textContent = "Show";

    showBtn.addEventListener("mouseenter", () => {
      showBtn.style.background = "#90cbf9";
      showBtn.style.color = "#ffffff";
    });

    showBtn.addEventListener("mouseleave", () => {
      showBtn.style.background = "#0747a1";
      showBtn.style.color = "#ffffff";
    });

    showBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      const wid = await getWindowId();
      const res = await send("UNHIDE_TAB", { windowId: wid, tabId: tab.id });
      if (res?.ok) refreshTabs();
    });

    li.appendChild(img);
    li.appendChild(text);
    li.appendChild(showBtn);
    li.addEventListener("click", async () => {
      const wid = await getWindowId();
      await send("UNHIDE_TAB", { windowId: wid, tabId: tab.id });
      refreshTabs();
    });
    list.appendChild(li);
  });
}

async function refreshTabs() {
  const wid = await getWindowId();
  if (!wid) return;
  const res = await send("GET_STATE", { windowId: wid });
  if (!res?.ok) return;
  const hidden = res.hidden || [];
  const visible = res.visible || [];
  const pinned = res.pinned || [];
  renderHiddenTabs(hidden);
  const total = document.getElementById("stat-total");
  if (total) total.textContent = String(hidden.length + visible.length + pinned.length);
  const maxEl = document.getElementById("sp-max-value");
  if (maxEl) maxEl.textContent = String(res.maxVisibleTabs ?? 3);
}

document.getElementById("sp-max-minus")?.addEventListener("click", async () => {
  const wid = await getWindowId();
  const res = await send("GET_STATE", { windowId: wid });
  if (!res?.ok) return;
  const cur = Number(res.maxVisibleTabs) || 3;
  await send("SET_MAX_VISIBLE", { value: Math.max(1, cur - 1) });
  refreshTabs();
});

document.getElementById("sp-max-plus")?.addEventListener("click", async () => {
  const wid = await getWindowId();
  const res = await send("GET_STATE", { windowId: wid });
  if (!res?.ok) return;
  const cur = Number(res.maxVisibleTabs) || 3;
  await send("SET_MAX_VISIBLE", { value: Math.min(10, cur + 1) });
  refreshTabs();
});

document.getElementById("btn-refresh")?.addEventListener("click", () => refreshTabs());

document.getElementById("rest-toggle")?.addEventListener("click", () => {
  const btn = document.getElementById("rest-toggle");
  const panel = document.getElementById("rest-panel");
  if (!btn || !panel) return;
  const open = btn.getAttribute("aria-expanded") === "true";
  btn.setAttribute("aria-expanded", String(!open));
  panel.hidden = open;
});

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "TABS_CHANGED") refreshTabs();
});

refreshTabs();

// ── Social block toggle ───────────────────────────────────────────────────
async function syncSocialBlockToggle() {
  const el = document.getElementById("social-block-toggle");
  if (!el) return;
  const data = await chrome.storage.local.get(["socialBlockEnabled"]);
  el.checked = data.socialBlockEnabled !== false; // default on
}

document.getElementById("social-block-toggle")?.addEventListener("change", async () => {
  const el = document.getElementById("social-block-toggle");
  if (!el) return;
  await chrome.storage.local.set({ socialBlockEnabled: el.checked });
  showToast(el.checked ? "Social media blocked" : "Social media unblocked");
});

syncSocialBlockToggle();
