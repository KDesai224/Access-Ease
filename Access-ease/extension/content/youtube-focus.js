(() => {
  const STYLE_ID = "ae-blur-yt-style-v4";
  const TOGGLE_ID = "ae-yt-sidebar-eye";
  const MODAL_UNBLUR_ID = "ae-blur-yt-modal";
  const MODAL_NAV_ID = "ae-yt-nav-guard-modal";
  const MODAL_FRUSTRATION_ID = "ae-yt-frustration-modal";
  const BLUR_ROOT_CLASS = "ae-yt-focus-blurred";

  const COMPLETION_RATIO = 0.92;
  const FR_SEGMENT_SEC = 20;
  const FR_REWIND_DELTA = 1;
  const FR_TRIGGER_REWINDS = 4;
  const YT_PLAYING = 1;

  const EYE_OPEN_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden="true"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>`;
  const EYE_OFF_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><path d="M1 1l22 22"/></svg>`;

  const FRUSTRATION_FALLBACK_SUMMARY =
    "It is completely normal to need a few passes on a dense moment. Try jotting one question you are stuck on, watch at 0.75× speed for this section, or take a two-minute break and come back — your attention is not the problem.";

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
    const h = location.hostname.toLowerCase();
    if (h.startsWith("music.")) return false;
    const onYt =
      h === "youtube.com" || h === "www.youtube.com" || h === "m.youtube.com";
    return onYt && location.pathname.startsWith("/watch");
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
    for (const id of ["ae-blur-yt-style", "ae-blur-yt-style-v2", "ae-blur-yt-style-v3"]) {
      document.getElementById(id)?.remove();
    }
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      ${BLUR_CSS}

      #${TOGGLE_ID} {
        position: fixed;
        z-index: 2147483645;
        width: 56px;
        height: 56px;
        border: none;
        border-radius: 999px;
        background: linear-gradient(160deg, #8fb6d8 0%, #5f86a6 55%, #243a5e 100%);
        color: #cfe3f1;
        display: none;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        pointer-events: all;
        box-shadow:
          0 8px 22px rgba(36, 58, 94, 0.35),
          0 0 0 1px rgba(207, 227, 241, 0.12) inset;
      }

      #${TOGGLE_ID}.ae-yt-eye-visible {
        display: inline-flex;
      }

      #${TOGGLE_ID}:focus-visible {
        outline: 3px solid #8fb6d8;
        outline-offset: 3px;
      }

      #${TOGGLE_ID}.ae-yt-eye-unblurred {
        background: linear-gradient(160deg, #5f86a6 0%, #243a5e 100%);
        box-shadow: 0 8px 22px rgba(36, 58, 94, 0.28);
      }

      .ae-yt-modal-overlay {
        position: fixed;
        inset: 0;
        z-index: 2147483646;
        background: rgba(36, 58, 94, 0.45);
        display: grid;
        place-items: center;
      }

      .ae-yt-modal-overlay[hidden] { display: none !important; }

      .ae-yt-dialog {
        width: min(440px, calc(100vw - 24px));
        max-height: min(85vh, 560px);
        overflow-y: auto;
        border-radius: 16px;
        border: 1px solid #5f86a6;
        background: #243a5e;
        color: #cfe3f1;
        padding: 18px;
        box-shadow: 0 16px 40px rgba(36, 58, 94, 0.35);
        font-size: 1.0625rem;
        line-height: 1.5;
      }

      .ae-yt-dialog.ae-yt-dialog--prominent {
        width: min(520px, calc(100vw - 20px));
        padding: 24px;
        border-radius: 18px;
        font-size: 1.0625rem;
      }

      .ae-yt-dialog h3 {
        margin: 0 0 12px;
        font: 700 1.5rem/1.2 "Courier New", Courier, monospace;
      }

      .ae-yt-dialog.ae-yt-dialog--prominent h3 {
        font-size: 1.5rem;
        margin-bottom: 16px;
      }

      .ae-yt-dialog p {
        margin: 0 0 14px;
        font: 600 1.15rem/1.65 "Courier New", Courier, monospace;
      }

      .ae-yt-dialog.ae-yt-dialog--prominent p {
        font-size: 1.0625rem;
        line-height: 1.58;
      }

      .ae-yt-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 10px;
        margin-top: 14px;
      }

      .ae-yt-btn {
        min-height: 44px;
        border-radius: 10px;
        border: 1px solid transparent;
        padding: 0 16px;
        cursor: pointer;
        font: 700 1.15rem/1 "Courier New", Courier, monospace;
      }

      .ae-yt-dialog--prominent .ae-yt-btn {
        min-height: 48px;
        padding: 0 22px;
        font-size: 1.0625rem;
      }

      .ae-yt-btn-secondary {
        background: transparent;
        border-color: #5f86a6;
        color: #cfe3f1;
      }

      .ae-yt-btn-primary {
        background: #243a5e;
        color: #cfe3f1;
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
        background: #cfe3f1;
        border: 1px solid #5f86a6;
        color: #243a5e;
        text-decoration: none;
        font-size: 1rem;
      }

      .ae-yt-rec-list a:hover {
        border-color: #8fb6d8;
      }

      .ae-yt-dialog--prominent .ae-yt-rec-list a {
        font-size: 1.0625rem;
        padding: 14px 16px;
      }

      .ae-yt-summary-note {
        font-size: 1rem;
        color: #cfe3f1;
        margin-top: 10px;
        white-space: pre-wrap;
      }

      .ae-yt-dialog--prominent .ae-yt-summary-note {
        font-size: 1.0625rem;
        line-height: 1.58;
        color: #cfe3f1;
      }
    `;
    document.documentElement.appendChild(style);
  }

  function positionEyeOnSidebar() {
    const btn = document.getElementById(TOGGLE_ID);
    const secondary = document.querySelector("#secondary");
    if (!btn || !secondary) return;
    const r = secondary.getBoundingClientRect();
    const visTop = Math.max(r.top, 0);
    const visBottom = Math.min(r.bottom, window.innerHeight);
    const visLeft = Math.max(r.left, 0);
    const visRight = Math.min(r.right, window.innerWidth);
    const cx = (visLeft + visRight) / 2;
    const cy = (visTop + visBottom) / 2;
    if (r.width < 40 || visBottom - visTop < 40) {
      btn.style.left = "auto";
      btn.style.right = "16px";
      btn.style.top = `${Math.min(Math.max(88, window.innerHeight * 0.32), window.innerHeight - 60)}px`;
      btn.style.transform = "none";
      return;
    }
    btn.style.left = `${cx}px`;
    btn.style.top = `${Math.min(Math.max(28, cy), window.innerHeight - 28)}px`;
    btn.style.right = "auto";
    btn.style.transform = "translate(-50%, -50%)";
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
      btn.classList.toggle("ae-yt-eye-unblurred", !isBlurred);
      btn.innerHTML = isBlurred ? EYE_OPEN_SVG : EYE_OFF_SVG;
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
      <div class="ae-yt-dialog ae-yt-dialog--prominent" role="dialog" aria-modal="true" aria-labelledby="ae-unblur-title">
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
      <div class="ae-yt-dialog ae-yt-dialog--prominent" role="dialog" aria-modal="true" aria-labelledby="ae-nav-title">
        <h3 id="ae-nav-title">Switch to another video?</h3>
        <p>You have not finished this one yet (under about 92% watched). Do you want to continue here, or open the new video? Your progress stays saved either way.</p>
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
          const host = u.hostname.replace(/^www\./, "");
          const ytHost = host === "youtube.com" || host === "m.youtube.com";
          if (ytHost && u.pathname === "/watch") {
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
    if (!isVideoNotFinished()) return;
    if (e.button !== 0) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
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

  async function fetchFrustrationTranscript(videoId) {
    function parseXml(xml) {
      const segs = []; const rx = /<text start="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g; let m;
      while ((m = rx.exec(xml)) !== null) {
        const t = m[2].replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]+>/g,'').trim();
        if (t) segs.push({ s: parseFloat(m[1]), text: t });
      }
      return segs.length ? segs : null;
    }
    // Strategy 1: ytInitialPlayerResponse (only if it matches this video)
    try {
      const resp = window.ytInitialPlayerResponse;
      if (resp?.videoDetails?.videoId === videoId) {
        const tracks = resp?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
        if (tracks?.length) {
          const track = tracks.find(t => t.languageCode === 'en' && t.kind !== 'asr')
                     || tracks.find(t => t.languageCode === 'en')
                     || tracks[0];
          if (track?.baseUrl) {
            // Try json3 first
            const jRes = await fetch(track.baseUrl + '&fmt=json3', { credentials: 'include' });
            if (jRes.ok) {
              const data = await jRes.json().catch(() => null);
              if (data?.events) {
                const segs = data.events.filter(e => e.segs)
                  .map(e => ({ s: (e.tStartMs||0)/1000, text: e.segs.map(x=>x.utf8||'').join('').trim() }))
                  .filter(s => s.text);
                if (segs.length) return segs;
              }
            }
            // Fallback XML
            const xRes = await fetch(track.baseUrl, { credentials: 'include' });
            if (xRes.ok) { const xml = await xRes.text(); const s = parseXml(xml); if (s) return s; }
          }
        }
      }
    } catch (e) { /* ignore */ }
    // Strategy 2: Fetch fresh page
    try {
      const url = 'https://www.youtube.com/watch?v=' + videoId;
      const html = await (await fetch(url, {
        credentials: 'include', headers: { 'Accept-Language': 'en-US,en;q=0.9' }
      })).text();
      const urls = []; const re = /"baseUrl":"(https:[^"]*timedtext[^"]*)"/g; let m;
      while ((m = re.exec(html)) !== null) urls.push(m[1].replace(/\\u0026/g,'&').replace(/\\/g,''));
      if (urls.length) {
        const enUrl = urls.find(u => u.includes('lang=en')) || urls[0];
        const jRes = await fetch(enUrl + '&fmt=json3');
        if (jRes.ok) {
          const data = await jRes.json().catch(() => null);
          if (data?.events) {
            const segs = data.events.filter(e => e.segs)
              .map(e => ({ s: (e.tStartMs||0)/1000, text: e.segs.map(x=>x.utf8||'').join('').trim() }))
              .filter(s => s.text);
            if (segs.length) return segs;
          }
        }
        const xRes = await fetch(enUrl);
        if (xRes.ok) { const xml = await xRes.text(); const s = parseXml(xml); if (s) return s; }
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  async function fetchSegmentSummary(apiKey, videoTitle, startS, endS, transcriptSegs) {
    // Extract the relevant transcript window
    let transcriptSnippet = '';
    if (transcriptSegs && transcriptSegs.length) {
      const window = transcriptSegs.filter(s => s.s >= startS && s.s <= endS);
      const relevant = window.length >= 2 ? window : transcriptSegs.filter(s => s.s <= endS).slice(-8);
      transcriptSnippet = relevant.map(s => s.text).join(' ').slice(0, 1200);
    }
    const prompt = transcriptSnippet
      ? `A student is rewinding the same section of a YouTube video multiple times (${Math.round(startS)}s–${Math.round(endS)}s) in a video called "${videoTitle}". Here is what that section actually says:\n\n"${transcriptSnippet}"\n\nPlease:\n1. Give a plain-English explanation of what this section covers (2–3 sentences)\n2. Identify the likely concept the student is struggling with\n3. Give one warm, encouraging tip\n\nKeep it concise and friendly.`
      : `A student is rewinding the same section of a YouTube video multiple times (around ${Math.round(startS)}s) in a video called "${videoTitle}". In 2–3 short sentences: validate that frustration is normal, encourage a tiny break or slower pace, and give a plain-language guess of what that part of a video like this usually explains. Warm tone.`;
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
          model: "claude-haiku-4-5",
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
          model: "anthropic/claude-haiku-4.5",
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
      ? `<div class="ae-yt-summary-note"><span class="ae-yt-summary-icon">💬</span>${summaryText.replace(/</g, "&lt;")}</div>`
      : "";
    modal.innerHTML = `
      <div class="ae-yt-dialog ae-yt-dialog--prominent" role="dialog" aria-modal="true" aria-labelledby="ae-fr-title">
        <div class="ae-yt-dialog-header">
          <h3 id="ae-fr-title">That loop felt rough</h3>
          <button type="button" class="ae-yt-close-btn" data-ae="dismiss" aria-label="Dismiss">✕</button>
        </div>
        <p>Rewinding or pausing the same stretch a few times usually means your brain wants clarity, not that you have failed. The video is paused — try a shorter take on the idea, or read the gist below.</p>
        <p style="font-weight:600;margin-bottom:6px">Shorter videos on similar ideas</p>
        ${recHtml}
        <p style="font-weight:600;margin:14px 0 6px">Quick summary</p>
        ${sumHtml}
        <div class="ae-yt-actions">
          <button type="button" class="ae-yt-btn ae-yt-btn-primary" data-ae="ok">Okay, I'm ready</button>
        </div>
      </div>
    `;
    modal.hidden = false;
    modal.querySelector('[data-ae="ok"]').addEventListener("click", () => {
      modal.hidden = true;
    });
    modal.querySelector('[data-ae="dismiss"]').addEventListener("click", () => {
      modal.hidden = true;
    });
    // Also close on overlay backdrop click
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.hidden = true;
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
        // Fetch real transcript first so the summary is grounded in actual content
        const transcriptSegs = await fetchFrustrationTranscript(videoId);
        summaryText = await fetchSegmentSummary(
          String(claudeApiKey),
          title,
          bucketStart,
          bucketStart + FR_SEGMENT_SEC,
          transcriptSegs,
        );
      }
    } catch {
      /* optional */
    }
    if (!summaryText?.trim()) summaryText = FRUSTRATION_FALLBACK_SUMMARY;
    showFrustrationModal(bucketStart, recs, summaryText);
  }

  function tryTriggerFrustration(bucket, key) {
    if (frustrationFiredBuckets.has(key)) return;
    const rw = rewindBucketCounts.get(key) || 0;
    if (rw >= FR_TRIGGER_REWINDS) {
      frustrationFiredBuckets.add(key);
      void onFrustrationTrigger(bucket);
    }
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

  function findMainVideo() {
    return (
      document.querySelector("video.html5-main-video") ||
      document.querySelector("#movie_player video") ||
      document.querySelector("ytd-player video")
    );
  }

  function startFrustrationWatcher() {
    resetFrustrationState();
    if (!youtubeFocusEnabled || !isWatchPage()) return;
    let wasPaused = true;
    let firstTick = true;
    frustrationPollTimer = window.setInterval(() => {
      const v = findMainVideo();
      const p = findPlayer();
      let t = 0;
      if (v && Number.isFinite(v.currentTime)) t = v.currentTime;
      else if (p && typeof p.getCurrentTime === "function") t = p.getCurrentTime();
      else return;

      let paused = true;
      let ended = false;
      if (v) {
        paused = v.paused;
        ended = Boolean(v.ended);
      } else if (p && typeof p.getPlayerState === "function") {
        try {
          const st = p.getPlayerState();
          paused = st !== YT_PLAYING;
          ended = st === 0;
        } catch {
          paused = true;
        }
      }

      if (firstTick) {
        firstTick = false;
        wasPaused = paused;
        lastKnownTime = t;
        return;
      }

      wasPaused = paused;

      if (t < lastKnownTime - FR_REWIND_DELTA) {
        const bucket = Math.floor(t / FR_SEGMENT_SEC) * FR_SEGMENT_SEC;
        const key = String(bucket);
        rewindBucketCounts.set(key, (rewindBucketCounts.get(key) || 0) + 1);
        tryTriggerFrustration(bucket, key);
      }
      lastKnownTime = t;
    }, 280);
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
      stopIdleWatcher();
      return;
    }
    if (!youtubeFocusEnabled) {
      document.documentElement.classList.remove(BLUR_ROOT_CLASS);
      if (observer) observer.disconnect();
      observer = null;
      stopIdleWatcher();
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
    startIdleWatcher();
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

  // ─────────────────────────────────────────────────────────────
  //  IDLE PAUSE — pause after 15s of no interaction
  // ─────────────────────────────────────────────────────────────
  const IDLE_TIMEOUT_MS = 15000;
  const IDLE_MODAL_ID   = "ae-yt-idle-modal";
  let   idleTimer       = null;
  let   idleListenersOn = false;
  const IDLE_EVENTS     = ["mousemove", "keydown", "mousedown", "touchstart", "scroll"];

  function findMainVideoForIdle() {
    return (
      document.querySelector("video.html5-main-video") ||
      document.querySelector("#movie_player video") ||
      document.querySelector("video")
    );
  }

  function resetIdleTimer() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(onIdleTimeout, IDLE_TIMEOUT_MS);
  }

  function onIdleTimeout() {
    const p = findPlayer();
    const html5 = findMainVideoForIdle();
    let playing = false;
    if (p && typeof p.getPlayerState === "function") {
      try { playing = p.getPlayerState() === YT_PLAYING; } catch { playing = false; }
    } else if (html5) {
      playing = !html5.paused && !html5.ended;
    }
    if (!playing) return;
    try { p?.pauseVideo?.(); } catch {}
    try { html5?.pause?.(); } catch {}
    let modal = document.getElementById(IDLE_MODAL_ID);
    if (!modal) {
      modal = document.createElement("div");
      modal.id = IDLE_MODAL_ID;
      modal.className = "ae-yt-modal-overlay";
      modal.innerHTML = `
        <div class="ae-yt-dialog ae-yt-dialog--prominent" role="dialog" aria-modal="true" aria-labelledby="ae-idle-title">
          <h3 id="ae-idle-title">Are you still watching?</h3>
          <div class="ae-yt-actions">
            <button type="button" class="ae-yt-btn ae-yt-btn-secondary" data-ae="break">Take a break</button>
            <button type="button" class="ae-yt-btn ae-yt-btn-primary" data-ae="resume">Continue watching</button>
          </div>
        </div>`;
      modal.querySelector('[data-ae="break"]').addEventListener("click", () => {
        modal.hidden = true;
      });
      modal.querySelector('[data-ae="resume"]').addEventListener("click", () => {
        modal.hidden = true;
        try { findPlayer()?.playVideo?.(); } catch {}
        try { findMainVideoForIdle()?.play?.(); } catch {}
        resetIdleTimer();
      });
      document.body.appendChild(modal);
    }
    modal.hidden = false;
  }

  function stopIdleWatcher() {
    clearTimeout(idleTimer);
    idleTimer = null;
    if (idleListenersOn) {
      IDLE_EVENTS.forEach((ev) =>
        document.removeEventListener(ev, resetIdleTimer, { passive: true }),
      );
      idleListenersOn = false;
    }
    const modal = document.getElementById(IDLE_MODAL_ID);
    if (modal) modal.hidden = true;
  }

  function startIdleWatcher() {
    if (!idleListenersOn) {
      idleListenersOn = true;
      IDLE_EVENTS.forEach((ev) =>
        document.addEventListener(ev, resetIdleTimer, { passive: true }),
      );
    }
    resetIdleTimer();
  }

  
  void setupForPage();
})();
