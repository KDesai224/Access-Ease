/**
 * summaryProvider.js
 * Connects the WhereAmI core to Claude (Anthropic API) for AI-generated summaries.
 *
 * In a real extension this would run in the background service worker where
 * the API key is securely stored.  For the demo / standalone version it reads
 * the key from window.ANTHROPIC_API_KEY.
 *
 * Usage:
 *   const provider = new ClaudeSummaryProvider();
 *   const summaryText = await provider.summarize(request);
 */

class ClaudeSummaryProvider {
  constructor({ apiKey } = {}) {
    // In an extension: chrome.storage.local.get('apiKey')
    this.apiKey = apiKey || window.ANTHROPIC_API_KEY || '';
    this.model  = 'claude-sonnet-4-20250514';
  }

  /**
   * @param {SummaryRequest} request
   * @returns {Promise<string>} summary text
   */
  async summarize(request) {
    const systemPrompt = `You are a concise study assistant helping ADHD students quickly re-orient themselves while watching educational videos. When given a catch-up request, produce a tight, scannable bullet-point summary. Rules:
- 3 to 5 bullets max
- Each bullet ≤ 15 words
- Plain, active language (no "the video explains…")
- Bold the single most important concept per bullet
- End with one "🎯 Re-entry tip:" sentence telling them what to listen for next`;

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
        system: systemPrompt,
        messages: [{ role: 'user', content: request.prompt }],
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || `API error ${response.status}`);
    }

    const data = await response.json();
    return data.content?.[0]?.text?.trim() || 'No summary available.';
  }
}

/**
 * Mock provider for testing / demo without an API key.
 */
class MockSummaryProvider {
  async summarize(request) {
    await new Promise(r => setTimeout(r, 900)); // simulate latency
    const { formattedStart, formattedEnd, optionLabel, videoTitle } = request;
    return (
      `• **Introduction** covered at ${formattedStart} — topic was set up\n` +
      `• **Key concept** explained with an example around the midpoint\n` +
      `• **Supporting detail** added just before ${formattedEnd}\n` +
      `• The presenter **emphasized** this will appear again later\n\n` +
      `🎯 Re-entry tip: Listen for the transition phrase after the concept recap.`
    );
  }
}

if (typeof module !== 'undefined') {
  module.exports = { ClaudeSummaryProvider, MockSummaryProvider };
} else {
  window.ClaudeSummaryProvider = ClaudeSummaryProvider;
  window.MockSummaryProvider   = MockSummaryProvider;
}
