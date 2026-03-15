// ============================================================
//  WHERE AM I? — Full Bundle
//  Includes: videoAdapter, transcriptFetcher, whereAmI core,
//            summaryProvider, contentScript
// ============================================================
 
// ─────────────────────────────────────────────────────────────
//  1. VIDEO ADAPTER
// ─────────────────────────────────────────────────────────────
 
class BaseVideoAdapter {
  getVideoInfo() { throw new Error('Not implemented'); }
  seek(seconds)  { throw new Error('Not implemented'); }
  pause()        { throw new Error('Not implemented'); }
  play()         { throw new Error('Not implemented'); }
  isAvailable()  { return false; }
}
 
class HTML5VideoAdapter extends BaseVideoAdapter {
  constructor(videoEl) { super(); this.video = videoEl; }
 
  isAvailable() { return !!this.video && this.video.readyState >= 1; }
 
  getVideoInfo() {
    return {
      currentTime: this.video.currentTime,
      duration:    this.video.duration || 0,
      title:       document.title || 'Video',
      type:        'html5',
      paused:      this.video.paused,
    };
  }
 
  seek(seconds)  { this.video.currentTime = Math.max(0, Math.min(seconds, this.video.duration)); }
  pause()        { this.video.pause(); }
  play()         { this.video.play(); }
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
    return {
      currentTime: this._player.getCurrentTime(),
      duration:    this._player.getDuration(),
      title:       videoData.title || document.title,
      videoId:     videoData.video_id || this._getVideoIdFromUrl(),
      type:        'youtube',
      paused:      this._player.getPlayerState?.() !== 1,
    };
  }
 
  _getVideoIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('v') || '';
  }
 
  seek(seconds)  { this._player.seekTo(Math.max(0, seconds), true); }
  pause()        { this._player.pauseVideo?.(); }
  play()         { this._player.playVideo?.(); }
}
 
class VideoAdapterFactory {
  static create() {
    if (window.location.hostname.includes('youtube.com')) {
      const yt = new YouTubeAdapter();
      if (yt.isAvailable()) return yt;
    }
    const videos = Array.from(document.querySelectorAll('video'))
      .filter(v => v.readyState >= 1 || v.duration > 0);
    if (videos.length > 0) {
      const primary = videos.reduce((best, v) =>
        (v.offsetWidth * v.offsetHeight) > (best.offsetWidth * best.offsetHeight) ? v : best
      );
      return new HTML5VideoAdapter(primary);
    }
    const anyVideo = document.querySelector('video');
    if (anyVideo) return new HTML5VideoAdapter(anyVideo);
    return null;
  }
}
 
// ─────────────────────────────────────────────────────────────
//  2. YOUTUBE TRANSCRIPT FETCHER
// ─────────────────────────────────────────────────────────────
 
class YouTubeTranscriptFetcher {
  static async fetchTranscript(videoId) {
    if (!videoId) return null;
    try {
      const pageRes  = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
        credentials: 'omit',
        headers: { 'Accept-Language': 'en-US,en;q=0.9' },
      });
      const pageHtml = await pageRes.text();
 
