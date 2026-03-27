(() => {
  const STYLE_ID = "ae-blur-yt-style";
  const TOGGLE_ID = "ae-blur-yt-toggle";
  const MODAL_ID = "ae-blur-yt-modal";
  const BLUR_ROOT_CLASS = "ae-blurred";
  const BLUR_CSS = `
    .ae-blurred #secondary,
    .ae-blurred ytd-compact-video-renderer,
    .ae-blurred ytd-endscreen-element-renderer,
    .ae-blurred .ytp-endscreen-content {
      filter: blur(8px) !important;
      transition: filter 0.3s ease;
    }
  `;

  let isBlurred = true;
  let observer = null;
  let debounceTimer = null;

  function isWatchPage() {
    return /:\/\/www\.youtube\.com\/watch/.test(location.href);
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      ${BLUR_CSS}

      #${TOGGLE_ID} {
        position: fixed;
        right: 16px;
        bottom: 84px;
        z-index: 2147483647;
        width: 36px;
        height: 36px;
        border: none;
        border-radius: 999px;
        background: #2f6f5e;
        color: #fff;
        font: 700 16px/1 system-ui, -apple-system, Segoe UI, sans-serif;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        pointer-events: all;
        box-shadow: 0 8px 22px rgba(0, 0, 0, 0.28);
      }

      #${TOGGLE_ID}:focus-visible {
        outline: 3px solid #8fdcc0;
        outline-offset: 2px;
      }

      #${MODAL_ID} {
        position: fixed;
        inset: 0;
        z-index: 2147483646;
        background: rgba(0, 0, 0, 0.45);
        display: grid;
        place-items: center;
      }

      #${MODAL_ID}[hidden] { display: none !important; }

      #${MODAL_ID} .ae-blur-dialog {
        width: min(430px, calc(100vw - 24px));
        border-radius: 16px;
        border: 1px solid #2d3d36;
        background: #121816;
        color: #e8f0ec;
        padding: 16px;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35);
      }

      #${MODAL_ID} .ae-blur-message {
        margin: 0 0 14px;
        font: 600 0.95rem/1.4 system-ui, -apple-system, Segoe UI, sans-serif;
      }

      #${MODAL_ID} .ae-blur-actions {
        display: flex;
        justify-content: flex-end;
        gap: 10px;
      }

      #${MODAL_ID} .ae-blur-btn {
        min-height: 40px;
        border-radius: 10px;
        border: 1px solid transparent;
        padding: 0 14px;
        cursor: pointer;
        font: 600 0.9rem/1 system-ui, -apple-system, Segoe UI, sans-serif;
      }

      #${MODAL_ID} .ae-blur-stay {
        background: transparent;
        border-color: #2d3d36;
        color: #e8f0ec;
      }

      #${MODAL_ID} .ae-blur-show {
        background: #2f6f5e;
        color: #fff;
      }
    `;
    document.documentElement.appendChild(style);
  }

  function applyBlurState() {
    document.documentElement.classList.toggle(BLUR_ROOT_CLASS, isBlurred && isWatchPage());
    const btn = document.getElementById(TOGGLE_ID);
    if (!btn) return;
    btn.textContent = isBlurred ? "👁" : "🙈";
    btn.title = isBlurred ? "Show suggestions" : "Blur suggestions";
    btn.setAttribute("aria-label", btn.title);
  }

  function ensureToggle() {
    let btn = document.getElementById(TOGGLE_ID);
    if (btn) return btn;
    btn = document.createElement("button");
    btn.id = TOGGLE_ID;
    btn.type = "button";
    btn.addEventListener("click", onToggleClick);
    document.body.appendChild(btn);
    return btn;
  }

  function ensureModal() {
    let modal = document.getElementById(MODAL_ID);
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = MODAL_ID;
    modal.hidden = true;
    modal.innerHTML = `
      <div class="ae-blur-dialog" role="dialog" aria-modal="true" aria-labelledby="ae-blur-msg">
        <p class="ae-blur-message" id="ae-blur-msg">Are you sure you want to browse other videos?</p>
        <div class="ae-blur-actions">
          <button type="button" class="ae-blur-btn ae-blur-stay">Stay Focused</button>
          <button type="button" class="ae-blur-btn ae-blur-show">Show Suggestions</button>
        </div>
      </div>
    `;
    modal.querySelector(".ae-blur-stay").addEventListener("click", () => {
      modal.hidden = true;
      isBlurred = true;
      applyBlurState();
    });
    modal.querySelector(".ae-blur-show").addEventListener("click", () => {
      modal.hidden = true;
      isBlurred = false;
      applyBlurState();
    });
    document.body.appendChild(modal);
    return modal;
  }

  function onToggleClick() {
    if (!isWatchPage()) return;
    if (!isBlurred) {
      isBlurred = true;
      applyBlurState();
      return;
    }
    ensureModal().hidden = false;
  }

  function cleanupUi() {
    document.getElementById(TOGGLE_ID)?.remove();
    document.getElementById(MODAL_ID)?.remove();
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

  function setupForPage() {
    cleanupUi();
    if (!isWatchPage()) {
      document.documentElement.classList.remove(BLUR_ROOT_CLASS);
      if (observer) observer.disconnect();
      observer = null;
      return;
    }
    injectStyles();
    isBlurred = true;
    ensureToggle();
    ensureModal();
    applyBlurState();
    reconnectObserver();
  }

  setupForPage();
  window.addEventListener("yt-navigate-finish", () => {
    reconnectObserver();
    setupForPage();
  });
})();
