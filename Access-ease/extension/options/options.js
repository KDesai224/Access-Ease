const $ = (sel) => document.querySelector(sel);

function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

async function load() {
  const data = await chrome.storage.local.get([
    "maxVisibleTabs",
    "apiBaseUrl",
    "syncEnabled",
    "deviceId",
    "claudeApiKey",
    "youtubeFocusEnabled",
  ]);
  const max = clamp(Number(data.maxVisibleTabs) || 4, 1, 20);
  $("#max-tabs").value = String(max);
  $("#api-url").value = data.apiBaseUrl || "http://127.0.0.1:3847";
  $("#sync-enabled").checked = Boolean(data.syncEnabled);
  let deviceId = data.deviceId;
  if (!deviceId) {
    deviceId = crypto.randomUUID();
    await chrome.storage.local.set({ deviceId });
  }
  $("#device-id").textContent = deviceId;
  $("#claude-api-key").value = data.claudeApiKey || "";
  if ($("#youtube-focus-enabled")) {
    $("#youtube-focus-enabled").checked =
      data.youtubeFocusEnabled === undefined ? true : Boolean(data.youtubeFocusEnabled);
  }
}

function setStatus(text) {
  $("#sync-status").textContent = text;
}

$("#minus").addEventListener("click", async () => {
  const input = $("#max-tabs");
  const v = clamp(Number(input.value) - 1, 1, 20);
  input.value = String(v);
  await chrome.storage.local.set({ maxVisibleTabs: v });
});

$("#plus").addEventListener("click", async () => {
  const input = $("#max-tabs");
  const v = clamp(Number(input.value) + 1, 1, 20);
  input.value = String(v);
  await chrome.storage.local.set({ maxVisibleTabs: v });
});

$("#max-tabs").addEventListener("change", async () => {
  const v = clamp(Math.round(Number($("#max-tabs").value)), 1, 20);
  $("#max-tabs").value = String(v);
  await chrome.storage.local.set({ maxVisibleTabs: v });
});

$("#sync-enabled").addEventListener("change", async () => {
  await chrome.storage.local.set({ syncEnabled: $("#sync-enabled").checked });
});

$("#api-url").addEventListener("change", async () => {
  let u = $("#api-url").value.trim();
  if (u.endsWith("/")) u = u.slice(0, -1);
  await chrome.storage.local.set({ apiBaseUrl: u || "http://127.0.0.1:3847" });
});

$("#claude-api-key").addEventListener("change", async () => {
  const v = $("#claude-api-key").value.trim();
  await chrome.storage.local.set({ claudeApiKey: v });
});

$("#youtube-focus-enabled")?.addEventListener("change", async () => {
  await chrome.storage.local.set({ youtubeFocusEnabled: $("#youtube-focus-enabled").checked });
});

$("#push-remote").addEventListener("click", async () => {
  const sync = $("#sync-enabled").checked;
  const base = $("#api-url").value.trim().replace(/\/$/, "") || "http://127.0.0.1:3847";
  const deviceId = $("#device-id").textContent;
  const maxVisibleTabs = clamp(Math.round(Number($("#max-tabs").value)), 1, 20);
  if (!sync) {
    setStatus("Turn on API sync first.");
    return;
  }
  try {
    const res = await fetch(`${base}/api/v1/settings/${deviceId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ maxVisibleTabs, updatedAt: Date.now() }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    setStatus("Saved to API.");
  } catch (e) {
    setStatus(`Could not reach API (${String(e.message)}).`);
  }
});

$("#pull-remote").addEventListener("click", async () => {
  const sync = $("#sync-enabled").checked;
  const base = $("#api-url").value.trim().replace(/\/$/, "") || "http://127.0.0.1:3847";
  const deviceId = $("#device-id").textContent;
  if (!sync) {
    setStatus("Turn on API sync first.");
    return;
  }
  try {
    const res = await fetch(`${base}/api/v1/settings/${deviceId}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data?.maxVisibleTabs) {
      const v = clamp(Number(data.maxVisibleTabs), 1, 20);
      $("#max-tabs").value = String(v);
      await chrome.storage.local.set({ maxVisibleTabs: v });
    }
    setStatus("Loaded from API.");
  } catch (e) {
    setStatus(`Could not load (${String(e.message)}).`);
  }
});

load();