      // Try multiple patterns — YouTube changes its page structure periodically
      const patterns = [
        /"captions":\s*(\{"playerCaptionsTracklistRenderer".*?\})\s*,\s*"videoDetails"/s,
        /"playerCaptionsTracklistRenderer":\s*(\{.*?"captionTracks".*?\})\s*(?:,|\})/s,
        /playerCaptionsTracklistRenderer":({"captionTracks".*?}),"/s,
      ];
 
      let captionsJson = null;
      for (const pattern of patterns) {
        const match = pageHtml.match(pattern);
        if (!match) continue;
        try {
          const raw = match[1].startsWith('{"playerCaptions')
            ? match[1]
            : `{"playerCaptionsTracklistRenderer":${match[1]}}`;
          captionsJson = JSON.parse(raw);
          break;
        } catch (_) { continue; }
      }
 
      // Last resort: find any baseUrl that looks like a timedtext URL
      if (!captionsJson) {
        const urlMatch = pageHtml.match(/"baseUrl":"(https:\/\/www\.youtube\.com\/api\/timedtext[^"]+)"/);
        if (urlMatch) {
          const captionRes = await fetch(urlMatch[1].replace(/\\u0026/g, '&'));
          const captionXml = await captionRes.text();
          return YouTubeTranscriptFetcher._parseXml(captionXml);
        }
        console.warn('[WhereAmI] Could not find caption tracks in page source.');
        return null;
      }
 
      const tracks = captionsJson?.playerCaptionsTracklistRenderer?.captionTracks
                  || captionsJson?.captionTracks;
      if (!tracks || tracks.length === 0) return null;
 
      // Prefer manual English, then auto-generated English, then first available
      const track = tracks.find(t => t.languageCode === 'en' && t.kind !== 'asr')
                 || tracks.find(t => t.languageCode === 'en')
                 || tracks[0];
      if (!track?.baseUrl) return null;
 
      const cleanUrl   = track.baseUrl.replace(/\\u0026/g, '&');
      const captionRes = await fetch(cleanUrl);
      const captionXml = await captionRes.text();
      return YouTubeTranscriptFetcher._parseXml(captionXml);
 
    } catch (err) {
      console.warn('[WhereAmI] Transcript fetch failed:', err.message);
      return null;
    }
  }
 
  static _parseXml(xml) {
    const segments = [];
    const regex    = /<text start="([\d.]+)"(?:[^>]*dur="([\d.]+)")?[^>]*>([\s\S]*?)<\/text>/g;
    let match;
    while ((match = regex.exec(xml)) !== null) {
      const text = match[3]
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/<[^>]+>/g, '').trim();
      if (text) segments.push({ start: parseFloat(match[1]), duration: parseFloat(match[2] || '2'), text });
    }
    return segments.length > 0 ? segments : null;
  }
 
  static extractWindow(segments, startSeconds, endSeconds) {
    if (!segments) return null;
    let inWindow = segments.filter(s => s.start >= startSeconds && s.start <= endSeconds);
    if (inWindow.length === 0) {
      inWindow = segments.filter(s => s.start <= endSeconds).slice(-8);
    }
    return inWindow.map(s => s.text).join(' ') || null;
  }
}
 
// ─────────────────────────────────────────────────────────────
//  3. WHERE AM I CORE
// ─────────────────────────────────────────────────────────────
 
const CATCHUP_OPTIONS = [
  { id: 'last30s',   label: 'Last 30 seconds', seconds: 30 },
  { id: 'last2min',  label: 'Last 2 minutes',  seconds: 120 },
  { id: 'last5min',  label: 'Last 5 minutes',  seconds: 300 },
  { id: 'last10min', label: 'Last 10 minutes', seconds: 600 },
  { id: 'fromStart', label: 'Start to Now',    seconds: null },
];
 
function formatTime(totalSeconds) {
  const s   = Math.floor(totalSeconds);
  const h   = Math.floor(s / 3600);
  const m   = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
  return `${m}:${String(sec).padStart(2,'0')}`;
}
 
function calculateWindow(option, currentTime) {
  const end   = currentTime;
  const start = option.seconds === null ? 0 : Math.max(0, currentTime - option.seconds);
  return { start, end };
}
 
class WhereAmI {
  constructor(adapter, { onSummaryReady, onError } = {}) {
    this.adapter        = adapter;
    this.onSummaryReady = onSummaryReady || (() => {});
    this.onError        = onError || console.error;
  }
 
  static getOptions() { return CATCHUP_OPTIONS; }
 
  buildRequest(optionId) {
    if (!this.adapter || !this.adapter.isAvailable()) {
      this.onError('No video found on this page.');
      return null;
    }
    const option = CATCHUP_OPTIONS.find(o => o.id === optionId);
    if (!option) { this.onError(`Unknown option: ${optionId}`); return null; }
 
    const info           = this.adapter.getVideoInfo();
    const { start, end } = calculateWindow(option, info.currentTime);
 
    return {
      optionId,
      optionLabel:    option.label,
      videoTitle:     info.title,
      videoId:        info.videoId || '',
      videoType:      info.type,
      currentTime:    info.currentTime,
      windowStart:    start,
      windowEnd:      end,
      windowDuration: end - start,
      formattedStart: formatTime(start),
      formattedEnd:   formatTime(end),
      totalDuration:  info.duration,
    };
  }
 
  deliverSummary(request, summaryText) {
    this.onSummaryReady({ ...request, summaryText, deliveredAt: Date.now() });
  }
 
  pauseForSummary() { this.adapter?.pause(); }
  resume()          { this.adapter?.play(); }
}
 
// ─────────────────────────────────────────────────────────────
//  4. SUMMARY PROVIDERS
// ─────────────────────────────────────────────────────────────
 
