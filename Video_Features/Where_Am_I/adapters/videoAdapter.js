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
if (typeof module !== 'undefined') {
  module.exports = { VideoAdapterFactory, HTML5VideoAdapter, YouTubeAdapter, VimeoAdapter };
} else {
  window.VideoAdapterFactory = VideoAdapterFactory;
}
