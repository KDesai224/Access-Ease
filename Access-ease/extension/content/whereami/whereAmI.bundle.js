// ============================================================
//  WHERE AM I? — Full Bundle
// ============================================================
 
class BaseVideoAdapter {
  getVideoInfo() { throw new Error('Not implemented'); }
  seek(seconds)  { throw new Error('Not implemented'); }
  pause()        { throw new Error('Not implemented'); }
  play()         { throw new Error('Not implemented'); }
  isAvailable()  { return false; }
}
 
class YouTubeAdapter extends BaseVideoAdapter {
  constructor() { super(); this._player = this._findPlayer(); }
  _findPlayer() {
    try {
      const el = document.querySelector('#movie_player, .html5-video-player');
      if (el && typeof el.getCurrentTime === 'function') return el;
    } catch (_) {}
    return null;
  }
  isAvailable() { this._player = this._findPlayer(); return !!this._player; }
  getVideoInfo() {
    const videoData = this._player.getVideoData?.() || {};
    return { currentTime: this._player.getCurrentTime(), duration: this._player.getDuration(), title: videoData.title || document.title, videoId: videoData.video_id || this._getVideoIdFromUrl(), type: 'youtube', paused: this._player.getPlayerState?.() !== 1 };
  }
  _getVideoIdFromUrl() { return new URLSearchParams(window.location.search).get('v') || ''; }
  seek(seconds)  { this._player.seekTo(Math.max(0, seconds), true); }
  pause()        { this._player.pauseVideo?.(); }
  play()         { this._player.playVideo?.(); }
}
 
class YouTubeTranscriptFetcher {
  // Priority 1: Read segments already rendered in the DOM (works when panel is open)
  static _readFromDOM() {
    const segs = [];
    // Try engagement panel first, then full DOM
    const containers = [
      document.querySelector('ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]'),
      document
    ];
    for (const container of containers) {
      if (!container) continue;
      const nodes = container.querySelectorAll('ytd-transcript-segment-renderer');
      if (!nodes.length) continue;
      nodes.forEach(node => {
        const timeEl = node.querySelector('.segment-timestamp, [class*="timestamp"]');
        const textEl = node.querySelector('.segment-text, yt-formatted-string, [class*="text"]');
        if (!timeEl || !textEl) return;
        const timeStr = timeEl.textContent.trim();
        const text = textEl.textContent.trim();
        if (!text || !timeStr) return;
        const parts = timeStr.split(':').map(Number);
        const seconds = parts.length === 3 ? parts[0]*3600+parts[1]*60+parts[2] : (parts[0]||0)*60+(parts[1]||0);
        segs.push({ start: seconds, duration: 2, text });
      });
      if (segs.length) {
        console.log('[WhereAmI] Transcript from DOM:', segs.length, 'segs');
        return segs;
      }
    }
    return null;
  }

