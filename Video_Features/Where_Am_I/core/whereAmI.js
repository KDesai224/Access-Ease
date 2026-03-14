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

if (typeof module !== 'undefined') {
  module.exports = { WhereAmI, CATCHUP_OPTIONS, formatTime, calculateWindow };
} else {
  window.WhereAmI = WhereAmI;
  window.CATCHUP_OPTIONS = CATCHUP_OPTIONS;
  window.formatTime = formatTime;
}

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
