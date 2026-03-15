/**
 * videoAdapter.js
 * Detects and wraps any video source into a unified interface.
 * Supports: YouTube (iframe + embed), native HTML5 <video>, Vimeo, etc.
 *
 * Usage:
 *   const adapter = VideoAdapterFactory.create();
 *   const info = adapter.getVideoInfo(); // { currentTime, duration, title, type }
 *   adapter.seek(seconds);
 *   adapter.pause();
 *   adapter.play();
 */
 
class BaseVideoAdapter {
  getVideoInfo() { throw new Error('Not implemented'); }
  seek(seconds) { throw new Error('Not implemented'); }
  pause() { throw new Error('Not implemented'); }
  play() { throw new Error('Not implemented'); }
  isAvailable() { return false; }
}
 
// ─── HTML5 Native Video ───────────────────────────────────────────────────────
class HTML5VideoAdapter extends BaseVideoAdapter {
  constructor(videoEl) {
    super();
    this.video = videoEl;
  }
 
  isAvailable() {
    return !!this.video && this.video.readyState >= 1;
  }
 
  getVideoInfo() {
    return {
      currentTime: this.video.currentTime,
      duration: this.video.duration || 0,
      title: document.title || 'Video',
      type: 'html5',
      paused: this.video.paused,
    };
  }
 
  seek(seconds) {
    this.video.currentTime = Math.max(0, Math.min(seconds, this.video.duration));
  }
 
  pause() { this.video.pause(); }
  play()  { this.video.play(); }
}
 
// ─── YouTube (page-level via yt player API) ───────────────────────────────────
class YouTubeAdapter extends BaseVideoAdapter {
  constructor() {
    super();
    // YouTube exposes a global player via the page's JS
    this._player = this._findPlayer();
  }
 
  _findPlayer() {
    // Try the YouTube desktop SPA player object
    try {
      const el = document.querySelector('#movie_player, .html5-video-player');
      if (el && typeof el.getCurrentTime === 'function') return el;
    } catch (_) {}
    return null;
  }
 
  isAvailable() {
    this._player = this._findPlayer();
    return !!this._player;
  }
 
  getVideoInfo() {
    const videoData = this._player.getVideoData?.() || {};
    return {
      currentTime: this._player.getCurrentTime(),
      duration: this._player.getDuration(),
      title: videoData.title || document.title,
      type: 'youtube',
      paused: this._player.getPlayerState?.() !== 1, // 1 = playing
    };
  }
 
  seek(seconds) {
    this._player.seekTo(Math.max(0, seconds), true);
  }
 
  pause() { this._player.pauseVideo?.(); }
  play()  { this._player.playVideo?.(); }
}
 
// ─── Vimeo ────────────────────────────────────────────────────────────────────
class VimeoAdapter extends BaseVideoAdapter {
  constructor() {
    super();
    this._iframe = document.querySelector('iframe[src*="vimeo.com"]');
    this._state = { currentTime: 0, duration: 0, paused: true };
    if (this._iframe) this._setupMessageBridge();
  }
 
  _setupMessageBridge() {
    // Vimeo player API uses postMessage
    window.addEventListener('message', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (data.event === 'playProgress' || data.event === 'timeupdate') {
          this._state.currentTime = data.data?.seconds ?? this._state.currentTime;
          this._state.duration    = data.data?.duration ?? this._state.duration;
          this._state.paused      = false;
        }
        if (data.event === 'pause') this._state.paused = true;
        if (data.event === 'play')  this._state.paused = false;
      } catch (_) {}
    });
    // Subscribe to events
    this._post({ method: 'addEventListener', value: 'playProgress' });
    this._post({ method: 'addEventListener', value: 'pause' });
    this._post({ method: 'addEventListener', value: 'play' });
  }
 
  _post(data) {
    this._iframe?.contentWindow?.postMessage(JSON.stringify(data), '*');
  }
 
  isAvailable() { return !!this._iframe; }
 
  getVideoInfo() {
    return {
      currentTime: this._state.currentTime,
      duration: this._state.duration,
      title: document.title,
      type: 'vimeo',
      paused: this._state.paused,
    };
  }
 
  seek(seconds) {
    this._post({ method: 'seekTo', value: Math.max(0, seconds) });
  }
 
  pause() { this._post({ method: 'pause' }); }
  play()  { this._post({ method: 'play' }); }
}
 