  static _parseXml(xml) {
    const segments = [];
    const regex = /<text start="([\d.]+)"(?:[^>]*dur="([\d.]+)")?[^>]*>([\s\S]*?)<\/text>/g;
    let match;
    while ((match = regex.exec(xml)) !== null) {
      const text = match[3].replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/<[^>]+>/g,'').trim();
      if (text) segments.push({ start: parseFloat(match[1]), duration: parseFloat(match[2]||'2'), text });
    }
    return segments.length ? segments : null;
  }

  static _parseJson3(data) {
    if (!data?.events) return null;
    const segs = data.events
      .filter(e => e.segs)
      .map(e => ({ start: (e.tStartMs||0)/1000, duration: (e.dDurationMs||2000)/1000, text: e.segs.map(s => s.utf8||'').join('').trim() }))
      .filter(s => s.text);
    return segs.length ? segs : null;
  }

  static async fetchTranscript(videoId) {
    if (!videoId) return null;

    // Strategy 1: Read from DOM (transcript panel already open — most reliable)
    try {
      const dom = YouTubeTranscriptFetcher._readFromDOM();
      if (dom?.length) return dom;
    } catch(e) {}

    // Strategy 2: ytInitialPlayerResponse (only if video ID matches — means it's fresh)
    try {
      const resp = window.ytInitialPlayerResponse;
      if (resp?.videoDetails?.videoId === videoId) {
        const tracks = resp?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
        if (tracks?.length) {
          const track = tracks.find(t => t.languageCode === 'en' && t.kind !== 'asr')
                     || tracks.find(t => t.languageCode === 'en')
                     || tracks[0];
          if (track?.baseUrl) {
            const jRes = await fetch(track.baseUrl + '&fmt=json3', { credentials: 'include' });
            if (jRes.ok) {
              const segs = YouTubeTranscriptFetcher._parseJson3(await jRes.json().catch(()=>null));
              if (segs) { console.log('[WhereAmI] Transcript via json3:', segs.length, 'segs'); return segs; }
            }
            const xRes = await fetch(track.baseUrl, { credentials: 'include' });
            if (xRes.ok) {
              const segs = YouTubeTranscriptFetcher._parseXml(await xRes.text());
              if (segs) { console.log('[WhereAmI] Transcript via XML:', segs.length, 'segs'); return segs; }
            }
          }
        }
      }
    } catch(e) { console.warn('[WhereAmI] Strategy 2 failed:', e.message); }

    // Strategy 3: Force-open transcript panel, wait for DOM to populate, then read
    try {
      const panel = document.querySelector('ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]');
      if (panel) {
        const wasHidden = panel.getAttribute('visibility') !== 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED';
        if (wasHidden) panel.setAttribute('visibility', 'ENGAGEMENT_PANEL_VISIBILITY_EXPANDED');
        for (let i = 0; i < 10; i++) {
          await new Promise(r => setTimeout(r, 300));
          const dom = YouTubeTranscriptFetcher._readFromDOM();
          if (dom?.length) {
            if (wasHidden) panel.setAttribute('visibility', 'ENGAGEMENT_PANEL_VISIBILITY_HIDDEN');
            console.log('[WhereAmI] Transcript via forced panel:', dom.length, 'segs');
            return dom;
          }
        }
        if (wasHidden) panel.setAttribute('visibility', 'ENGAGEMENT_PANEL_VISIBILITY_HIDDEN');
      }
    } catch(e) {}

    // Strategy 4: Fresh page fetch + timedtext URL extraction
    try {
      const html = await (await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
        credentials: 'include', headers: { 'Accept-Language': 'en-US,en;q=0.9' }
      })).text();
      const urls = [];
      const re = /"baseUrl":"(https:[^"]*timedtext[^"]*)"/g; let m;
      while ((m = re.exec(html)) !== null) urls.push(m[1].replace(/\\u0026/g,'&').replace(/\\/g,''));
      if (urls.length) {
        const enUrl = urls.find(u => u.includes('lang=en')) || urls[0];
        const jRes = await fetch(enUrl + '&fmt=json3');
        if (jRes.ok) {
          const segs = YouTubeTranscriptFetcher._parseJson3(await jRes.json().catch(()=>null));
          if (segs) { console.log('[WhereAmI] Transcript via page fetch json3:', segs.length, 'segs'); return segs; }
        }
        const xRes = await fetch(enUrl);
        if (xRes.ok) {
          const segs = YouTubeTranscriptFetcher._parseXml(await xRes.text());
          if (segs) { console.log('[WhereAmI] Transcript via page fetch XML:', segs.length, 'segs'); return segs; }
        }
      }
    } catch(e) { console.warn('[WhereAmI] Strategy 4 failed:', e.message); }

    console.warn('[WhereAmI] All transcript strategies failed');
    return null;
  }

  static extractWindow(segments, startSeconds, endSeconds) {
    if (!segments) return null;
    let w = segments.filter(s => s.start >= startSeconds && s.start <= endSeconds);
    if (w.length < 2) w = segments.filter(s => s.start <= endSeconds).slice(-10);
    return w.length ? w.map(s => s.text).join(' ') : null;
  }
}

const CATCHUP_OPTIONS = [
  { id: 'last30s',   label: 'Last 30 seconds', seconds: 30 },
  { id: 'last2min',  label: 'Last 2 minutes',  seconds: 120 },
  { id: 'last5min',  label: 'Last 5 minutes',  seconds: 300 },
  { id: 'last10min', label: 'Last 10 minutes', seconds: 600 },
  { id: 'fromStart', label: 'Start to Now',    seconds: null },
];
 