const SYSTEM_PROMPT = `You are a concise study assistant helping ADHD students quickly re-orient themselves while watching educational videos. Produce a tight, scannable bullet-point summary. Rules:
- 3 to 5 bullets max
- Each bullet 15 words or less
- Plain, active language
- Bold the single most important concept per bullet using **word**
- End with one "Re-entry tip:" sentence telling them what to listen for next`;
 
function buildPrompt(request, transcriptText) {
  const { videoTitle, formattedStart, formattedEnd, optionLabel } = request;
 
  if (transcriptText && transcriptText.trim().length > 20) {
    return (
      `I'm watching a video called "${videoTitle}". ` +
      `Here is the actual transcript from ${formattedStart} to ${formattedEnd} (${optionLabel}):\n\n` +
      `"${transcriptText.slice(0, 3000)}"\n\n` +
      `Give me a concise catch-up summary of this transcript. ` +
      `Use 3-5 bullet points. Bold the key concept per bullet using **word**. End with a Re-entry tip.`
    );
  }
 
  return (
    `I'm watching a video called "${videoTitle}". ` +
    `I need a catch-up for the section from ${formattedStart} to ${formattedEnd} (${optionLabel}). ` +
    `No transcript is available. Based on the video title, give your best estimate of what was likely covered. ` +
    `Clearly note it is an estimate. Bold the key concept per bullet using **word**. End with a Re-entry tip.`
  );
}
 
class AnthropicProvider {
  constructor(apiKey) { this.apiKey = apiKey; this.model = 'claude-sonnet-4-20250514'; }
 