// ─── Factory ──────────────────────────────────────────────────────────────────
class VideoAdapterFactory {
  /**
   * Detect and return the best available adapter for the current page.
   * Returns null if no video is found.
   */
  static create() {
    // 1. YouTube SPA
    if (window.location.hostname.includes('youtube.com')) {
      const yt = new YouTubeAdapter();
      if (yt.isAvailable()) return yt;
    }
 
    // 2. Vimeo
    if (window.location.hostname.includes('vimeo.com') ||
        document.querySelector('iframe[src*="vimeo.com"]')) {
      const vm = new VimeoAdapter();
      if (vm.isAvailable()) return vm;
    }
 
    // 3. Any HTML5 <video> on the page (pick the largest / most visible)
    const videos = Array.from(document.querySelectorAll('video'))
      .filter(v => v.readyState >= 1 && !v.paused || v.duration > 0);
 
    if (videos.length > 0) {
      // Prefer the video with the largest rendered area (most likely the main one)
      const primary = videos.reduce((best, v) =>
        (v.offsetWidth * v.offsetHeight) > (best.offsetWidth * best.offsetHeight) ? v : best
      );
      return new HTML5VideoAdapter(primary);
    }
 
    // 4. Fallback: first <video> even if not ready
    const anyVideo = document.querySelector('video');
    if (anyVideo) return new HTML5VideoAdapter(anyVideo);
 
    return null;
  }
 
  /** Re-detect (useful after page navigation in SPAs) */
  static refresh() {
    return VideoAdapterFactory.create();
  }
}
 
// Export for use as ES module or browser global
// VideoAdapterFactory available in bundle scope
/**
 * whereAmI.js
 * Core logic for the "Where Am I?" feature.
 *
 * Responsibilities:
 *   - Define catch-up window options
 *   - Calculate the time range to summarize
 *   - Format timestamps for display
 *   - Generate a summary request payload (to be fulfilled by AI or transcript lookup)
 *   - Coordinate with a VideoAdapter instance
 *
 * Designed to be framework-agnostic and easily imported into any extension.
 */
 
// ─── Constants ────────────────────────────────────────────────────────────────
 
const CATCHUP_OPTIONS = [
  { id: 'last30s',   label: 'Last 30 seconds',  seconds: 30 },
  { id: 'last2min',  label: 'Last 2 minutes',   seconds: 120 },
  { id: 'last5min',  label: 'Last 5 minutes',   seconds: 300 },
  { id: 'last10min', label: 'Last 10 minutes',  seconds: 600 },
  { id: 'fromStart', label: 'Start → Now',       seconds: null }, // null = from 0
];
 
// ─── Helpers ──────────────────────────────────────────────────────────────────
 
/**
 * Format seconds into HH:MM:SS or MM:SS
 */
function formatTime(totalSeconds) {
  const s = Math.floor(totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  }
  return `${m}:${String(sec).padStart(2, '0')}`;
}
 
/**
 * Given a catch-up option and current video time, return the window's start/end.
 */
function calculateWindow(option, currentTime) {
  const end = currentTime;
  const start = option.seconds === null
    ? 0
    : Math.max(0, currentTime - option.seconds);
  return { start, end };
}
 
// ─── Main Class ───────────────────────────────────────────────────────────────
 
class WhereAmI {
  /**
   * @param {BaseVideoAdapter} adapter - A VideoAdapter instance
   * @param {object} options
   * @param {Function} options.onSummaryReady - Called with a SummaryResult when ready
   * @param {Function} options.onError        - Called with an error message string
   */
  constructor(adapter, { onSummaryReady, onError } = {}) {
    this.adapter = adapter;
    this.onSummaryReady = onSummaryReady || (() => {});
    this.onError = onError || console.error;
  }
 
  /** Returns the list of catch-up options (for rendering the UI) */
  static getOptions() {
    return CATCHUP_OPTIONS;
  }
 