function formatTime(totalSeconds) {
  const s = Math.floor(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
  return `${m}:${String(sec).padStart(2,'0')}`;
}
 
function calculateWindow(option, currentTime) {
  const end = currentTime;
  const start = option.seconds === null ? 0 : Math.max(0, currentTime - option.seconds);
  return { start, end };
}
 
const SYSTEM_PROMPT = `You are a concise study assistant helping ADHD students quickly re-orient themselves while watching educational videos. Produce a tight, scannable bullet-point summary. Rules:
- 3 to 5 bullets max
- Each bullet 15 words or less
- Plain, active language
- Bold the single most important concept per bullet using **word**
- End with one "Re-entry tip:" sentence telling them what to listen for next`;
 
function buildPrompt(request, transcriptText) {
  const { videoTitle, formattedStart, formattedEnd, optionLabel } = request;
  if (transcriptText && transcriptText.trim().length > 20) {
    return `I'm watching a video called "${videoTitle}". Here is the actual transcript from ${formattedStart} to ${formattedEnd} (${optionLabel}):\n\n"${transcriptText.slice(0, 3000)}"\n\nGive me a concise catch-up summary of this transcript. Use 3-5 bullet points. Bold the key concept per bullet using **word**. End with a Re-entry tip.`;
  }
  return `I'm watching a video called "${videoTitle}". I need a catch-up for the section from ${formattedStart} to ${formattedEnd} (${optionLabel}). No transcript is available. Based on the video title, give your best estimate of what was likely covered. Clearly note it is an estimate. Bold the key concept per bullet using **word**. End with a Re-entry tip.`;
}
 
class AnthropicProvider {
  constructor(apiKey) { this.apiKey = apiKey; }
  async summarize(request, transcriptText) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': this.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: 'claude-haiku-4-5', max_tokens: 400, system: SYSTEM_PROMPT, messages: [{ role: 'user', content: buildPrompt(request, transcriptText) }] }),
    });
    if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.error?.message || `API error ${res.status}`); }
    const data = await res.json();
    return data.content?.[0]?.text?.trim() || 'No summary available.';
  }
}

class OpenRouterProvider {
  constructor(apiKey) { this.apiKey = apiKey; }
  async summarize(request, transcriptText) {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model: 'anthropic/claude-haiku-4.5', max_tokens: 400, messages: [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: buildPrompt(request, transcriptText) }] }),
    });
    if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.error?.message || `API error ${res.status}`); }
    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || 'No summary available.';
  }
}

class MockSummaryProvider {
  async summarize(request) {
    await new Promise(r => setTimeout(r, 800));
    return `• **Introduction** of the topic was set up\n• **Key concept** explained with an example\n• The presenter **emphasized** this will come up again\n\nRe-entry tip: Add your API key in Options to get real AI summaries.`;
  }
}

class ClaudeSummaryProvider {
  static fromKey(apiKey) {
    if (!apiKey) return new MockSummaryProvider();
    if (apiKey.startsWith('sk-ant-')) return new AnthropicProvider(apiKey);
    if (apiKey.startsWith('sk-or-'))  return new OpenRouterProvider(apiKey);
    return new AnthropicProvider(apiKey);
  }
}
 
