(function () {
  "use strict";

  // --- State ---
  let state = {
    bionicActive: false,
    rulerActive: false,
    highlighterActive: false,
    fontSize: 16, // px
    lineHeight: 1.6,
    rulerWidth: 40, // px
    rulerPointerY: null,
    hasUserScrolled: false,
    completionShown: false,
  };

  // --- Detect article-like pages ---
  function isArticlePage() {
    if (document.querySelector("article")) return true;
    const paragraphs = document.querySelectorAll("p");
    let totalText = 0;
    paragraphs.forEach((p) => (totalText += p.textContent.length));
    return paragraphs.length > 3 && totalText > 1000;
  }

  // --- Build the Ease-Bar ---
  function createBar() {
    const bar = document.createElement("div");
    bar.id = "access-ease-bar";
    bar.innerHTML = `
      <div class="ae-left">
        <span class="ae-brand">ACCESS-EASE</span>
        <div class="ae-divider"></div>
        <div class="ae-tools">
          <button class="ae-btn" id="ae-bionic-btn">Bionic Reader</button>
          <div class="ae-ruler-wrap">
            <button class="ae-btn" id="ae-ruler-btn">Reading Ruler</button>
            <div class="ae-popover" id="ae-ruler-popover">
              <div class="ae-popover-row">
                <span class="ae-popover-label">Ruler Width</span>
                <div class="ae-popover-controls">
                  <button class="ae-ctrl-btn" id="ae-rw-dec">−</button>
                  <span class="ae-ctrl-value" id="ae-rw-val">40</span>
                  <button class="ae-ctrl-btn" id="ae-rw-inc">+</button>
                </div>
              </div>
            </div>
          </div>
          <div class="ae-type-wrap">
            <button class="ae-btn" id="ae-type-btn">Type Settings</button>
            <div class="ae-popover" id="ae-type-popover">
              <div class="ae-popover-row">
                <span class="ae-popover-label">Font Size</span>
                <div class="ae-popover-controls">
                  <button class="ae-ctrl-btn" id="ae-fs-dec">−</button>
                  <span class="ae-ctrl-value" id="ae-fs-val">16</span>
                  <button class="ae-ctrl-btn" id="ae-fs-inc">+</button>
                </div>
              </div>
              <div class="ae-popover-row">
                <span class="ae-popover-label">Line Spacing</span>
                <div class="ae-popover-controls">
                  <button class="ae-ctrl-btn" id="ae-lh-dec">−</button>
                  <span class="ae-ctrl-value" id="ae-lh-val">1.6</span>
                  <button class="ae-ctrl-btn" id="ae-lh-inc">+</button>
                </div>
              </div>
            </div>
          </div>
          <button class="ae-btn" id="ae-highlight-btn">Highlighter</button>
        </div>
      </div>
      <div id="ae-reading-progress">
        <div id="ae-reading-progress-fill"></div>
      </div>
    `;
    document.body.appendChild(bar);

    // Ruler element
    const ruler = document.createElement("div");
    ruler.id = "ae-ruler";
    document.body.appendChild(ruler);

    // Dim overlays
    const dimTop = document.createElement("div");
    dimTop.id = "ae-dim-top";
    document.body.appendChild(dimTop);

    const dimBottom = document.createElement("div");
    dimBottom.id = "ae-dim-bottom";
    document.body.appendChild(dimBottom);

    const completionPopup = document.createElement("div");
    completionPopup.id = "ae-completion-popup";
    completionPopup.innerHTML = `
      <div class="ae-completion-backdrop" id="ae-completion-backdrop"></div>
      <div class="ae-completion-card" role="dialog" aria-modal="true" aria-labelledby="ae-completion-title">
        <div class="ae-completion-icon">🏆</div>
        <h3 id="ae-completion-title">Reading Complete!</h3>
        <p>Great focus! You finished the article.</p>
        <button class="ae-completion-close" id="ae-completion-close">Continue</button>
      </div>
    `;
    document.body.appendChild(completionPopup);

    // Show bar with animation
    requestAnimationFrame(() => {
      bar.classList.add("ae-visible");
      document.body.classList.add("ae-bar-active");
    });

    bindEvents();
    initReadingProgress();
  }

  // --- Reading Progress ---
  function updateReadingProgress() {
    const progressFill = document.getElementById("ae-reading-progress-fill");
    if (!progressFill) return;

    const doc = document.documentElement;
    const scrollTop = window.scrollY || doc.scrollTop || 0;
    if (scrollTop > 0) {
      state.hasUserScrolled = true;
    }
    const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
    const progress = maxScroll === 0 ? 1 : Math.min(1, scrollTop / maxScroll);

    progressFill.style.transform = `scaleX(${progress})`;

    if (progress >= 0.999 && state.hasUserScrolled && !state.completionShown) {
      showCompletionPopup();
      state.completionShown = true;
    }
  }

  function showCompletionPopup() {
    const popup = document.getElementById("ae-completion-popup");
    popup.classList.add("ae-completion-visible");
  }

  function hideCompletionPopup() {
    const popup = document.getElementById("ae-completion-popup");
    popup.classList.remove("ae-completion-visible");
  }

  function initReadingProgress() {
    updateReadingProgress();
    window.addEventListener("scroll", updateReadingProgress, { passive: true });
    window.addEventListener("resize", updateReadingProgress);
  }

  // --- Bionic Reading ---
  function applyBionic() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.parentElement.closest("#access-ease-bar")) return NodeFilter.FILTER_REJECT;
        if (node.parentElement.closest("script, style, noscript, code, pre"))
          return NodeFilter.FILTER_REJECT;
        if (node.textContent.trim().length < 2) return NodeFilter.FILTER_REJECT;
        if (node.parentElement.dataset.aeBionic) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    const textNodes = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode);

    textNodes.forEach((textNode) => {
      const text = textNode.textContent;
      const fragment = document.createDocumentFragment();

      // Split by words, preserving whitespace
      const parts = text.split(/(\s+)/);
      parts.forEach((part) => {
        if (/^\s+$/.test(part)) {
          fragment.appendChild(document.createTextNode(part));
          return;
        }
        if (part.length === 0) return;

        const boldLen = Math.max(1, Math.ceil(part.length * 0.4));
        const boldPart = part.slice(0, boldLen);
        const restPart = part.slice(boldLen);

        const wrapper = document.createElement("span");
        wrapper.dataset.aeBionic = "true";

        const b = document.createElement("span");
        b.className = "ae-bionic-bold";
        b.textContent = boldPart;
        wrapper.appendChild(b);

        if (restPart) {
          wrapper.appendChild(document.createTextNode(restPart));
        }

        fragment.appendChild(wrapper);
      });

      textNode.parentNode.replaceChild(fragment, textNode);
    });
  }

  function removeBionic() {
    document.querySelectorAll("[data-ae-bionic]").forEach((el) => {
      el.replaceWith(document.createTextNode(el.textContent));
    });
    // Normalize to merge adjacent text nodes
    document.body.normalize();
  }

  // --- Reading Ruler ---
  function updateRulerPosition(pointerY) {
    const ruler = document.getElementById("ae-ruler");
    const dimTop = document.getElementById("ae-dim-top");
    const dimBottom = document.getElementById("ae-dim-bottom");
    const rulerH = state.rulerWidth;
    const y = pointerY - rulerH / 2;

    ruler.style.transform = `translateY(${y}px)`;
    ruler.style.top = "0px";

    // Dim regions
    dimTop.style.top = "0px";
    dimTop.style.height = Math.max(0, y) + "px";
    dimBottom.style.top = y + rulerH + "px";
    dimBottom.style.height = Math.max(0, window.innerHeight - y - rulerH) + "px";
  }

  function onMouseMoveRuler(e) {
    state.rulerPointerY = e.clientY;
    updateRulerPosition(state.rulerPointerY);
  }

  function applyRulerWidth() {
    const ruler = document.getElementById("ae-ruler");
    ruler.style.height = state.rulerWidth + "px";
    if (state.rulerPointerY !== null) {
      updateRulerPosition(state.rulerPointerY);
    }
  }

  function enableRuler() {
    const ruler = document.getElementById("ae-ruler");
    const dimTop = document.getElementById("ae-dim-top");
    const dimBottom = document.getElementById("ae-dim-bottom");
    applyRulerWidth();
    if (state.rulerPointerY === null) {
      state.rulerPointerY = window.innerHeight / 2;
      updateRulerPosition(state.rulerPointerY);
    }
    ruler.classList.add("ae-ruler-active");
    dimTop.classList.add("ae-dim-active");
    dimBottom.classList.add("ae-dim-active");
    document.addEventListener("mousemove", onMouseMoveRuler);
  }

  function disableRuler() {
    const ruler = document.getElementById("ae-ruler");
    const dimTop = document.getElementById("ae-dim-top");
    const dimBottom = document.getElementById("ae-dim-bottom");
    ruler.classList.remove("ae-ruler-active");
    dimTop.classList.remove("ae-dim-active");
    dimBottom.classList.remove("ae-dim-active");
    document.removeEventListener("mousemove", onMouseMoveRuler);
  }

  // --- Highlighter ---
  function onMouseUpHighlight() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;

    const range = selection.getRangeAt(0);
    if (range.collapsed) return;

    // Don't highlight inside our bar
    if (range.commonAncestorContainer.parentElement?.closest("#access-ease-bar")) return;

    const mark = document.createElement("span");
    mark.className = "ae-highlight";
    try {
      range.surroundContents(mark);
    } catch {
      // Complex selections spanning elements — wrap extracted contents
      const contents = range.extractContents();
      mark.appendChild(contents);
      range.insertNode(mark);
    }
    selection.removeAllRanges();
  }

  function enableHighlighter() {
    document.body.classList.add("ae-highlighter-active");
    document.addEventListener("mouseup", onMouseUpHighlight);
  }

  function disableHighlighter() {
    document.body.classList.remove("ae-highlighter-active");
    document.removeEventListener("mouseup", onMouseUpHighlight);
  }

  // --- Typography ---
  function applyTypography() {
    const targets = document.querySelectorAll(
      "p, li, td, th, span, div, h1, h2, h3, h4, h5, h6, blockquote, figcaption",
    );
    targets.forEach((el) => {
      if (el.closest("#access-ease-bar")) return;
      el.style.fontSize = state.fontSize + "px";
      el.style.lineHeight = String(state.lineHeight);
    });
  }

  // --- Events ---
  function bindEvents() {
    const bionicBtn = document.getElementById("ae-bionic-btn");
    const rulerBtn = document.getElementById("ae-ruler-btn");
    const rulerPopover = document.getElementById("ae-ruler-popover");
    const typeBtn = document.getElementById("ae-type-btn");
    const highlightBtn = document.getElementById("ae-highlight-btn");
    const typePopover = document.getElementById("ae-type-popover");
    const completionClose = document.getElementById("ae-completion-close");
    const completionBackdrop = document.getElementById("ae-completion-backdrop");

    bionicBtn.addEventListener("click", () => {
      state.bionicActive = !state.bionicActive;
      bionicBtn.classList.toggle("ae-active", state.bionicActive);
      if (state.bionicActive) applyBionic();
      else removeBionic();
    });

    rulerBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      state.rulerActive = !state.rulerActive;
      rulerBtn.classList.toggle("ae-active", state.rulerActive);
      if (state.rulerActive) {
        enableRuler();
        rulerPopover.classList.add("ae-popover-visible");
      } else {
        disableRuler();
        rulerPopover.classList.remove("ae-popover-visible");
      }
    });

    typeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      typePopover.classList.toggle("ae-popover-visible");
      typeBtn.classList.toggle("ae-active", typePopover.classList.contains("ae-popover-visible"));
    });

    highlightBtn.addEventListener("click", () => {
      state.highlighterActive = !state.highlighterActive;
      highlightBtn.classList.toggle("ae-active", state.highlighterActive);
      if (state.highlighterActive) enableHighlighter();
      else disableHighlighter();
    });

    // Close popover on outside click
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#ae-type-popover") && !e.target.closest("#ae-type-btn")) {
        typePopover.classList.remove("ae-popover-visible");
        typeBtn.classList.remove("ae-active");
      }
      if (!e.target.closest("#ae-ruler-popover") && !e.target.closest("#ae-ruler-btn")) {
        rulerPopover.classList.remove("ae-popover-visible");
      }
    });

    // Ruler width controls
    document.getElementById("ae-rw-inc").addEventListener("click", () => {
      state.rulerWidth = Math.min(120, state.rulerWidth + 10);
      document.getElementById("ae-rw-val").textContent = String(state.rulerWidth);
      applyRulerWidth();
    });
    document.getElementById("ae-rw-dec").addEventListener("click", () => {
      state.rulerWidth = Math.max(20, state.rulerWidth - 10);
      document.getElementById("ae-rw-val").textContent = String(state.rulerWidth);
      applyRulerWidth();
    });

    // Font size controls
    document.getElementById("ae-fs-inc").addEventListener("click", () => {
      state.fontSize = Math.min(40, state.fontSize + 1);
      document.getElementById("ae-fs-val").textContent = String(state.fontSize);
      applyTypography();
    });
    document.getElementById("ae-fs-dec").addEventListener("click", () => {
      state.fontSize = Math.max(10, state.fontSize - 1);
      document.getElementById("ae-fs-val").textContent = String(state.fontSize);
      applyTypography();
    });

    // Line height controls
    document.getElementById("ae-lh-inc").addEventListener("click", () => {
      state.lineHeight = Math.min(3.0, +(state.lineHeight + 0.2).toFixed(1));
      document.getElementById("ae-lh-val").textContent = state.lineHeight.toFixed(1);
      applyTypography();
    });
    document.getElementById("ae-lh-dec").addEventListener("click", () => {
      state.lineHeight = Math.max(1.0, +(state.lineHeight - 0.2).toFixed(1));
      document.getElementById("ae-lh-val").textContent = state.lineHeight.toFixed(1);
      applyTypography();
    });

    completionClose.addEventListener("click", hideCompletionPopup);
    completionBackdrop.addEventListener("click", hideCompletionPopup);
  }

  // --- Init ---
  if (isArticlePage()) {
    createBar();
  }

  // Listen for manual toggle from popup
  if (typeof chrome !== "undefined" && chrome.runtime) {
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg.action === "get-ease-status") {
        const bar = document.getElementById("access-ease-bar");
        sendResponse({ enabled: Boolean(bar && bar.classList.contains("ae-visible")) });
        return;
      }

      if (msg.action === "toggle-ease") {
        const bar = document.getElementById("access-ease-bar");
        if (bar) {
          bar.classList.toggle("ae-visible");
          document.body.classList.toggle("ae-bar-active");
          sendResponse({ enabled: bar.classList.contains("ae-visible") });
        } else {
          createBar();
          sendResponse({ enabled: true });
        }
      }
    });
  }
})();