  /**
   * Main entry point. Call when the user picks a catch-up option.
   * @param {string} optionId - One of the CATCHUP_OPTIONS ids
   * @returns {SummaryRequest} - The request object (can be passed to an AI layer)
   */
  buildRequest(optionId) {
    if (!this.adapter || !this.adapter.isAvailable()) {
      this.onError('No video found on this page.');
      return null;
    }
 
    const option = CATCHUP_OPTIONS.find(o => o.id === optionId);
    if (!option) {
      this.onError(`Unknown option: ${optionId}`);
      return null;
    }
 
    const info = this.adapter.getVideoInfo();
    const { start, end } = calculateWindow(option, info.currentTime);
 
    /** @type {SummaryRequest} */
    const request = {
      optionId,
      optionLabel:    option.label,
      videoTitle:     info.title,
      videoType:      info.type,
      currentTime:    info.currentTime,
      windowStart:    start,
      windowEnd:      end,
      windowDuration: end - start,
      formattedStart: formatTime(start),
      formattedEnd:   formatTime(end),
      totalDuration:  info.duration,
      // Hint for AI / transcript layer:
      prompt: this._buildPrompt(info.title, start, end, option.label),
    };
 
    return request;
  }
 
  /**
   * Builds a natural-language prompt for an AI summarizer.
   * The extension's AI layer should use request.prompt as the user message.
   */
  _buildPrompt(title, start, end, optionLabel) {
    return (
      `I'm watching "${title}". ` +
      `Give me a concise, plain-English catch-up summary of what happened ` +
      `between ${formatTime(start)} and ${formatTime(end)} (${optionLabel}). ` +
      `Use 3–5 bullet points. Focus on the key ideas, actions, or events. ` +
      `Avoid filler. Write as if briefing someone with ADHD who just looked away from the screen.`
    );
  }
 
  /**
   * Deliver a pre-built summary result to the registered callback.
   * Call this from the AI / transcript layer once the summary text is ready.
   *
   * @param {SummaryRequest} request - The original request object
   * @param {string} summaryText     - The summary text (markdown bullets OK)
   */
  deliverSummary(request, summaryText) {
    /** @type {SummaryResult} */
    const result = {
      ...request,
      summaryText,
      deliveredAt: Date.now(),
    };
    this.onSummaryReady(result);
  }
 
  /**
   * Convenience: pause the video while the user reads the summary.
   */
  pauseForSummary() {
    this.adapter?.pause();
  }
 
  /**
   * Resume the video.
   */
  resume() {
    this.adapter?.play();
  }
}
 
// ─── Exports ──────────────────────────────────────────────────────────────────
 
// WhereAmI available in bundle scope
 
/**
 * @typedef {object} SummaryRequest
 * @property {string} optionId
 * @property {string} optionLabel
 * @property {string} videoTitle
 * @property {string} videoType
 * @property {number} currentTime
 * @property {number} windowStart
 * @property {number} windowEnd
 * @property {number} windowDuration
 * @property {string} formattedStart
 * @property {string} formattedEnd
 * @property {number} totalDuration
 * @property {string} prompt
 *
 * @typedef {SummaryRequest & { summaryText: string, deliveredAt: number }} SummaryResult
 */
/**
 * summaryProvider.js
 * Supports both Anthropic (Claude) and OpenRouter API keys.
 *
 * Auto-detects which provider to use based on the key prefix:
 *   sk-ant-...   → Anthropic
 *   sk-or-...    → OpenRouter
 *
 * To store your key (run in the extension's Service Worker console):
 *   chrome.storage.local.set({ claudeApiKey: 'sk-ant-...' });  // Anthropic
 *   chrome.storage.local.set({ claudeApiKey: 'sk-or-...' });   // OpenRouter
 */
 
const SYSTEM_PROMPT = `You are a concise study assistant helping ADHD students quickly re-orient themselves while watching educational videos. When given a catch-up request, produce a tight, scannable bullet-point summary. Rules:
- 3 to 5 bullets max
- Each bullet 15 words or less
- Plain, active language (no "the video explains...")
- Bold the single most important concept per bullet using **word**
- End with one "Re-entry tip:" sentence telling them what to listen for next`;
 
// ── Anthropic provider ────────────────────────────────────────────────────────
class AnthropicProvider {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.model  = 'claude-sonnet-4-20250514';
  }
 
  async summarize(request) {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 400,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: request.prompt }],
      }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || `Anthropic API error ${response.status}`);
    }
    const data = await response.json();
    return data.content?.[0]?.text?.trim() || 'No summary available.';
  }
}
 
// ── OpenRouter provider ───────────────────────────────────────────────────────
class OpenRouterProvider {
  constructor(apiKey) {
    this.apiKey = apiKey;
    this.model  = 'anthropic/claude-sonnet-4'; // change to any OpenRouter model
  }
 
  async summarize(request) {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 400,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user',   content: request.prompt },
        ],
      }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || `OpenRouter API error ${response.status}`);
    }
    const data = await response.json();
    return data.choices?.[0]?.message?.content?.trim() || 'No summary available.';
  }
}
 