(function () {
  'use strict';
 
  const WIDGET_ID = 'whereami-widget';
  let widget = null;
  let provider = null;
  let adapter = null;
  let transcriptCache = { videoId: null, segments: null };
 
  function getAdapter() {
    // Try existing adapter
    if (adapter) {
      try { if (adapter.isAvailable()) return adapter; } catch (_) {}
    }
    // Fresh YouTubeAdapter
    try {
      const a = new YouTubeAdapter();
      if (a.isAvailable()) { adapter = a; return adapter; }
    } catch (_) {}
    // Fallback: grab video element directly (handles cases where player API not ready)
    try {
      const playerEl = document.querySelector('#movie_player, .html5-video-player');
      const video = document.querySelector('#movie_player video, .html5-video-player video, video');
      if (playerEl && typeof playerEl.getCurrentTime === 'function') {
        adapter = new YouTubeAdapter();
        adapter._player = playerEl;
        return adapter;
      }
      if (video && video.readyState >= 2) {
        adapter = {
          isAvailable: () => true,
          getVideoInfo: () => ({
            currentTime: video.currentTime,
            duration: video.duration || 0,
            title: document.title.replace(' - YouTube', ''),
            videoId: new URLSearchParams(window.location.search).get('v') || '',
            type: 'youtube',
            paused: video.paused,
          }),
          pause: () => { try { video.pause(); } catch(_){} },
          play:  () => { try { video.play(); } catch(_){} },
          seek:  (s) => { try { video.currentTime = s; } catch(_){} },
        };
        return adapter;
      }
    } catch (_) {}
    return null;
  }

  function init() {
    if (document.getElementById(WIDGET_ID)) return;
    if (!window.location.pathname.startsWith('/watch')) return;
    chrome.storage.local.get('claudeApiKey', ({ claudeApiKey }) => {
      provider = ClaudeSummaryProvider.fromKey(claudeApiKey || '');
      injectWidget();
      wireEvents();
      // Pre-fetch transcript in background
      setTimeout(() => {
        const a = getAdapter();
        if (a) {
          const vid = new URLSearchParams(window.location.search).get('v') || '';
          if (vid) prefetchTranscript(vid);
        }
      }, 2000);
    });
  }
 
  async function prefetchTranscript(videoId) {
    // Only skip if we already have segments — always retry if previous fetch failed
    if (transcriptCache.videoId === videoId && transcriptCache.segments) return;
    const segments = await YouTubeTranscriptFetcher.fetchTranscript(videoId);
    transcriptCache = { videoId, segments };
    console.log('[WhereAmI] Transcript:', segments ? `${segments.length} segs` : 'unavailable');
  }
 
  function injectWidget() {
    widget = document.createElement('div');
    widget.id = WIDGET_ID;
    widget.setAttribute('role', 'complementary');
    widget.setAttribute('aria-label', 'Where Am I — video catch-up');
 
    const opts = CATCHUP_OPTIONS.map(o =>
      `<button class="wai-opt ${o.id === 'fromStart' ? 'wai-opt--special' : ''}" data-id="${o.id}">${o.label}</button>`
    ).join('');
 
    widget.innerHTML = `
      <div class="wai-trigger-wrap">
        <button class="wai-btn" id="wai-open">🧭 Where am I?</button>
      </div>
      <div class="wai-panel" id="wai-panel" aria-hidden="true" role="menu">
        <div class="wai-panel-label">Catch me up on the last…</div>
        <div class="wai-opts">${opts}</div>
      </div>
      <div class="wai-summary" id="wai-summary" aria-hidden="true">
        <div class="wai-summary-header">
          <span class="wai-summary-tag" id="wai-tag"></span>
          <button class="wai-close" id="wai-close">✕</button>
        </div>
        <div class="wai-summary-range" id="wai-range"></div>
        <div class="wai-transcript-status" id="wai-transcript-status"></div>
        <div class="wai-summary-body" id="wai-body"></div>
        <div class="wai-summary-actions">
          <button class="wai-action" id="wai-resume">Resume</button>
          <button class="wai-action wai-action--primary" id="wai-new">New window</button>
        </div>
      </div>`;
    document.body.appendChild(widget);
  }
 
  function wireEvents() {
    const openBtn = widget.querySelector('#wai-open');
    const panel   = widget.querySelector('#wai-panel');
    const summary = widget.querySelector('#wai-summary');
 
    openBtn.addEventListener('click', () => {
      const isOpen = panel.getAttribute('aria-hidden') === 'false';
      panel.setAttribute('aria-hidden', isOpen ? 'true' : 'false');
      summary.setAttribute('aria-hidden', 'true');
    });
 
    widget.querySelectorAll('.wai-opt').forEach(btn => {
      btn.addEventListener('click', async () => {
        // Close the panel, show summary panel immediately (in loading state)
        panel.setAttribute('aria-hidden', 'true');

        // Get the current adapter — retry if player not ready
        let a = getAdapter();
        if (!a) {
          // Wait up to 3 seconds for the player
          for (let i = 0; i < 6; i++) {
            await new Promise(r => setTimeout(r, 500));
            a = getAdapter();
            if (a) break;
          }
        }
        if (!a) { showError('Video player not ready yet. Try again in a moment.'); return; }

        // Snapshot current time before pausing
        const info = a.getVideoInfo();
        const option = CATCHUP_OPTIONS.find(o => o.id === btn.dataset.id);
        if (!option) return;
        const { start, end } = calculateWindow(option, info.currentTime);
        const request = {
          optionId: option.id, optionLabel: option.label,
          videoTitle: info.title, videoId: info.videoId || '',
          currentTime: info.currentTime,
          windowStart: start, windowEnd: end,
          windowDuration: end - start,
          formattedStart: formatTime(start), formattedEnd: formatTime(end),
          totalDuration: info.duration
        };

        // Pause the video
        a.pause();

        // Show loading state immediately
        showLoading(request);

        try {
          // Always fetch/retry transcript — don't skip if previous attempt returned null
          if (request.videoId) {
            await prefetchTranscript(request.videoId);
          }

          const transcriptText = YouTubeTranscriptFetcher.extractWindow(
            transcriptCache.segments, request.windowStart, request.windowEnd
          );

          const statusEl = widget.querySelector('#wai-transcript-status');
          if (transcriptText) {
            statusEl.textContent = '✓ Using video transcript';
            statusEl.style.color = '#8fb6d8';
          } else {
            statusEl.textContent = 'No transcript — using title as context';
            statusEl.style.color = '#5f86a6';
          }

          const text = await provider.summarize(request, transcriptText);
          showSummary(text);
        } catch (err) {
          showError(err.message);
        }
      });
    });
 
    widget.querySelector('#wai-close').addEventListener('click', () => {
      summary.setAttribute('aria-hidden', 'true');
    });
    widget.querySelector('#wai-resume').addEventListener('click', () => {
      const a = getAdapter();
      a?.play();
      summary.setAttribute('aria-hidden', 'true');
    });
    widget.querySelector('#wai-new').addEventListener('click', () => {
      summary.setAttribute('aria-hidden', 'true');
      panel.setAttribute('aria-hidden', 'false');
    });
  }
 
  function showLoading(request) {
    widget.querySelector('#wai-tag').textContent = request.optionLabel;
    widget.querySelector('#wai-range').textContent = `${request.formattedStart} to ${request.formattedEnd}`;
    widget.querySelector('#wai-transcript-status').textContent = 'Fetching transcript…';
    widget.querySelector('#wai-transcript-status').style.color = '#5f86a6';
    widget.querySelector('#wai-body').innerHTML = '<span class="wai-spinner"></span> Generating catch-up…';
    widget.querySelector('#wai-summary').setAttribute('aria-hidden', 'false');
  }
 
  function showSummary(text) {
    widget.querySelector('#wai-body').innerHTML = renderMarkdown(text);
  }
 
  function showError(msg) {
    widget.querySelector('#wai-summary').setAttribute('aria-hidden', 'false');
    widget.querySelector('#wai-body').innerHTML = `<span class="wai-error">⚠ ${msg}</span>`;
  }
 
  function renderMarkdown(text) {
    return text.split('\n').filter(l => l.trim()).map(line => {
      const safe     = line.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      const withBold = safe.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      if (/^[*-]/.test(line))          return `<div class="wai-bullet">${withBold.replace(/^[*-]\s*/,'')}</div>`;
      if (line.startsWith('Re-entry')) return `<div class="wai-reentry">${withBold}</div>`;
      return `<p>${withBold}</p>`;
    }).join('');
  }
 
  document.addEventListener('yt-navigate-finish', () => {
    document.getElementById(WIDGET_ID)?.remove();
    widget = null;
    adapter = null;
    transcriptCache = { videoId: null, segments: null };
    setTimeout(init, 800);
  });
 
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(init, 1200));
  } else {
    setTimeout(init, 1200);
  }
 
})();
