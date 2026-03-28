(() => {
  const STYLE_ID = "ae-blur-yt-style";
  const TOGGLE_ID = "ae-yt-sidebar-eye";
  const MODAL_UNBLUR_ID = "ae-blur-yt-modal";
  const MODAL_NAV_ID = "ae-yt-nav-guard-modal";
  const MODAL_FRUSTRATION_ID = "ae-yt-frustration-modal";
  const BLUR_ROOT_CLASS = "ae-yt-focus-blurred";

  const COMPLETION_RATIO = 0.92;
  const FR_SEGMENT_SEC = 20;
  const FR_REWIND_DELTA = 2;
  const FR_TRIGGER_COUNT = 3;

  let youtubeFocusEnabled = true;
  let isBlurred = true;
  let observer = null;
  let debounceTimer = null;
  let positionRaf = null;
  let lastKnownTime = 0;
  let rewindBucketCounts = new Map();
  let frustrationFiredBuckets = new Set();
  let frustrationPollTimer = null;
  let pendingNavHref = null;
  let navGuardAttached = false;

  const BLUR_CSS = `
    .${BLUR_ROOT_CLASS} #secondary {
      filter: blur(10px) !important;
      transition: filter 0.35s ease;
    }
  `;

  function isWatchPage() {
    return /:\/\/www\.youtube\.com\/watch/.test(location.href);
  }

  function getVideoIdFromUrl() {
    return new URLSearchParams(window.location.search).get("v") || "";
  }

  function findPlayer() {
    try {
      const el = document.querySelector("#movie_player, .html5-video-player");
      if (el && typeof el.getCurrentTime === "function") return el;
    } catch {
      /* ignore */
    }
    return null;
  }

  function getPlayerState() {
    const p = findPlayer();
    if (!p) return { currentTime: 0, duration: 0, videoId: getVideoIdFromUrl() };
    const vd = p.getVideoData?.() || {};
    return {
      currentTime: p.getCurrentTime?.() ?? 0,
      duration: p.getDuration?.() ?? 0,
      videoId: vd.video_id || getVideoIdFromUrl(),
    };
  }

  function isVideoNotFinished() {
    const { currentTime, duration } = getPlayerState();
    if (!duration || duration <= 0) return true;
    return currentTime / duration < COMPLETION_RATIO;
  }

  function loadYoutubeFocusEnabled() {
    return new Promise((resolve) => {
      chrome.storage.local.get(["youtubeFocusEnabled"], (data) => {
        youtubeFocusEnabled =
          data.youtubeFocusEnabled === undefined ? true : Boolean(data.youtubeFocusEnabled);
        resolve(youtubeFocusEnabled);
      });
    });
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      ${BLUR_CSS}

      #${TOGGLE_ID} {
        position: fixed;
        z-index: 2147483645;
        width: 48px;
        height: 48px;
        border: none;
        border-radius: 999px;
        background: #2f6f5e;
        color: #fff;
        font: 700 22px/1 system-ui, -apple-system, Segoe UI, sans-serif;
        display: none;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        pointer-events: all;
        box-shadow: 0 8px 22px rgba(0, 0, 0, 0.28);
      }

      #${TOGGLE_ID}.ae-yt-eye-visible {
        display: inline-flex;
      }

      #${TOGGLE_ID}:focus-visible {
        outline: 3px solid #8fdcc0;
        outline-offset: 2px;
      }

      .ae-yt-modal-overlay {
        position: fixed;
        inset: 0;
        z-index: 2147483646;
        background: rgba(0, 0, 0, 0.45);
        display: grid;
        place-items: center;
      }

      .ae-yt-modal-overlay[hidden] { display: none !important; }

      .ae-yt-dialog {
        width: min(440px, calc(100vw - 24px));
        max-height: min(85vh, 560px);
        overflow-y: auto;
        border-radius: 16px;
        border: 1px solid #2d3d36;
        background: #121816;
        color: #e8f0ec;
        padding: 16px;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35);
      }

      .ae-yt-dialog h3 {
        margin: 0 0 10px;
        font: 700 1.05rem/1.3 system-ui, sans-serif;
      }

      .ae-yt-dialog p {
        margin: 0 0 12px;
        font: 500 0.92rem/1.45 system-ui, sans-serif;
      }

      .ae-yt-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 10px;
        margin-top: 14px;
      }

      .ae-yt-btn {
        min-height: 40px;
        border-radius: 10px;
        border: 1px solid transparent;
        padding: 0 14px;
        cursor: pointer;
        font: 600 0.9rem/1 system-ui, sans-serif;
      }

      .ae-yt-btn-secondary {
        background: transparent;
        border-color: #2d3d36;
        color: #e8f0ec;
      }

      .ae-yt-btn-primary {
        background: #2f6f5e;
        color: #fff;
      }

      .ae-yt-rec-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .ae-yt-rec-list a {
        display: block;
        padding: 10px 12px;
        border-radius: 10px;
        background: #1a2420;
        border: 1px solid #2d3d36;
        color: #b8e6d4;
        text-decoration: none;
        font-size: 0.88rem;
      }

      .ae-yt-rec-list a:hover {
        border-color: #5a9e8c;
      }

      .ae-yt-summary-note {
        font-size: 0.82rem;
        color: #9fb5aa;
        margin-top: 10px;
        white-space: pre-wrap;
      }
    `;
    document.documentElement.appendChild(style);
  }

  function positionEyeOnSidebar() {
    const btn = document.getElementById(TOGGLE_ID);
    const secondary = document.querySelector("#secondary");
    if (!btn || !secondary) return;
    const r = secondary.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) {
      btn.style.top = "120px";
      btn.style.right = "16px";
      return;
    }
    const top = Math.min(
      Math.max(72, r.top + 10),
      window.innerHeight - 56,
    );
    btn.style.top = `${top}px`;
    btn.style.right = `${Math.max(8, window.innerWidth - r.right + 10)}px`;
  }

  function schedulePositionEye() {
    if (positionRaf) cancelAnimationFrame(positionRaf);
    positionRaf = requestAnimationFrame(() => {
      positionRaf = null;
      positionEyeOnSidebar();
    });
  }

  function applyBlurState() {
    const active =
      youtubeFocusEnabled && isWatchPage() && isBlurred;
    document.documentElement.classList.toggle(BLUR_ROOT_CLASS, active);
    const btn = document.getElementById(TOGGLE_ID);
    if (btn) {
      btn.classList.toggle("ae-yt-eye-visible", youtubeFocusEnabled && isWatchPage());
      btn.textContent = isBlurred ? "👁" : "🙈";
      btn.title = isBlurred
        ? "Show sidebar (recommendations)"
        : "Blur sidebar for focus";
      btn.setAttribute("aria-label", btn.title);
      schedulePositionEye();
    }
  }

  function ensureToggle() {
    let btn = document.getElementById(TOGGLE_ID);
    if (btn) return btn;
    btn = document.createElement("button");
    btn.id = TOGGLE_ID;
    btn.type = "button";
    btn.addEventListener("click", onToggleClick);
    document.body.appendChild(btn);
    window.addEventListener("resize", schedulePositionEye);
    window.addEventListener("scroll", schedulePositionEye, true);
    return btn;
  }

  function ensureUnblurModal() {
    let modal = document.getElementById(MODAL_UNBLUR_ID);
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = MODAL_UNBLUR_ID;
    modal.className = "ae-yt-modal-overlay";
    modal.hidden = true;
    modal.innerHTML = `
      <div class="ae-yt-dialog" role="dialog" aria-modal="true" aria-labelledby="ae-unblur-title">
        <h3 id="ae-unblur-title">Show recommendations?</h3>
        <p>The sidebar can pull attention. Open it only if you need it.</p>
        <div class="ae-yt-actions">
          <button type="button" class="ae-yt-btn ae-yt-btn-secondary" data-ae="stay">Keep blurred</button>
          <button type="button" class="ae-yt-btn ae-yt-btn-primary" data-ae="show">Show sidebar</button>
        </div>
      </div>
    `;
    modal.querySelector('[data-ae="stay"]').addEventListener("click", () => {
      modal.hidden = true;
      isBlurred = true;
      applyBlurState();
    });
    modal.querySelector('[data-ae="show"]').addEventListener("click", () => {
      modal.hidden = true;
      isBlurred = false;
      applyBlurState();
    });
    document.body.appendChild(modal);
    return modal;
  }

  function ensureNavModal() {
    let modal = document.getElementById(MODAL_NAV_ID);
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = MODAL_NAV_ID;
    modal.className = "ae-yt-modal-overlay";
    modal.hidden = true;
    modal.innerHTML = `
      <div class="ae-yt-dialog" role="dialog" aria-modal="true" aria-labelledby="ae-nav-title">
        <h3 id="ae-nav-title">Switch videos?</h3>
        <p>You have not finished this video yet. Do you still want to leave with your current progress saved?</p>
        <div class="ae-yt-actions">
          <button type="button" class="ae-yt-btn ae-yt-btn-secondary" data-ae="stay">Stay here</button>
          <button type="button" class="ae-yt-btn ae-yt-btn-primary" data-ae="go">Switch video</button>
        </div>
      </div>
    `;
    modal.querySelector('[data-ae="stay"]').addEventListener("click", () => {
      modal.hidden = true;
      pendingNavHref = null;
    });
    modal.querySelector('[data-ae="go"]').addEventListener("click", () => {
      modal.hidden = true;
      const href = pendingNavHref;
      pendingNavHref = null;
      if (href) window.location.assign(href);
    });
    document.body.appendChild(modal);
    return modal;
  }

  function findWatchLinkFromTarget(target) {
    let n = target;
    while (n && n !== document.documentElement) {
      if (n.nodeType === Node.ELEMENT_NODE) {
        if (
          n.id === TOGGLE_ID ||
          n.closest(`#${MODAL_UNBLUR_ID}, #${MODAL_NAV_ID}, #${MODAL_FRUSTRATION_ID}`) ||
          n.closest("#whereami-widget")
        ) {
          return null;
        }
      }
      if (n.tagName === "A" && n.href) {
        try {
          const u = new URL(n.href);
          if (u.hostname.replace(/^www\./, "") === "youtube.com" && u.pathname === "/watch") {
            const v = u.searchParams.get("v");
            if (v) return { href: n.href, videoId: v };
          }
        } catch {
          /* ignore */
        }
      }
      n = n.parentElement;
    }
    return null;
  }

  function onDocumentClickCapture(e) {
    if (!youtubeFocusEnabled || !isWatchPage()) return;
    if (isBlurred || !isVideoNotFinished()) return;
    const el = e.target instanceof Element ? e.target : e.target.parentElement;
    if (!el?.closest("#secondary, #related")) return;
    const link = findWatchLinkFromTarget(e.target);
    if (!link) return;
    const current = getPlayerState().videoId || getVideoIdFromUrl();
    if (!link.videoId || link.videoId === current) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    pendingNavHref = link.href;
    ensureNavModal().hidden = false;
  }

  function attachNavGuard() {
    if (navGuardAttached) return;
    document.addEventListener("click", onDocumentClickCapture, true);
    navGuardAttached = true;
  }

  function detachNavGuard() {
    if (!navGuardAttached) return;
    document.removeEventListener("click", onDocumentClickCapture, true);
    navGuardAttached = false;
  }

  function parseDurationSeconds(text) {
    if (!text) return Infinity;
    const t = text.trim();
    const parts = t.split(":").map((x) => Number(x));
    if (parts.some((n) => Number.isNaN(n))) return Infinity;
    if (parts.length === 1) return parts[0];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return Infinity;
  }

  function collectShortRecommendations(limit) {
    const nodes = document.querySelectorAll(
      "ytd-compact-video-renderer, ytd-video-renderer",
    );
    const out = [];
    const seen = new Set();
    for (const node of nodes) {
      const a = node.querySelector('a[href*="/watch?v="]');
      if (!a || !a.href) continue;
      let vid = "";
      try {
        vid = new URL(a.href).searchParams.get("v") || "";
      } catch {
        continue;
      }
      if (!vid || seen.has(vid)) continue;
      const titleEl =
        node.querySelector("#video-title") ||
        node.querySelector("a#video-title") ||
        node.querySelector("span#video-title");
      const title = (titleEl?.textContent || "Suggested video").trim();
      const durEl = node.querySelector("ytd-thumbnail-overlay-time-status-renderer, .ytd-thumbnail-overlay-time-status-renderer");
      const durText = durEl?.textContent || "";
      const seconds = parseDurationSeconds(durText);
      seen.add(vid);
      out.push({ href: a.href, title, seconds });
    }
    out.sort((x, y) => x.seconds - y.seconds);
    return out.slice(0, limit);
  }

  async function fetchSegmentSummary(apiKey, videoTitle, startS, endS) {
    const prompt = `The viewer is stuck rewinding an educational YouTube segment (about ${Math.round(startS)}s–${Math.round(endS)}s) titled "${videoTitle}". In 2–3 short sentences: validate that frustration is normal, encourage a tiny break or slower pace, and give a plain-language guess of what that part of a video like this usually explains. No bullet points. Warm tone.`;
    if (apiKey.startsWith("sk-ant-")) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 220,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (!res.ok) throw new Error("summary api");
      const data = await res.json();
      return data.content?.[0]?.text?.trim() || "";
    }
    if (apiKey.startsWith("sk-or-")) {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "anthropic/claude-sonnet-4",
          max_tokens: 220,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (!res.ok) throw new Error("summary api");
      const data = await res.json();
      return data.choices?.[0]?.message?.content?.trim() || "";
    }
    return "";
  }

  function showFrustrationModal(bucketStart, recs, summaryText) {
    let modal = document.getElementById(MODAL_FRUSTRATION_ID);
    if (!modal) {
      modal = document.createElement("div");
      modal.id = MODAL_FRUSTRATION_ID;
      modal.className = "ae-yt-modal-overlay";
      document.body.appendChild(modal);
    }
    const recHtml =
      recs.length > 0
        ? `<ul class="ae-yt-rec-list">${recs
            .map(
              (r) =>
                `<li><a href="${r.href.replace(/"/g, "&quot;")}" target="_blank" rel="noopener">${(r.title || "Video").replace(/</g, "&lt;")}</a></li>`,
            )
            .join("")}</ul>`
        : "<p>No shorter suggestions found in the sidebar — a quick walk might help reset focus.</p>";
    const sumHtml = summaryText
      ? `<p class="ae-yt-summary-note">${summaryText.replace(/</g, "&lt;")}</p>`
      : "";
    modal.innerHTML = `
      <div class="ae-yt-dialog" role="dialog" aria-modal="true" aria-labelledby="ae-fr-title">
        <h3 id="ae-fr-title">That loop felt rough</h3>
        <p>Rewinding the same moment again and again is frustrating — your brain is asking for clarity, not failure. Pause here. Try a shorter take on the idea, or read the gist below.</p>
        <p style="font-weight:600;margin-bottom:6px">Shorter videos on similar ideas</p>
        ${recHtml}
        ${sumHtml}
        <div class="ae-yt-actions">
          <button type="button" class="ae-yt-btn ae-yt-btn-primary" data-ae="ok">Okay, I’m ready</button>
        </div>
      </div>
    `;
    modal.hidden = false;
    modal.querySelector('[data-ae="ok"]').addEventListener("click", () => {
      modal.hidden = true;
    });
  }

  async function onFrustrationTrigger(bucketStart) {
    const p = findPlayer();
    p?.pauseVideo?.();
    const { videoId } = getPlayerState();
    const title =
      (p?.getVideoData?.() && p.getVideoData().title) || document.title.replace(" - YouTube", "");
    const recs = collectShortRecommendations(5).filter((r) => {
      try {
        const u = new URL(r.href);
        return u.searchParams.get("v") !== videoId;
      } catch {
        return true;
      }
    }).slice(0, 3);

    let summaryText = "";
    try {
      const { claudeApiKey } = await chrome.storage.local.get(["claudeApiKey"]);
      if (claudeApiKey && String(claudeApiKey).length > 10) {
        summaryText = await fetchSegmentSummary(
          String(claudeApiKey),
          title,
          bucketStart,
          bucketStart + FR_SEGMENT_SEC,
        );
      }
    } catch {
      /* optional */
    }
    showFrustrationModal(bucketStart, recs, summaryText);
  }

  function resetFrustrationState() {
    lastKnownTime = 0;
    rewindBucketCounts = new Map();
    frustrationFiredBuckets = new Set();
    if (frustrationPollTimer) {
      clearInterval(frustrationPollTimer);
      frustrationPollTimer = null;
    }
  }

  function startFrustrationWatcher() {
    resetFrustrationState();
    if (!youtubeFocusEnabled || !isWatchPage()) return;
    frustrationPollTimer = window.setInterval(() => {
      const p = findPlayer();
      if (!p || typeof p.getCurrentTime !== "function") return;
      const t = p.getCurrentTime();
      if (t < lastKnownTime - FR_REWIND_DELTA) {
        const bucket = Math.floor(t / FR_SEGMENT_SEC) * FR_SEGMENT_SEC;
        const key = String(bucket);
        const next = (rewindBucketCounts.get(key) || 0) + 1;
        rewindBucketCounts.set(key, next);
        if (next >= FR_TRIGGER_COUNT && !frustrationFiredBuckets.has(key)) {
          frustrationFiredBuckets.add(key);
          void onFrustrationTrigger(bucket);
        }
      }
      lastKnownTime = t;
    }, 400);
  }

  function onToggleClick() {
    if (!isWatchPage()) return;
    if (!isBlurred) {
      isBlurred = true;
      applyBlurState();
      return;
    }
    ensureUnblurModal().hidden = false;
  }

  function cleanupUi() {
    document.getElementById(TOGGLE_ID)?.remove();
    document.getElementById(MODAL_UNBLUR_ID)?.remove();
    document.getElementById(MODAL_NAV_ID)?.remove();
    document.getElementById(MODAL_FRUSTRATION_ID)?.remove();
    window.removeEventListener("resize", schedulePositionEye);
    window.removeEventListener("scroll", schedulePositionEye, true);
    detachNavGuard();
    resetFrustrationState();
  }

  function reconnectObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    const secondary = document.querySelector("#secondary");
    const related = document.querySelector("#related");
    if (!secondary && !related) return;

    const callback = (mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (!node.closest("#secondary, #related")) continue;
          clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            applyBlurState();
            schedulePositionEye();
          }, 300);
          return;
        }
      }
    };

    observer = new MutationObserver(callback);
    if (secondary) observer.observe(secondary, { childList: true, subtree: true });
    if (related && related !== secondary)
      observer.observe(related, { childList: true, subtree: true });
  }

  async function setupForPage() {
    cleanupUi();
    await loadYoutubeFocusEnabled();
    if (!isWatchPage()) {
      document.documentElement.classList.remove(BLUR_ROOT_CLASS);
      if (observer) observer.disconnect();
      observer = null;
      return;
    }
    if (!youtubeFocusEnabled) {
      document.documentElement.classList.remove(BLUR_ROOT_CLASS);
      if (observer) observer.disconnect();
      observer = null;
      return;
    }

    injectStyles();
    isBlurred = true;
    ensureToggle();
    ensureUnblurModal();
    ensureNavModal();
    applyBlurState();
    reconnectObserver();
    attachNavGuard();
    startFrustrationWatcher();
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.youtubeFocusEnabled) return;
    youtubeFocusEnabled = Boolean(changes.youtubeFocusEnabled.newValue);
    void setupForPage();
  });

  window.addEventListener("yt-navigate-finish", () => {
    pendingNavHref = null;
    const navModal = document.getElementById(MODAL_NAV_ID);
    if (navModal) navModal.hidden = true;
    reconnectObserver();
    resetFrustrationState();
    void setupForPage();
  });

  void setupForPage();
})();