// ── Mock provider (no key needed) ────────────────────────────────────────────
class MockSummaryProvider {
  async summarize(request) {
    await new Promise(r => setTimeout(r, 900));
    const { formattedStart, formattedEnd } = request;
    return (
      `• **Introduction** covered at ${formattedStart} - topic was set up\n` +
      `• **Key concept** explained with an example around the midpoint\n` +
      `• **Supporting detail** added just before ${formattedEnd}\n` +
      `• The presenter **emphasized** this will appear again later\n\n` +
      `Re-entry tip: Listen for the transition phrase after the concept recap.`
    );
  }
}
 
// ── Auto-detecting factory ────────────────────────────────────────────────────
/**
 * Returns the right provider based on the key prefix.
 *
 * Usage:
 *   const provider = ClaudeSummaryProvider.fromKey('sk-ant-...');
 *   const provider = ClaudeSummaryProvider.fromKey('sk-or-...');
 *   const provider = ClaudeSummaryProvider.fromKey('');  // returns MockSummaryProvider
 */
class ClaudeSummaryProvider {
  static fromKey(apiKey) {
    if (!apiKey) return new MockSummaryProvider();
    if (apiKey.startsWith('sk-ant-')) return new AnthropicProvider(apiKey);
    if (apiKey.startsWith('sk-or-'))  return new OpenRouterProvider(apiKey);
    // Unknown prefix — try Anthropic as default
    console.warn('[WhereAmI] Unrecognised API key prefix, trying Anthropic.');
    return new AnthropicProvider(apiKey);
  }
}
 
// ClaudeSummaryProvider available in bundle scope
/**
 * contentScript.js
 * Extension entry point — injected into every page by the browser.
 *
 * Responsibilities:
 *   1. Detect video on the page (with retry for SPAs)
 *   2. Inject the widget UI
 *   3. Wire up WhereAmI core + ClaudeSummaryProvider
 *   4. Handle YouTube SPA navigation (yt-navigate-finish)
 *
 * manifest.json snippet:
 *   "content_scripts": [{
 *     "matches": ["<all_urls>"],
 *     "js": [
 *       "adapters/videoAdapter.js",
 *       "core/whereAmI.js",
 *       "core/summaryProvider.js",
 *       "ui/contentScript.js"
 *     ],
 *     "css": ["ui/widget.css"],
 *     "run_at": "document_idle"
 *   }]
 */
 