  async summarize(request, transcriptText) {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model:      this.model,
        max_tokens: 400,
        system:     SYSTEM_PROMPT,
        messages:   [{ role: 'user', content: buildPrompt(request, transcriptText) }],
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
 
class OpenRouterProvider {
  constructor(apiKey) { this.apiKey = apiKey; this.model = 'anthropic/claude-sonnet-4'; }
 
  async summarize(request, transcriptText) {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model:      this.model,
        max_tokens: 400,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user',   content: buildPrompt(request, transcriptText) },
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
 
class MockSummaryProvider {
  async summarize(request, transcriptText) {
    await new Promise(r => setTimeout(r, 900));
    const { formattedStart, formattedEnd } = request;
    if (transcriptText) {
      return (
        `• **Transcript found** for this window\n` +
        `• Content begins: "${transcriptText.slice(0, 60)}..."\n` +
        `• **Mock mode** active — add an API key for real summaries\n\n` +
        `Re-entry tip: Add your API key in the Service Worker console to get real AI summaries.`
      );
    }
    return (
      `• **Introduction** covered at ${formattedStart} - topic was set up\n` +
      `• **Key concept** explained with an example around the midpoint\n` +
      `• **Supporting detail** added just before ${formattedEnd}\n` +
      `• The presenter **emphasized** this will appear again later\n\n` +
      `Re-entry tip: Listen for the transition phrase after the concept recap.`
    );
  }
}
 
class ClaudeSummaryProvider {
  static fromKey(apiKey) {
    if (!apiKey) return new MockSummaryProvider();
    if (apiKey.startsWith('sk-ant-')) return new AnthropicProvider(apiKey);
    if (apiKey.startsWith('sk-or-'))  return new OpenRouterProvider(apiKey);
    console.warn('[WhereAmI] Unrecognised API key prefix, trying Anthropic.');
    return new AnthropicProvider(apiKey);
  }
}
 
// ─────────────────────────────────────────────────────────────
//  5. CONTENT SCRIPT
// ─────────────────────────────────────────────────────────────
 
(function () {
  'use strict';
 
  const WIDGET_ID = 'whereami-widget';
  let widget   = null;
  let whereAmI = null;
  let provider = null;
  let transcriptCache = { videoId: null, segments: null };
 
  function init() {
    if (document.getElementById(WIDGET_ID)) return;
    const adapter = VideoAdapterFactory.create();
    if (!adapter) { setTimeout(init, 2000); return; }
 
    chrome.storage.local.get('claudeApiKey', ({ claudeApiKey }) => {
      provider = ClaudeSummaryProvider.fromKey(claudeApiKey || '');
      whereAmI = new WhereAmI(adapter, { onSummaryReady: showSummary, onError: showError });
      injectWidget();
      wireEvents();
 
      // Pre-fetch transcript in background
      const info = adapter.getVideoInfo();
      if (info.videoId) prefetchTranscript(info.videoId);
    });
  }
 
  async function prefetchTranscript(videoId) {
    if (transcriptCache.videoId === videoId) return;
    console.log('[WhereAmI] Fetching transcript for video:', videoId);
    const segments = await YouTubeTranscriptFetcher.fetchTranscript(videoId);
    transcriptCache = { videoId, segments };
    if (segments) {
      console.log(`[WhereAmI] Transcript loaded ✓ — ${segments.length} segments`);
    } else {
      console.warn('[WhereAmI] Transcript unavailable — will use title fallback');
    }
  }
 
  function injectWidget() {
    widget = document.createElement('div');
    widget.id = WIDGET_ID;
    widget.setAttribute('role', 'complementary');
    widget.setAttribute('aria-label', 'Where Am I — video catch-up');
 
    const opts = WhereAmI.getOptions().map(o =>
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
      <div class="wai-summary" id="wai-summary" aria-live="polite" aria-hidden="true">
        <div class="wai-summary-header">
          <span class="wai-summary-tag" id="wai-tag"></span>
          <button class="wai-close" id="wai-close">✕</button>
        </div>
        <div class="wai-summary-range" id="wai-range"></div>
        <div class="wai-transcript-status" id="wai-transcript-status"></div>
        <div class="wai-summary-body" id="wai-body"></div>
        <div class="wai-summary-actions">
          <button class="wai-action" id="wai-resume">▶ Resume</button>
          <button class="wai-action wai-action--primary" id="wai-new">↺ New window</button>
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
        panel.setAttribute('aria-hidden', 'true');
 
        const request = whereAmI.buildRequest(btn.dataset.id);
        if (!request) return;
 
        whereAmI.pauseForSummary();
        showLoading(request);
 
        try {
          if (request.videoId && transcriptCache.videoId !== request.videoId) {
            await prefetchTranscript(request.videoId);
          }
 
          const transcriptText = YouTubeTranscriptFetcher.extractWindow(
            transcriptCache.segments,
            request.windowStart,
            request.windowEnd
          );
 
          const statusEl = widget.querySelector('#wai-transcript-status');
          if (transcriptText) {
            statusEl.textContent = '✓ Using video transcript';
            statusEl.style.color = '#5cf0b4';
          } else {
            statusEl.textContent = '⚠ No transcript — using title as context';
            statusEl.style.color = '#f7c56a';
          }
 
          const text = await provider.summarize(request, transcriptText);
          whereAmI.deliverSummary(request, text);
        } catch (err) {
          showError(err.message);
        }
      });
    });
 
    widget.querySelector('#wai-close').addEventListener('click', () =>
      summary.setAttribute('aria-hidden', 'true')
    );
    widget.querySelector('#wai-resume').addEventListener('click', () => {
      whereAmI.resume();
      summary.setAttribute('aria-hidden', 'true');
    });
    widget.querySelector('#wai-new').addEventListener('click', () => {
      summary.setAttribute('aria-hidden', 'true');
      panel.setAttribute('aria-hidden', 'false');
    });
  }
 
  function showLoading(request) {
    widget.querySelector('#wai-tag').textContent              = request.optionLabel;
    widget.querySelector('#wai-range').textContent            = `${request.formattedStart} → ${request.formattedEnd}`;
    widget.querySelector('#wai-transcript-status').textContent = 'Fetching transcript…';
    widget.querySelector('#wai-transcript-status').style.color = '#7878a0';
    widget.querySelector('#wai-body').innerHTML               = '<span class="wai-spinner"></span> Generating catch-up…';
    widget.querySelector('#wai-summary').setAttribute('aria-hidden', 'false');
  }
 
  function showSummary(result) {
    widget.querySelector('#wai-body').innerHTML = renderMarkdown(result.summaryText);
  }
 
  function showError(msg) {
    widget.querySelector('#wai-body').innerHTML = `<span class="wai-error">⚠ ${msg}</span>`;
  }
 
  function renderMarkdown(text) {
    return text.split('\n').filter(l => l.trim()).map(line => {
      const safe     = line.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      const withBold = safe.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
      if (/^[•\-\*]/.test(line))         return `<div class="wai-bullet">${withBold.replace(/^[•\-\*]\s*/,'')}</div>`;
      if (line.startsWith('Re-entry'))    return `<div class="wai-reentry">${withBold}</div>`;
      return `<p>${withBold}</p>`;
    }).join('');
  }
 
  document.addEventListener('yt-navigate-finish', () => {
    const ex = document.getElementById(WIDGET_ID);
    if (ex) ex.remove();
    transcriptCache = { videoId: null, segments: null };
    setTimeout(init, 1500);
  });
 
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
 
})();