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
 
if (typeof module !== 'undefined') {
  module.exports = { ClaudeSummaryProvider, AnthropicProvider, OpenRouterProvider, MockSummaryProvider };
} else {
  window.ClaudeSummaryProvider  = ClaudeSummaryProvider;
  window.AnthropicProvider      = AnthropicProvider;
  window.OpenRouterProvider     = OpenRouterProvider;
  window.MockSummaryProvider    = MockSummaryProvider;
}