(function () {
  'use strict';
 
  const WIDGET_ID = 'whereami-widget';
  let widget = null;
  let whereAmI = null;
  let provider = null;
 
  // ── 1. Initialise once a video is found ────────────────────────────────────
  function init() {
    if (document.getElementById(WIDGET_ID)) return; // already injected
 
    const adapter = VideoAdapterFactory.create();
    if (!adapter) {
      // Retry for lazy-loaded or SPA videos
      setTimeout(init, 2000);
      return;
    }
 
    // Retrieve API key from extension storage
    chrome.storage.local.get('claudeApiKey', ({ claudeApiKey }) => {
      // Auto-detects Anthropic (sk-ant-...) or OpenRouter (sk-or-...) from key prefix
      provider = ClaudeSummaryProvider.fromKey(claudeApiKey || '');
 
      whereAmI = new WhereAmI(adapter, {
        onSummaryReady: showSummary,
        onError:        showError,
      });
 
      injectWidget();
      wireEvents();
    });
  }
 
  // ── 2. Inject widget HTML ──────────────────────────────────────────────────
  function injectWidget() {
    widget = document.createElement('div');
    widget.id = WIDGET_ID;
    widget.setAttribute('role', 'complementary');
    widget.setAttribute('aria-label', 'Where Am I — video catch-up');
    widget.innerHTML = getWidgetHTML();
    document.body.appendChild(widget);
  }
 
  function getWidgetHTML() {
    const opts = WhereAmI.getOptions().map(o => `
      <button class="wai-opt ${o.id === 'fromStart' ? 'wai-opt--special' : ''}"
              data-id="${o.id}"
              aria-label="Catch up: ${o.label}">
        ${o.label}
      </button>`).join('');
 
    return `
      <div class="wai-trigger-wrap">
        <button class="wai-btn" id="wai-open" aria-haspopup="true" aria-expanded="false">
          🧭 Where am I?
        </button>
      </div>
 
      <div class="wai-panel" id="wai-panel" aria-hidden="true" role="menu">
        <div class="wai-panel-label">Catch me up on the last…</div>
        <div class="wai-opts">${opts}</div>
      </div>
 
      <div class="wai-summary" id="wai-summary" aria-live="polite" aria-hidden="true">
        <div class="wai-summary-header">
          <span class="wai-summary-tag" id="wai-tag"></span>
          <button class="wai-close" id="wai-close" aria-label="Close summary">✕</button>
        </div>
        <div class="wai-summary-range" id="wai-range"></div>
        <div class="wai-summary-body" id="wai-body"></div>
        <div class="wai-summary-actions">
          <button class="wai-action" id="wai-resume">▶ Resume</button>
          <button class="wai-action wai-action--primary" id="wai-new">↺ New window</button>
        </div>
      </div>`;
  }
 
  // ── 3. Wire events ─────────────────────────────────────────────────────────
  function wireEvents() {
    const openBtn  = widget.querySelector('#wai-open');
    const panel    = widget.querySelector('#wai-panel');
    const summary  = widget.querySelector('#wai-summary');
 
    // Toggle options panel
    openBtn.addEventListener('click', () => {
      const isOpen = panel.getAttribute('aria-hidden') === 'false';
      panel.setAttribute('aria-hidden', isOpen ? 'true' : 'false');
      openBtn.setAttribute('aria-expanded', String(!isOpen));
      summary.setAttribute('aria-hidden', 'true');
    });
 
    // Option click
    widget.querySelectorAll('.wai-opt').forEach(btn => {
      btn.addEventListener('click', async () => {
        panel.setAttribute('aria-hidden', 'true');
        openBtn.setAttribute('aria-expanded', 'false');
 
        const request = whereAmI.buildRequest(btn.dataset.id);
        if (!request) return;
 
        whereAmI.pauseForSummary();
        showLoading(request);
 
        try {
          const text = await provider.summarize(request);
          whereAmI.deliverSummary(request, text);
        } catch (err) {
          showError(err.message);
        }
      });
    });
 
    // Close
    widget.querySelector('#wai-close').addEventListener('click', () => {
      summary.setAttribute('aria-hidden', 'true');
    });
 
    // Resume
    widget.querySelector('#wai-resume').addEventListener('click', () => {
      whereAmI.resume();
      summary.setAttribute('aria-hidden', 'true');
    });
 
    // New window
    widget.querySelector('#wai-new').addEventListener('click', () => {
      summary.setAttribute('aria-hidden', 'true');
      panel.setAttribute('aria-hidden', 'false');
      openBtn.setAttribute('aria-expanded', 'true');
    });
  }
 
  // ── 4. UI helpers ──────────────────────────────────────────────────────────
  function showLoading(request) {
    const summary = widget.querySelector('#wai-summary');
    widget.querySelector('#wai-tag').textContent   = request.optionLabel;
    widget.querySelector('#wai-range').innerHTML   =
      `${request.formattedStart} → ${request.formattedEnd}`;
    widget.querySelector('#wai-body').innerHTML    =
      '<span class="wai-spinner"></span> Generating catch-up…';
    summary.setAttribute('aria-hidden', 'false');
  }
 
  function showSummary(result) {
    widget.querySelector('#wai-body').innerHTML = renderMarkdown(result.summaryText);
  }
 
  function showError(msg) {
    widget.querySelector('#wai-body').innerHTML =
      `<span class="wai-error">⚠ ${msg}</span>`;
  }
 
  // Very lightweight markdown → HTML (bullets + bold)
  function renderMarkdown(text) {
    return text.split('\n')
      .filter(l => l.trim())
      .map(line => {
        const safe = line
          .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
        const withBold = safe.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        if (/^[•\-\*]/.test(line)) {
          return `<div class="wai-bullet">${withBold.replace(/^[•\-\*]\s*/,'')}</div>`;
        }
        if (line.startsWith('🎯')) {
          return `<div class="wai-reentry">${withBold}</div>`;
        }
        return `<p>${withBold}</p>`;
      }).join('');
  }
 
  // ── 5. SPA navigation support (YouTube, etc.) ─────────────────────────────
  document.addEventListener('yt-navigate-finish', () => {
    const existing = document.getElementById(WIDGET_ID);
    if (existing) existing.remove();
    setTimeout(init, 1500);
  });
 
  // ── Boot ───────────────────────────────────────────────────────────────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
 
})();