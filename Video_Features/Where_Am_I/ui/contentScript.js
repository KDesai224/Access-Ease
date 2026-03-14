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
 