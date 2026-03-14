# 🧭 Where Am I? — ADHD Video Focus Feature

A "Where Am I?" button that gives ADHD students instant catch-up summaries
for any video — without needing to rewind.

---

## Features

- **5 catch-up windows**: Last 30s, 2min, 5min, 10min, or Start → Now
- **Works everywhere**: YouTube, Vimeo, native HTML5 video, any browser video
- **AI-powered**: Claude generates tight 3–5 bullet summaries
- **Pause-on-open**: Video pauses automatically while you read
- **Re-entry tip**: Each summary ends with a "what to listen for next" hint

---

## File Structure

```
where-am-i-feature/
├── adapters/
│   └── videoAdapter.js        # Detects + wraps YouTube / HTML5 / Vimeo
├── core/
│   ├── whereAmI.js            # Time-window logic + AI prompt builder
│   └── summaryProvider.js     # Claude API integration (+ mock fallback)
├── ui/
│   ├── contentScript.js       # Extension entry point (injected into pages)
│   └── widget.css             # Floating widget stylesheet
├── demo.html                  # Standalone interactive demo (open in browser)
├── manifest.json              # Chrome extension manifest v3
└── README.md
```

---

## Quick Start (Demo)

1. Open `demo.html` in a browser
2. Play the sample video and jump to a timestamp
3. Click **🧭 Where am I?** and pick a window
4. Read the catch-up summary

For live AI summaries, set `window.ANTHROPIC_API_KEY = 'sk-ant-...'` in the
browser console before clicking.

---

## Extension Integration

### Load unpacked in Chrome

1. Copy this folder into your extension project
2. Add your `manifest.json` content scripts (already done in `manifest.json`)
3. Go to `chrome://extensions` → Enable Developer Mode → Load Unpacked
4. Store the user's Claude API key:
   ```js
   chrome.storage.local.set({ claudeApiKey: 'sk-ant-...' });
   ```
5. Visit any page with a video — the 🧭 button appears in the bottom-right corner

### Adding to an existing extension

If you already have a manifest, add to your `content_scripts`:

```json
{
  "js": [
    "adapters/videoAdapter.js",
    "core/whereAmI.js",
    "core/summaryProvider.js",
    "ui/contentScript.js"
  ],
  "css": ["ui/widget.css"]
}
```

### Using the core modules directly

```js
// 1. Detect video
const adapter = VideoAdapterFactory.create();

// 2. Build a catch-up request
const wai = new WhereAmI(adapter, {
  onSummaryReady: (result) => console.log(result.summaryText),
  onError:        (msg)    => console.error(msg),
});
const request = wai.buildRequest('last5min');

// 3. Get summary from AI
const provider = new ClaudeSummaryProvider({ apiKey: 'sk-ant-...' });
const text = await provider.summarize(request);
wai.deliverSummary(request, text);
```

---

## Video Platform Support

| Platform | Adapter | Notes |
|---|---|---|
| YouTube (desktop) | `YouTubeAdapter` | Uses `#movie_player` JS API |
| HTML5 `<video>` | `HTML5VideoAdapter` | Any site with native video |
| Vimeo | `VimeoAdapter` | postMessage bridge |
| Locally-served video | `HTML5VideoAdapter` | Same as HTML5 |
| iframe embeds | `HTML5VideoAdapter` | If same-origin |

To add a new platform: extend `BaseVideoAdapter`, implement the 5 methods,
and add a detection check in `VideoAdapterFactory.create()`.

---

## Architecture Notes

- **No framework dependency** — plain ES5-compatible JS
- **Adapter pattern** — new video sources = new adapter class, zero other changes
- **Strategy pattern** — swap `MockSummaryProvider` ↔ `ClaudeSummaryProvider` freely
- **Event-driven** — `onSummaryReady` callback decouples AI from UI
- **SPA-aware** — listens for `yt-navigate-finish` and re-initialises
