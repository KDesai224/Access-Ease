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

  // Shared transcript cache — fetched once per video, reused by quiz + frustration features
  let _transcriptCache = { videoId: null, promise: null, segs: null };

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

  // ─── NEW HELPER — converts "M:SS" or "H:MM:SS" timestamp text to seconds ───
  function timeToSeconds(str) {
    const parts = str.split(':').map(Number);
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return 0;
  }

  async function fetchFrustrationTranscript(videoId) {
    function parseXml(xml) {
      const segs = [];
      const rx = /<text start="([\d.]+)"[^>]*>([\s\S]*?)<\/text>/g;
      let m;
      while ((m = rx.exec(xml)) !== null) {
        const t = m[2]
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .replace(/<[^>]+>/g, '')
          .trim();
        if (t) segs.push({ s: parseFloat(m[1]), text: t });
      }
      return segs.length ? segs : null;
    }

    async function tryTrackUrl(baseUrl) {
      // json3 format
      try {
        const r = await fetch(baseUrl + '&fmt=json3', { credentials: 'include' });
        if (r.ok) {
          const d = await r.json().catch(() => null);
          if (d?.events) {
            const segs = d.events
              .filter(e => e.segs)
              .map(e => ({
                s: (e.tStartMs || 0) / 1000,
                text: e.segs.map(x => x.utf8 || '').join('').trim(),
              }))
              .filter(s => s.text);
            if (segs.length) return segs;
          }
        }
      } catch { }
      // xml fallback
      try {
        const r = await fetch(baseUrl, { credentials: 'include' });
        if (r.ok) {
          const xml = await r.text();
          const s = parseXml(xml);
          if (s) return s;
        }
      } catch { }
      return null;
    }

    function getCaptionTracks(resp) {
      return resp?.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
    }

    function pickTrack(tracks) {
      return tracks.find(t => t.languageCode === 'en' && t.kind !== 'asr')
        || tracks.find(t => t.languageCode === 'en')
        || tracks[0]
        || null;
    }

    // Strategy 0: Read from transcript panel DOM if already open (most reliable)
    try {
      const container = document.querySelector(
        'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]'
      );
      if (container) {
        const nodes = container.querySelectorAll('ytd-transcript-segment-renderer');
        if (nodes.length) {
          const segs = [];
          nodes.forEach(node => {
            const timeEl = node.querySelector('[class*="timestamp"]');
            const textEl = node.querySelector('[class*="text"]');
            const s = timeEl ? timeToSeconds(timeEl.textContent.trim()) : 0;
            const text = textEl?.textContent.trim();
            if (text) segs.push({ s, text });
          });
          if (segs.length) return segs;
        }
      }
    } catch { }

    // Strategy 1: ytInitialPlayerResponse — scan ALL known global player response vars
    const candidateResps = [
      window.ytInitialPlayerResponse,
      window.ytplayer?.config?.args?.raw_player_response,
      window.ytplayer?.config?.args?.player_response && (() => {
        try { return JSON.parse(window.ytplayer.config.args.player_response); } catch { return null; }
      })(),
    ].filter(Boolean);

    for (const resp of candidateResps) {
      const respId = resp?.videoDetails?.videoId;
      if (respId && respId !== videoId) continue; // stale data guard
      const tracks = getCaptionTracks(resp);
      if (tracks.length) {
        const track = pickTrack(tracks);
        if (track?.baseUrl) {
          const segs = await tryTrackUrl(track.baseUrl);
          if (segs) return segs;
        }
      }
    }

    // Strategy 2: ask the actual YT player element for its caption tracks
    try {
      const player = document.querySelector('#movie_player');
      if (player) {
        const pr = typeof player.getPlayerResponse === 'function' ? player.getPlayerResponse() : null;
        if (pr) {
          const tracks = getCaptionTracks(pr);
          const track = pickTrack(tracks);
          if (track?.baseUrl) {
            const segs = await tryTrackUrl(track.baseUrl);
            if (segs) return segs;
          }
        }
      }
    } catch { }

    // Strategy 3: parse timedtext URLs from the page HTML (last resort)
    try {
      await new Promise(r => setTimeout(r, 800));
      const url = 'https://www.youtube.com/watch?v=' + videoId;
      const res = await fetch(url, { credentials: 'include', headers: { 'Accept-Language': 'en-US,en;q=0.9' } });
      if (res.ok) {
        const html = await res.text();

        const prMatch = html.match(/"playerResponse":\s*"({.+?})"\s*[,}]/) ||
          html.match(/var ytInitialPlayerResponse\s*=\s*({.+?});\s*<\/script>/);
        if (prMatch) {
          try {
            const pr = JSON.parse(prMatch[1].replace(/\\x([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))));
            const tracks = getCaptionTracks(pr);
            const track = pickTrack(tracks);
            if (track?.baseUrl) {
              const segs = await tryTrackUrl(track.baseUrl);
              if (segs) return segs;
            }
          } catch { }
        }

        const urls = [];
        const re = /"baseUrl":"(https:[^"]*timedtext[^"]*)"/g;
        let m2;
        while ((m2 = re.exec(html)) !== null) {
          urls.push(m2[1].replace(/\\u0026/g, '&').replace(/\\/g, ''));
        }
        if (urls.length) {
          const enUrl = urls.find(u => u.includes('lang=en')) || urls[0];
          const segs = await tryTrackUrl(enUrl);
          if (segs) return segs;
        }
      }
    } catch { }

    return null;
  }

  function getCachedTranscript(videoId) {
    if (_transcriptCache.videoId === videoId && _transcriptCache.promise) {
      return _transcriptCache.promise;
    }
    _transcriptCache.videoId = videoId;
    _transcriptCache.segs = null;
    _transcriptCache.promise = fetchFrustrationTranscript(videoId).then(segs => {
      _transcriptCache.segs = segs;
      return segs;
    });
    return _transcriptCache.promise;
  }

  function resetTranscriptCache() {
    _transcriptCache = { videoId: null, promise: null, segs: null };
  }

  async function fetchSegmentSummary(apiKey, videoTitle, startS, endS, transcriptSegs) {
    let transcriptSnippet = '';
    if (transcriptSegs && transcriptSegs.length) {
      const win = transcriptSegs.filter(s => s.s >= startS && s.s <= endS);
      const relevant = win.length >= 2 ? win : transcriptSegs.filter(s => s.s <= endS).slice(-8);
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
  
    // Build sidebar recs as fallback (may be empty if sidebar is blurred)
    const sidebarRecs = collectShortRecommendations(5).filter((r) => {
      try {
        const u = new URL(r.href);
        return u.searchParams.get("v") !== videoId;
      } catch {
        return true;
      }
    }).slice(0, 3);
  
    // Search YouTube for shorter, topic-relevant videos
    let recs = sidebarRecs;
    try {
      const searchQuery = encodeURIComponent(title + ' explained');
      const searchUrl = `https://www.youtube.com/results?search_query=${searchQuery}&sp=EgQQARgB`; // sp = short videos filter
      const res = await fetch(searchUrl, { credentials: 'include', headers: { 'Accept-Language': 'en-US,en;q=0.9' } });
      if (res.ok) {
        const html = await res.text();
        // Extract ytInitialData from page
        const match = html.match(/var ytInitialData\s*=\s*(\{.+?\});\s*<\/script>/s) ||
                      html.match(/ytInitialData\s*=\s*(\{.+?\});\s*(?:var|<\/script>)/s);
        if (match) {
          const data = JSON.parse(match[1]);
          const contents =
            data?.contents?.twoColumnSearchResultsRenderer?.primaryContents
                ?.sectionListRenderer?.contents?.[0]
                ?.itemSectionRenderer?.contents || [];
          const searchRecs = [];
          for (const item of contents) {
            const v = item?.videoRenderer;
            if (!v || !v.videoId || v.videoId === videoId) continue;
            const itemTitle = v.title?.runs?.[0]?.text || 'Related video';
            const durText = v.lengthText?.simpleText || '';
            const seconds = parseDurationSeconds(durText);
            // Only include videos under 15 minutes
            if (seconds > 900) continue;
            searchRecs.push({
              href: `https://www.youtube.com/watch?v=${v.videoId}`,
              title: itemTitle,
              seconds,
            });
            if (searchRecs.length >= 3) break;
          }
          if (searchRecs.length > 0) recs = searchRecs;
        }
      }
    } catch { /* fall back to sidebar recs */ }
  
    let summaryText = "";
    try {
      const { claudeApiKey } = await chrome.storage.local.get(["claudeApiKey"]);
      if (claudeApiKey && String(claudeApiKey).length > 10) {
        const transcriptSegs = await getCachedTranscript(videoId);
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
    resetTranscriptCache();
    void setupForPage();
  });

  // ─────────────────────────────────────────────────────────────
  //  IDLE PAUSE — pause after 15s of no interaction
  // ─────────────────────────────────────────────────────────────
  const IDLE_TIMEOUT_MS = 15000;
  const IDLE_MODAL_ID = "ae-yt-idle-modal";
  let idleTimer = null;
  let idleListenersOn = false;
  const IDLE_EVENTS = ["mousemove", "keydown", "mousedown", "touchstart", "scroll"];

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
    try { p?.pauseVideo?.(); } catch { }
    try { html5?.pause?.(); } catch { }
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
        try { findPlayer()?.playVideo?.(); } catch { }
        try { findMainVideoForIdle()?.play?.(); } catch { }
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

  // ─────────────────────────────────────────────────────────────
  //  POP QUIZ — pause at 60s and ask an AI-generated question
  // ─────────────────────────────────────────────────────────────

  const QUIZ_TRIGGER_SEC = 60;

  if (!document.getElementById('ae-quiz-style')) {
    const style = document.createElement('style');
    style.id = 'ae-quiz-style';
    style.textContent = `
      @keyframes ae-slide-up {
        from { opacity: 0; transform: translateY(24px) scale(0.97); }
        to   { opacity: 1; transform: translateY(0)    scale(1); }
      }
      @keyframes ae-loading-bar {
        0%   { left: -45%; }
        100% { left: 110%; }
      }
      @keyframes ae-shake {
        0%,100% { transform: translateX(0); }
        20%     { transform: translateX(-6px); }
        60%     { transform: translateX(6px); }
      }
      @keyframes ae-pop {
        0%   { transform: scale(1); }
        50%  { transform: scale(1.06); }
        100% { transform: scale(1); }
      }
      #ae-quiz-overlay {
        position: absolute !important;
        inset: 0 !important;
        z-index: 2147483647 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        background: rgba(8, 12, 24, 0.88) !important;
        backdrop-filter: blur(12px) !important;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif !important;
      }
      #ae-quiz-card {
        background: linear-gradient(160deg, #0f1f3d 0%, #0d1b35 100%);
        border: 1px solid rgba(96, 165, 250, 0.3);
        border-radius: 20px;
        box-shadow: 0 32px 64px rgba(0,0,0,0.6), 0 0 0 1px rgba(96,165,250,0.08) inset;
        width: min(580px, calc(100vw - 32px));
        padding: 32px;
        animation: ae-slide-up 0.35s cubic-bezier(0.22, 1, 0.36, 1) both;
        color: #e2eaf7;
      }
      #ae-quiz-card .ae-quiz-badge {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: rgba(96,165,250,0.12);
        border: 1px solid rgba(96,165,250,0.25);
        border-radius: 99px;
        padding: 4px 12px;
        font-size: 0.75rem;
        font-weight: 600;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #93c5fd;
        margin-bottom: 20px;
      }
      #ae-quiz-card h2 {
        font-size: 1.3rem;
        font-weight: 700;
        line-height: 1.4;
        margin: 0 0 24px;
        color: #f0f6ff;
      }
      #ae-quiz-card .ae-quiz-options {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: 20px;
      }
      #ae-quiz-card .ae-quiz-opt {
        background: rgba(255,255,255,0.04);
        border: 1.5px solid rgba(255,255,255,0.1);
        border-radius: 12px;
        color: #cbd5e1;
        cursor: pointer;
        font-size: 0.975rem;
        font-weight: 500;
        padding: 14px 18px;
        text-align: left;
        transition: background 0.15s, border-color 0.15s, color 0.15s, transform 0.1s;
        display: flex;
        align-items: center;
        gap: 12px;
      }
      #ae-quiz-card .ae-quiz-opt:hover {
        background: rgba(96,165,250,0.1);
        border-color: rgba(96,165,250,0.4);
        color: #e2eaf7;
        transform: translateX(3px);
      }
      #ae-quiz-card .ae-quiz-opt .ae-opt-letter {
        width: 28px;
        height: 28px;
        border-radius: 8px;
        background: rgba(255,255,255,0.06);
        border: 1px solid rgba(255,255,255,0.12);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 0.75rem;
        font-weight: 700;
        color: #94a3b8;
        flex-shrink: 0;
        transition: inherit;
      }
      #ae-quiz-card .ae-quiz-opt.ae-correct {
        background: rgba(34,197,94,0.15) !important;
        border-color: rgba(34,197,94,0.5) !important;
        color: #bbf7d0 !important;
        animation: ae-pop 0.3s ease;
      }
      #ae-quiz-card .ae-quiz-opt.ae-correct .ae-opt-letter {
        background: rgba(34,197,94,0.3);
        border-color: rgba(34,197,94,0.5);
        color: #86efac;
      }
      #ae-quiz-card .ae-quiz-opt.ae-wrong {
        background: rgba(239,68,68,0.12) !important;
        border-color: rgba(239,68,68,0.4) !important;
        color: #fca5a5 !important;
        animation: ae-shake 0.4s ease;
      }
      #ae-quiz-card .ae-quiz-opt.ae-wrong .ae-opt-letter {
        background: rgba(239,68,68,0.25);
        border-color: rgba(239,68,68,0.4);
        color: #f87171;
      }
      #ae-quiz-card .ae-quiz-opt:disabled {
        cursor: default;
        transform: none !important;
      }
      #ae-quiz-card .ae-quiz-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font-size: 0.8rem;
        color: #475569;
        margin-top: 4px;
      }
      #ae-quiz-card .ae-quiz-skip {
        background: none;
        border: none;
        color: #475569;
        cursor: pointer;
        font-size: 0.8rem;
        padding: 0;
        transition: color 0.15s;
      }
      #ae-quiz-card .ae-quiz-skip:hover { color: #94a3b8; }
      #ae-quiz-card .ae-loading-bar-track {
        width: 100%;
        height: 4px;
        background: rgba(255,255,255,0.06);
        border-radius: 99px;
        overflow: hidden;
        position: relative;
        margin-top: 24px;
      }
      #ae-quiz-card .ae-loading-bar-fill {
        height: 100%;
        width: 45%;
        background: linear-gradient(90deg, #3b82f6, #60a5fa);
        border-radius: 99px;
        position: absolute;
        animation: ae-loading-bar 1.4s infinite ease-in-out;
      }
      #ae-quiz-card .ae-quiz-feedback {
        border-radius: 10px;
        padding: 12px 16px;
        font-size: 0.9rem;
        line-height: 1.5;
        margin-bottom: 16px;
        display: none;
      }
      #ae-quiz-card .ae-quiz-feedback.ae-fb-correct {
        background: rgba(34,197,94,0.1);
        border: 1px solid rgba(34,197,94,0.3);
        color: #bbf7d0;
        display: block;
      }
      #ae-quiz-card .ae-quiz-feedback.ae-fb-wrong {
        background: rgba(239,68,68,0.08);
        border: 1px solid rgba(239,68,68,0.25);
        color: #fca5a5;
        display: block;
      }
      #ae-quiz-card .ae-continue-btn {
        width: 100%;
        background: linear-gradient(135deg, #3b82f6, #2563eb);
        border: none;
        border-radius: 12px;
        color: white;
        cursor: pointer;
        font-size: 1rem;
        font-weight: 600;
        padding: 14px;
        transition: opacity 0.15s, transform 0.1s;
        display: none;
      }
      #ae-quiz-card .ae-continue-btn:hover { opacity: 0.9; transform: translateY(-1px); }
      #ae-quiz-card .ae-continue-btn.ae-visible { display: block; }
      #ae-quiz-card .ae-rewind-btn {
        width: 100%;
        background: rgba(251,191,36,0.1);
        border: 1.5px solid rgba(251,191,36,0.35);
        border-radius: 12px;
        color: #fde68a;
        cursor: pointer;
        font-size: 0.95rem;
        font-weight: 600;
        padding: 13px;
        transition: background 0.15s, transform 0.1s;
        display: none;
        margin-bottom: 10px;
      }
      #ae-quiz-card .ae-rewind-btn:hover { background: rgba(251,191,36,0.18); transform: translateY(-1px); }
      #ae-quiz-card .ae-rewind-btn.ae-visible { display: block; }
    `;
    document.head.appendChild(style);
  }

  let quizTriggered = false;
  let quizTranscriptData = [];
  let quizVideoElement = null;

  async function quizGenerateAIQuestion(transcriptLines, videoTitle, apiKey) {
    const transcriptSnippet = transcriptLines.slice(0, 40).join(' ').slice(0, 2000);
    const prompt = `You are a helpful tutor. A student just watched the first minute of a YouTube video titled "${videoTitle}".

Here is the transcript of what they watched:
"${transcriptSnippet}"

Generate a single multiple-choice comprehension question about the actual content of this video. The question must be specific to what was said — not generic. Do NOT ask whether they were paying attention.

Respond ONLY with valid JSON, no markdown, no extra text:
{"question":"...","options":["A. ...","B. ...","C. ...","D. ..."],"answer":"A. ...","explanation":"One sentence explaining why that answer is correct."}`;

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5',
        max_tokens: 400,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`API ${res.status}`);
    const data = await res.json();
    const text = data.content?.[0]?.text?.trim() || '';
    const clean = text.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(clean);
    if (!parsed.question || !parsed.options || !parsed.answer) throw new Error('bad shape');
    return parsed;
  }

  function quizGenerateFromTranscript(transcriptLines, videoTitle) {
    const text = transcriptLines.slice(0, 30).join(' ');
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [];
    const goodSentences = sentences.filter(s => {
      const t = s.trim();
      return t.length > 50 && t.length < 220 && /[a-zA-Z]{4,}/.test(t);
    });
  
    if (goodSentences.length < 2) return null;
  
    const source = goodSentences[Math.floor(goodSentences.length * 0.25)].trim();
  
    const candidates = source.split(/\s+/)
      .map(w => w.replace(/[^a-zA-Z'-]/g, ''))
      .filter(w => w.length > 5 && !/^(which|their|there|these|those|would|could|should|about|after|before|being|having|because|through|however|therefore|although)$/i.test(w));
  
    if (candidates.length === 0) return null;
  
    const answerWord = candidates[Math.floor(candidates.length / 2)];
  
    const allWords = text.split(/\s+/)
      .map(w => w.replace(/[^a-zA-Z'-]/g, ''))
      .filter(w => w.length > 5 && w.toLowerCase() !== answerWord.toLowerCase()
        && !/^(which|their|there|these|those|would|could|should|about|after|before|being|having|because|through|however|therefore|although)$/i.test(w));
  
    const distractors = [...new Set(allWords)].sort(() => Math.random() - 0.5).slice(0, 3);
    if (distractors.length < 3) return null;
  
    const allOptions = [answerWord, ...distractors].sort(() => Math.random() - 0.5);
    const letters = ['A', 'B', 'C', 'D'];
    const labelledOptions = allOptions.map((w, i) => `${letters[i]}. ${w}`);
    const answerLabel = labelledOptions[allOptions.indexOf(answerWord)];
  
    // Convert the sentence into a fill-in-the-blank question by hiding the answer word
    const blanked = source.replace(new RegExp(`\\b${answerWord}\\b`, 'i'), '______');
  
    return {
      question: `Fill in the blank from what was covered in the video:\n\n"${blanked}"`,
      options: labelledOptions,
      answer: answerLabel,
      explanation: `"${answerWord}" was the term used in that part of the video.`,
    };
  }

  function quizFallbackQuestion() {
    return {
      question: "No transcript was available for this video. What do you think this video is about based on the title?",
      options: [
        "A. I have a clear idea from the title",
        "B. I'm not sure yet",
        "C. The title is misleading",
        "D. I'd need to watch more to know"
      ],
      answer: "A. I have a clear idea from the title",
      explanation: "Thinking about what you expect before watching helps with retention.",
      isFallback: true,
    };
  }

  function quizRenderLoading() {
    document.getElementById('ae-quiz-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'ae-quiz-overlay';
    const card = document.createElement('div');
    card.id = 'ae-quiz-card';
    const badge = document.createElement('div');
    badge.className = 'ae-quiz-badge';
    badge.innerHTML = '🎬 Video Quiz';
    const h2 = document.createElement('h2');
    h2.textContent = 'Generating a question about this video…';
    const sub = document.createElement('p');
    sub.style.cssText = 'color:#64748b;font-size:0.875rem;margin:0;';
    sub.textContent = 'Reading the transcript to ask you something relevant.';
    const track = document.createElement('div');
    track.className = 'ae-loading-bar-track';
    const fill = document.createElement('div');
    fill.className = 'ae-loading-bar-fill';
    track.appendChild(fill);
    card.append(badge, h2, sub, track);
    overlay.appendChild(card);
    (document.getElementById('movie_player') || document.body).appendChild(overlay);
  }

  function quizRenderQuestion(quizData) {
    document.getElementById('ae-quiz-overlay')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'ae-quiz-overlay';
    const card = document.createElement('div');
    card.id = 'ae-quiz-card';
    const badge = document.createElement('div');
    badge.className = 'ae-quiz-badge';
    badge.innerHTML = '🎬 Video Quiz';
    const h2 = document.createElement('h2');
    h2.textContent = quizData.question;
    const feedback = document.createElement('div');
    feedback.className = 'ae-quiz-feedback';
    const optionsDiv = document.createElement('div');
    optionsDiv.className = 'ae-quiz-options';
    const continueBtn = document.createElement('button');
    continueBtn.className = 'ae-continue-btn';
    continueBtn.textContent = 'Continue watching →';
    const rewindBtn = document.createElement('button');
    rewindBtn.className = 'ae-rewind-btn';
    rewindBtn.textContent = '↩ Go back to that section';
    const footer = document.createElement('div');
    footer.className = 'ae-quiz-footer';
    const footerNote = document.createElement('span');
    footerNote.textContent = 'Video paused while you answer';
    const skipBtn = document.createElement('button');
    skipBtn.className = 'ae-quiz-skip';
    skipBtn.textContent = 'Skip →';
    footer.append(footerNote, skipBtn);
    const letters = ['A', 'B', 'C', 'D'];
    let answered = false;

    const suppressInterval = setInterval(() => {
      const fr = document.getElementById(MODAL_FRUSTRATION_ID);
      const idle = document.getElementById(IDLE_MODAL_ID);
      if (fr) fr.hidden = true;
      if (idle) idle.hidden = true;
    }, 500);

    function closeQuiz() {
      clearInterval(suppressInterval);
      overlay.remove();
      quizVideoElement?.play();
    }

    quizData.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.className = 'ae-quiz-opt';
      const letter = document.createElement('span');
      letter.className = 'ae-opt-letter';
      letter.textContent = letters[i];
      const label = document.createElement('span');
      label.textContent = opt.replace(/^[A-D]\.\s*/, '');
      btn.append(letter, label);
      btn.onclick = () => {
        if (answered) return;
        answered = true;
        optionsDiv.querySelectorAll('.ae-quiz-opt').forEach(b => b.disabled = true);
        const isCorrect = quizData.isFallback
          ? opt === quizData.options[0]
          : opt === quizData.answer || opt.replace(/^[A-D]\.\s*/, '') === quizData.answer.replace(/^[A-D]\.\s*/, '');
        if (isCorrect) {
          btn.classList.add('ae-correct');
          feedback.className = 'ae-quiz-feedback ae-fb-correct';
          feedback.textContent = `✓ ${quizData.explanation || 'Correct! Great focus.'}`;
        } else {
          btn.classList.add('ae-wrong');
          optionsDiv.querySelectorAll('.ae-quiz-opt').forEach((b, j) => {
            const correctOpt = quizData.answer.replace(/^[A-D]\.\s*/, '');
            const thisOpt = quizData.options[j].replace(/^[A-D]\.\s*/, '');
            if (thisOpt === correctOpt) b.classList.add('ae-correct');
          });
          feedback.className = 'ae-quiz-feedback ae-fb-wrong';
          feedback.textContent = `✗ ${quizData.explanation || `The answer was: ${quizData.answer}`}`;
          rewindBtn.classList.add('ae-visible');
        }
        continueBtn.classList.add('ae-visible');
      };
      optionsDiv.appendChild(btn);
    });

    continueBtn.onclick = closeQuiz;
    rewindBtn.onclick = () => {
      clearInterval(suppressInterval);
      overlay.remove();
      const rewindTo = Math.max(0, QUIZ_TRIGGER_SEC - 30);
      try { findPlayer()?.seekTo(rewindTo, true); } catch { }
      try { if (quizVideoElement) quizVideoElement.currentTime = rewindTo; } catch { }
      quizVideoElement?.play();
      quizTriggered = false;
    };
    skipBtn.onclick = closeQuiz;

    card.append(badge, h2, optionsDiv, feedback, rewindBtn, continueBtn, footer);
    overlay.appendChild(card);
    (document.getElementById('movie_player') || document.body).appendChild(overlay);
  }

  async function triggerPopQuiz() {
    quizVideoElement?.pause();
    quizRenderLoading();

    const videoId = getVideoIdFromUrl();
    const p = findPlayer();
    const videoTitle = (p?.getVideoData?.()?.title) || document.title.replace(' - YouTube', '');

    try {
      const segs = await getCachedTranscript(videoId);
      quizTranscriptData = segs ? segs.map(s => s.text) : [];
      console.log('Access-Ease quiz: transcript segments available:', quizTranscriptData.length);
    } catch (e) {
      console.warn('Access-Ease quiz: transcript error', e);
      quizTranscriptData = [];
    }

    let quizData;

    try {
      const { claudeApiKey } = await chrome.storage.local.get(['claudeApiKey']);
      if (claudeApiKey && String(claudeApiKey).length > 10 && quizTranscriptData.length > 0) {
        quizData = await quizGenerateAIQuestion(quizTranscriptData, videoTitle, String(claudeApiKey));
      }
    } catch (e) {
      console.warn('Access-Ease quiz: AI generation failed', e);
    }

    if (!quizData && quizTranscriptData.length > 0) {
      quizData = quizGenerateFromTranscript(quizTranscriptData, videoTitle);
    }

    quizRenderQuestion(quizData || quizFallbackQuestion());
  }

  async function initQuiz() {
    try {
      quizVideoElement = await new Promise((resolve, reject) => {
        const el = document.querySelector('video');
        if (el) return resolve(el);
        const obs = new MutationObserver(() => {
          const v = document.querySelector('video');
          if (v) { obs.disconnect(); resolve(v); }
        });
        obs.observe(document.body, { childList: true, subtree: true });
        setTimeout(() => { obs.disconnect(); reject(); }, 10000);
      });

      quizVideoElement.addEventListener('timeupdate', async () => {
        const t = quizVideoElement.currentTime;
        if (t >= QUIZ_TRIGGER_SEC && t < QUIZ_TRIGGER_SEC + 1 && !quizTriggered) {
          quizTriggered = true;
          await triggerPopQuiz();
        }
      });

      quizVideoElement.addEventListener('emptied', () => {
        quizTriggered = false;
        quizTranscriptData = [];
        document.getElementById('ae-quiz-overlay')?.remove();
      });
    } catch { /* no video found */ }
  }

  window.addEventListener('yt-navigate-finish', () => {
    quizTriggered = false;
    quizTranscriptData = [];
    quizVideoElement = null;
    document.getElementById('ae-quiz-overlay')?.remove();
    if (isWatchPage()) setTimeout(initQuiz, 1500);
  });

  void setupForPage();
  if (isWatchPage()) setTimeout(initQuiz, 2000);
})();