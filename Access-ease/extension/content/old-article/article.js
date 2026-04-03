(function () {
  "use strict";

  // --- State ---
  let state = {
    bionicActive: false,
    rulerActive: false,
    highlighterActive: false,
    annotationMode: false,
    annotations: [],
    fontSize: 20,
    lineHeight: 1.6,
    rulerWidth: 40,
    rulerPointerY: null,
    pendingAnnotationRange: null,
    pendingAnnotationText: "",
    hasUserScrolled: false,
    completionShown: false,
  };

  let rulerFrozen = false;

  // --- Detect article-like pages ---
  function isArticlePage() {
    const url = location.hostname + location.pathname;
    const excludePatterns = [
      /apple\.com/i, /amazon\./i, /shop\./i, /store\./i,
      /\/shop/i, /\/store/i, /\/product/i, /\/products\//i,
      /\/collection/i, /\/cart/i, /\/checkout/i,
      /stripe\.com/i, /figma\.com/i, /notion\.so/i, /linear\.app/i,
    ];
    if (excludePatterns.some(p => p.test(url))) return false;
    if (document.querySelector("article")) return true;
    if (document.querySelector("[itemprop='articleBody'], [itemprop='Article']")) return true;
    const articleSelectors = [
      ".article-body", ".post-content", ".entry-content", ".article-content",
      ".story-body", ".article__body", ".post-body", ".content-body",
      ".newsarticle", ".ArticleBody", ".article__content", ".story__body",
    ];
    if (articleSelectors.some(s => document.querySelector(s))) return true;
    const ogType = document.querySelector("meta[property='og:type']")?.content || "";
    if (ogType === "article" || ogType === "news") return true;
    const hasAuthor = document.querySelector("[rel='author'], .author, .byline, [itemprop='author']");
    const hasDate   = document.querySelector("time, .date, .published, [itemprop='datePublished']");
    if (hasAuthor || hasDate) {
      const paragraphs = document.querySelectorAll("p");
      let totalText = 0;
      paragraphs.forEach(p => (totalText += p.textContent.length));
      if (paragraphs.length > 3 && totalText > 600) return true;
    }
    return false;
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
          <div class="ae-annotation-wrap">
            <button class="ae-btn" id="ae-annotation-btn">Annotations</button>
            <div class="ae-popover ae-annotation-popover" id="ae-annotation-popover">
              <p class="ae-annotation-help">Select article text, then add a note. Notes are saved for this page.</p>
              <div class="ae-annotation-list" id="ae-annotation-list"></div>
              <button class="ae-btn ae-annotation-clear" id="ae-clear-annotations-btn" type="button">Clear all notes</button>
            </div>
          </div>
        </div>
      </div>
      <div id="ae-reading-progress">
        <div id="ae-reading-progress-fill"></div>
      </div>
    `;
    document.body.appendChild(bar);

    const ruler = document.createElement("div");
    ruler.id = "ae-ruler";
    document.body.appendChild(ruler);

    const dimTop = document.createElement("div");
    dimTop.id = "ae-dim-top";
    document.body.appendChild(dimTop);

    const dimBottom = document.createElement("div");
    dimBottom.id = "ae-dim-bottom";
    document.body.appendChild(dimBottom);

    const annotationComposer = document.createElement("div");
    annotationComposer.id = "ae-annotation-composer";
    annotationComposer.innerHTML = `
      <div class="ae-annotation-composer-head">Add note</div>
      <textarea id="ae-annotation-text" class="ae-annotation-text" rows="4" placeholder="What did you want to remember or ask?"></textarea>
      <div class="ae-annotation-actions">
        <button class="ae-btn ae-annotation-cancel" id="ae-annotation-cancel" type="button">Cancel</button>
        <button class="ae-btn ae-annotation-save" id="ae-annotation-save" type="button">Save note</button>
      </div>
    `;
    document.body.appendChild(annotationComposer);

    const completionPopup = document.createElement("div");
    completionPopup.id = "ae-completion-popup";
    completionPopup.innerHTML = `
      <div class="ae-completion-backdrop" id="ae-completion-backdrop"></div>
      <div class="ae-completion-card" role="dialog" aria-modal="true" aria-labelledby="ae-completion-title">
        <div class="ae-completion-icon">🏆</div>
        <h3 id="ae-completion-title">Reading complete!</h3>
        <p>Great focus — loading your next break game…</p>
      </div>
    `;
    document.body.appendChild(completionPopup);

    requestAnimationFrame(() => {
      bar.classList.add("ae-visible");
      document.body.classList.add("ae-bar-active");
    });

    bindEvents();
    initReadingProgress();
    void hydrateAnnotations();
  }

  // --- Reading Progress ---
  function updateReadingProgress() {
    const progressFill = document.getElementById("ae-reading-progress-fill");
    if (!progressFill) return;
    const doc = document.documentElement;
    const scrollTop = window.scrollY || doc.scrollTop || 0;
    if (scrollTop > 0) state.hasUserScrolled = true;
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
    setTimeout(() => {
      hideCompletionPopup();
      if (typeof window.AE_showArticleGamePrompt === "function") {
        window.AE_showArticleGamePrompt(null);
      }
    }, 1200);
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
        if (node.parentElement.closest("script, style, noscript, code, pre")) return NodeFilter.FILTER_REJECT;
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
      const parts = text.split(/(\s+)/);
      parts.forEach((part) => {
        if (/^\s+$/.test(part)) { fragment.appendChild(document.createTextNode(part)); return; }
        if (part.length === 0) return;
        const boldLen = Math.max(1, Math.ceil(part.length * 0.4));
        const wrapper = document.createElement("span");
        wrapper.dataset.aeBionic = "true";
        const b = document.createElement("span");
        b.className = "ae-bionic-bold";
        b.textContent = part.slice(0, boldLen);
        wrapper.appendChild(b);
        const rest = part.slice(boldLen);
        if (rest) wrapper.appendChild(document.createTextNode(rest));
        fragment.appendChild(wrapper);
      });
      textNode.parentNode.replaceChild(fragment, textNode);
    });
  }

  function removeBionic() {
    document.querySelectorAll("[data-ae-bionic]").forEach((el) => {
      el.replaceWith(document.createTextNode(el.textContent));
    });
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
    dimTop.style.top = "0px";
    dimTop.style.height = Math.max(0, y) + "px";
    dimBottom.style.top = y + rulerH + "px";
    dimBottom.style.height = Math.max(0, window.innerHeight - y - rulerH) + "px";
  }

  function onMouseMoveRuler(e) {
    if (e.buttons === 1) return; // don't move during drag/selection
    if (rulerFrozen) return;
    state.rulerPointerY = e.clientY;
    updateRulerPosition(state.rulerPointerY);
  }

  function applyRulerWidth() {
    const ruler = document.getElementById("ae-ruler");
    ruler.style.height = state.rulerWidth + "px";
    if (state.rulerPointerY !== null) updateRulerPosition(state.rulerPointerY);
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
  // Uses getClientRects() to paint overlay boxes — never touches the DOM so
  // it cannot split words across element boundaries regardless of site structure.
  function onMouseUpHighlight() {
    if (state.annotationMode) return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) { rulerFrozen = false; return; }

    const range = selection.getRangeAt(0);
    if (range.collapsed) { rulerFrozen = false; return; }
    if (range.commonAncestorContainer.parentElement?.closest("#access-ease-bar")) {
      rulerFrozen = false;
      return;
    }

    // Collect only TEXT nodes that are genuinely within the selection
    const textNodes = [];
    const treeWalker = document.createTreeWalker(
      range.commonAncestorContainer.nodeType === Node.TEXT_NODE
        ? range.commonAncestorContainer.parentNode
        : range.commonAncestorContainer,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode(node) {
          // Skip our own UI
          if (node.parentElement?.closest("#access-ease-bar")) return NodeFilter.FILTER_REJECT;
          // Skip invisible nodes
          if (!node.textContent.trim()) return NodeFilter.FILTER_REJECT;
          // Skip nodes not in the selection
          if (!range.intersectsNode(node)) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );
    while (treeWalker.nextNode()) textNodes.push(treeWalker.currentNode);

    textNodes.forEach(textNode => {
      try {
        // Work out which part of this text node is selected
        let startOffset = 0;
        let endOffset = textNode.length;
        if (textNode === range.startContainer) startOffset = range.startOffset;
        if (textNode === range.endContainer) endOffset = range.endOffset;
        if (startOffset >= endOffset) return;

        // Split the text node into: before | highlighted | after
        // Work backwards so offsets stay valid
        const highlightedText = textNode.textContent.slice(startOffset, endOffset);
        if (!highlightedText.trim()) return;

        // Create the highlight span
        const mark = document.createElement("span");
        mark.className = "ae-highlight";
        mark.textContent = highlightedText;

        // Split off the "after" part first
        if (endOffset < textNode.length) {
          textNode.splitText(endOffset);
        }
        // Split off the "before" part
        if (startOffset > 0) {
          const beforeNode = textNode.splitText(startOffset);
          // beforeNode is now just the highlighted portion
          beforeNode.parentNode.replaceChild(mark, beforeNode);
        } else {
          textNode.parentNode.replaceChild(mark, textNode);
        }
      } catch {
        // skip if DOM mutation from a previous iteration affected this node
      }
    });

    selection.removeAllRanges();
    rulerFrozen = false;
    if (state.rulerActive && state.rulerPointerY !== null) {
      updateRulerPosition(state.rulerPointerY);
    }
  }

  function onMouseDownHighlight(e) {
    if (e.button !== 0) return;
    if (state.rulerActive) rulerFrozen = true;
  }

  function enableHighlighter() {
    document.body.classList.add("ae-highlighter-active");
    document.addEventListener("mousedown", onMouseDownHighlight);
    document.addEventListener("mouseup", onMouseUpHighlight);
  }

  function disableHighlighter() {
    document.body.classList.remove("ae-highlighter-active");
    document.removeEventListener("mousedown", onMouseDownHighlight);
    document.removeEventListener("mouseup", onMouseUpHighlight);
    rulerFrozen = false;
  }

  // --- Typography ---
  function applyTypography() {
    const targets = document.querySelectorAll(
      "p, li, td, th, span, div, h1, h2, h3, h4, h5, h6, blockquote, figcaption",
    );
    targets.forEach((el) => {
      if (el.closest("#access-ease-bar")) return;
      el.style.fontFamily = '"Georgia", "Times New Roman", serif';
      el.style.fontSize = state.fontSize + "px";
      el.style.lineHeight = String(state.lineHeight);
    });
  }

  // --- Annotations ---
  function getAnnotationStorageKey() {
    return `ae_annotations:${location.origin}${location.pathname}${location.search}`;
  }

  function annotationSnippet(text) {
    const t = String(text || "").replace(/\s+/g, " ").trim();
    if (!t) return "";
    return t.length > 120 ? `${t.slice(0, 117)}...` : t;
  }

  async function persistAnnotations() {
    try {
      if (typeof chrome === "undefined" || !chrome.storage?.local) return;
      const key = getAnnotationStorageKey();
      await chrome.storage.local.set({ [key]: state.annotations });
    } catch { /* ignore */ }
  }

  async function hydrateAnnotations() {
    try {
      if (typeof chrome === "undefined" || !chrome.storage?.local) return;
      const key = getAnnotationStorageKey();
      const data = await chrome.storage.local.get([key]);
      const raw = Array.isArray(data[key]) ? data[key] : [];
      state.annotations = raw
        .filter((a) => a && typeof a.id === "string")
        .map((a) => ({
          id: a.id,
          note: String(a.note || "").trim(),
          quote: String(a.quote || "").trim(),
          createdAt: Number(a.createdAt || Date.now()),
        }));
      renderAnnotations();
    } catch {
      state.annotations = [];
      renderAnnotations();
    }
  }

  function findAnnotationAnchors(annotationId) {
    return Array.from(
      document.querySelectorAll(`.ae-annotation-anchor[data-ae-annotation-id="${annotationId}"]`),
    );
  }

  function setComposerVisible(visible) {
    const composer = document.getElementById("ae-annotation-composer");
    if (!composer) return;
    composer.classList.toggle("ae-visible", visible);
    if (!visible) {
      state.pendingAnnotationRange = null;
      state.pendingAnnotationText = "";
      const textarea = document.getElementById("ae-annotation-text");
      if (textarea) textarea.value = "";
    }
  }

  function positionComposerAtSelection(range) {
    const rect = range.getBoundingClientRect();
    const composer = document.getElementById("ae-annotation-composer");
    if (!composer) return;
    const width = 300;
    const pad = 10;
    const left = Math.min(window.innerWidth - width - pad, Math.max(pad, rect.left + window.scrollX));
    const top = Math.max(pad, rect.bottom + window.scrollY + 8);
    composer.style.left = `${left}px`;
    composer.style.top = `${top}px`;
  }

  function highlightAnnotationCard(annotationId) {
    const row = document.querySelector(`.ae-annotation-item[data-ae-id="${annotationId}"]`);
    if (!row) return;
    row.classList.add("ae-annotation-item-active");
    row.scrollIntoView({ behavior: "smooth", block: "nearest" });
    setTimeout(() => row.classList.remove("ae-annotation-item-active"), 1200);
  }

  function scrollToAnnotation(annotationId) {
    const anchors = findAnnotationAnchors(annotationId);
    if (anchors.length > 0) {
      anchors[0].scrollIntoView({ behavior: "smooth", block: "center" });
      anchors[0].classList.add("ae-annotation-flash");
      setTimeout(() => anchors[0].classList.remove("ae-annotation-flash"), 1200);
      highlightAnnotationCard(annotationId);
      return;
    }
    const annotation = state.annotations.find((a) => a.id === annotationId);
    if (annotation?.quote) {
      try { window.find(annotation.quote, false, false, true, false, false, false); } catch { /* ignore */ }
    }
  }

  function removeAnnotation(annotationId) {
    const anchors = findAnnotationAnchors(annotationId);
    anchors.forEach((anchor) => {
      const parent = anchor.parentNode;
      anchor.replaceWith(document.createTextNode(anchor.textContent || ""));
      parent?.normalize?.();
    });
    state.annotations = state.annotations.filter((a) => a.id !== annotationId);
    renderAnnotations();
    void persistAnnotations();
  }

  function renderAnnotations() {
    const list = document.getElementById("ae-annotation-list");
    const clearBtn = document.getElementById("ae-clear-annotations-btn");
    if (!list) return;
    list.innerHTML = "";
    if (!state.annotations.length) {
      const empty = document.createElement("p");
      empty.className = "ae-annotation-empty";
      empty.textContent = "No notes yet. Select text and click Annotations.";
      list.appendChild(empty);
      if (clearBtn) clearBtn.disabled = true;
      return;
    }
    if (clearBtn) clearBtn.disabled = false;
    state.annotations.slice().sort((a, b) => b.createdAt - a.createdAt).forEach((annotation) => {
      const row = document.createElement("div");
      row.className = "ae-annotation-item";
      row.dataset.aeId = annotation.id;

      const quote = document.createElement("button");
      quote.type = "button";
      quote.className = "ae-annotation-quote";
      quote.textContent = annotationSnippet(annotation.quote) || "View note location";
      quote.addEventListener("click", () => scrollToAnnotation(annotation.id));

      const note = document.createElement("p");
      note.className = "ae-annotation-note";
      note.textContent = annotation.note || "No note text";

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "ae-annotation-remove";
      remove.textContent = "Delete";
      remove.addEventListener("click", () => removeAnnotation(annotation.id));

      row.appendChild(quote);
      row.appendChild(note);
      row.appendChild(remove);
      list.appendChild(row);
    });
  }

  function createAnnotationAnchor(range, annotationId) {
    const anchor = document.createElement("span");
    anchor.className = "ae-annotation-anchor";
    anchor.dataset.aeAnnotationId = annotationId;
    anchor.setAttribute("tabindex", "0");
    anchor.setAttribute("role", "button");
    anchor.setAttribute("aria-label", "Article annotation");
    try {
      range.surroundContents(anchor);
    } catch {
      const frag = range.extractContents();
      anchor.appendChild(frag);
      range.insertNode(anchor);
    }
    anchor.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      highlightAnnotationCard(annotationId);
    });
    anchor.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        highlightAnnotationCard(annotationId);
      }
    });
  }

  function onMouseUpAnnotation() {
    if (!state.annotationMode) return;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    if (range.collapsed) return;
    const containerEl =
      range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
        ? range.commonAncestorContainer
        : range.commonAncestorContainer.parentElement;
    if (containerEl?.closest("#access-ease-bar, #ae-annotation-composer")) return;
    const selectedText = selection.toString().replace(/\s+/g, " ").trim();
    if (!selectedText || selectedText.length < 3) return;
    state.pendingAnnotationRange = range.cloneRange();
    state.pendingAnnotationText = selectedText;
    positionComposerAtSelection(range);
    setComposerVisible(true);
  }

  // --- Events ---
  function bindEvents() {
    const bionicBtn        = document.getElementById("ae-bionic-btn");
    const rulerBtn         = document.getElementById("ae-ruler-btn");
    const rulerPopover     = document.getElementById("ae-ruler-popover");
    const typeBtn          = document.getElementById("ae-type-btn");
    const highlightBtn     = document.getElementById("ae-highlight-btn");
    const annotationBtn    = document.getElementById("ae-annotation-btn");
    const annotationPopover= document.getElementById("ae-annotation-popover");
    const typePopover      = document.getElementById("ae-type-popover");
    const annotationSave   = document.getElementById("ae-annotation-save");
    const annotationCancel = document.getElementById("ae-annotation-cancel");
    const annotationText   = document.getElementById("ae-annotation-text");
    const clearAnnotationsBtn = document.getElementById("ae-clear-annotations-btn");
    const completionBackdrop  = document.getElementById("ae-completion-backdrop");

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

    annotationBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      state.annotationMode = !state.annotationMode;
      annotationBtn.classList.toggle("ae-active", state.annotationMode);
      annotationPopover.classList.toggle("ae-popover-visible", state.annotationMode);
      if (!state.annotationMode) setComposerVisible(false);
    });

    document.addEventListener("mouseup", onMouseUpAnnotation);

    annotationSave.addEventListener("click", async () => {
      const note = String(annotationText?.value || "").trim();
      const quote = state.pendingAnnotationText;
      if (!state.pendingAnnotationRange || !quote) { setComposerVisible(false); return; }
      if (!note) { annotationText?.focus(); return; }
      const annotationId =
        (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID() : null) ||
        `ae-note-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
      createAnnotationAnchor(state.pendingAnnotationRange, annotationId);
      state.annotations.push({ id: annotationId, quote, note, createdAt: Date.now() });
      renderAnnotations();
      await persistAnnotations();
      setComposerVisible(false);
      window.getSelection()?.removeAllRanges();
    });

    annotationCancel.addEventListener("click", () => {
      setComposerVisible(false);
      window.getSelection()?.removeAllRanges();
    });

    clearAnnotationsBtn.addEventListener("click", () => {
      if (!state.annotations.length) return;
      state.annotations.forEach((a) => {
        findAnnotationAnchors(a.id).forEach((anchor) => {
          const parent = anchor.parentNode;
          anchor.replaceWith(document.createTextNode(anchor.textContent || ""));
          parent?.normalize?.();
        });
      });
      state.annotations = [];
      renderAnnotations();
      void persistAnnotations();
      setComposerVisible(false);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setComposerVisible(false);
    });

    document.addEventListener("click", (e) => {
      if (!e.target.closest("#ae-type-popover") && !e.target.closest("#ae-type-btn")) {
        typePopover.classList.remove("ae-popover-visible");
        typeBtn.classList.remove("ae-active");
      }
      if (!e.target.closest("#ae-ruler-popover") && !e.target.closest("#ae-ruler-btn")) {
        rulerPopover.classList.remove("ae-popover-visible");
      }
    });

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

    completionBackdrop.addEventListener("click", hideCompletionPopup);
  }

  // --- Init ---
  if (isArticlePage()) {
    createBar();
  }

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