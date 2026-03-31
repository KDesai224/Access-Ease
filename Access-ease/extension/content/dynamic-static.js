/**
 * Access-Ease — Simplified View
 * Extracts real content and presents it as a clean readable layout.
 */
(function () {
    'use strict';
  
    const OVERLAY_ID = 'ae-simplified-overlay';
    let active = false;
  
    // ── Junk text filter ───────────────────────────────────────────────────
    const JUNK_RX = [
      /^(get|buy|shop|order|add to (bag|cart)|learn more|sign up|subscribe|download|watch now|play|start now|try|explore|discover|see all|view all|read more|find out|click here|tap here)(\s|$)/i,
      /^(free shipping|ships free|in stock|out of stock|limited time|sale ends|% off|save \$)/i,
      /^(yes|no|ok|okay|got it|accept|decline|agree|close|dismiss|skip|next|back|continue|submit|send|share|follow|like|menu|home|search)$/i,
      /^[^a-zA-Z]*$/,
    ];
    function isJunk(t) {
      if (!t || t.length < 3) return true;
      return JUNK_RX.some(p => p.test(t.trim()));
    }
    function clean(t) { return (t || '').replace(/\s+/g, ' ').trim(); }
  
    // ── Skip navigational ancestors ────────────────────────────────────────
    function isNav(el) {
      let n = el.parentElement;
      while (n && n !== document.body) {
        const tag = n.tagName?.toLowerCase();
        const role = n.getAttribute?.('role') || '';
        if (['nav','header','footer','aside'].includes(tag)) return true;
        if (['navigation','banner','contentinfo','complementary'].includes(role)) return true;
        const cls = (n.className?.toString() || '') + (n.id || '');
        if (/\bnav\b|\bmenu\b|\bfooter\b|\bheader\b/i.test(cls)) return true;
        n = n.parentElement;
      }
      return false;
    }
  
    // ── Image extraction ───────────────────────────────────────────────────
    // Stripe and similar sites use the SAME decorative SVG/canvas repeated.
    // Strategy: get at most ONE real content image, skip decorative repeats.
    function getBestImage() {
      const seenSrc = new Set();
      const candidates = [];
  
      Array.from(document.images).forEach(img => {
        const src = img.currentSrc || img.src || img.dataset.src || img.dataset.lazySrc || '';
        if (!src || src.startsWith('data:') || seenSrc.has(src)) return;
        if (/logo|icon|avatar|badge|sprite|pixel|tracking|1x1|blank|svg/i.test(src)) return;
  
        const w = img.naturalWidth || img.offsetWidth || parseInt(img.getAttribute('width') || '0');
        const h = img.naturalHeight || img.offsetHeight || parseInt(img.getAttribute('height') || '0');
        if (w < 200 || h < 120) return;
  
        // Skip decorative images (no alt text AND no figure/article ancestor)
        const hasAlt = img.alt && img.alt.trim().length > 0;
        const inFigure = !!img.closest('figure, article, [role="img"], [role="article"]');
        if (!hasAlt && !inFigure) return;
  
        seenSrc.add(src);
        candidates.push({ src, alt: img.alt || '', w });
      });
  
      // Sort by size, return the best one only
      candidates.sort((a, b) => b.w - a.w);
      return candidates[0] || null;
    }
  
    // ── Page title ─────────────────────────────────────────────────────────
    function getTitle() {
      for (const h of document.querySelectorAll('h1')) {
        if (!isNav(h)) {
          const t = clean(h.textContent);
          if (t.length > 1 && t.length < 300) return t;
        }
      }
      return document.title?.split(/[-|–—]/)[0].trim() || '';
    }
  
    // ── Description ────────────────────────────────────────────────────────
    function getDescription() {
      const meta = document.querySelector('meta[property="og:description"]')?.content
        || document.querySelector('meta[name="description"]')?.content;
      if (meta && meta.length > 20 && meta.length < 400) return clean(meta);
      return null;
    }
  
    // ── Content sections ───────────────────────────────────────────────────
    function extractSections() {
      const sections = [];
      const seen = new Set();
  
      const mainEl =
        document.querySelector('article, main, [role="main"]') ||
        document.body;
  
      // Get headings NOT in nav/header/footer
      const headings = Array.from(mainEl.querySelectorAll('h2, h3, h4'))
        .filter(h => !isNav(h));
  
      // Build sections from headings + their following paragraphs
      headings.forEach(h => {
        const text = clean(h.textContent);
        if (!text || isJunk(text) || seen.has(text)) return;
        if (text.length > 200) return;
  
        // Skip single-word or very short headings with no following paragraph
        const words = text.split(/\s+/).length;
        let hasPara = false;
        let sib = h.nextElementSibling;
        while (sib && !['H1','H2','H3','H4','SECTION','HR'].includes(sib.tagName)) {
          if (sib.tagName === 'P' && clean(sib.textContent).length > 30) { hasPara = true; break; }
          sib = sib.nextElementSibling;
        }
        if (words <= 2 && !hasPara) return;
  
        seen.add(text);
        sections.push({ type: 'heading', text, level: Math.min(parseInt(h.tagName[1]), 3) });
  
        // Grab up to 2 following paragraphs
        sib = h.nextElementSibling;
        let found = 0;
        while (sib && found < 2) {
          if (['H1','H2','H3','H4','SECTION','HR'].includes(sib.tagName)) break;
          if (sib.tagName === 'P') {
            const t = clean(sib.textContent);
            if (t.length > 30 && !isJunk(t) && !seen.has(t)) {
              seen.add(t); sections.push({ type: 'paragraph', text: t }); found++;
            }
          }
          sib = sib.nextElementSibling;
        }
      });
  
      // If headings gave no paragraphs, try standalone paragraphs
      if (!sections.some(s => s.type === 'paragraph')) {
        Array.from(mainEl.querySelectorAll('p'))
          .map(p => clean(p.textContent))
          .filter(t => t.length > 60 && !isJunk(t) && !seen.has(t))
          .slice(0, 8)
          .forEach(t => { seen.add(t); sections.push({ type: 'paragraph', text: t }); });
      }
  
      return sections.slice(0, 35);
    }
  
    // ── Build overlay ──────────────────────────────────────────────────────
    function buildOverlay() {
      const title   = getTitle();
      const desc    = getDescription();
      const image   = getBestImage();
      const sections = extractSections();
  
      const overlay = document.createElement('div');
      overlay.id = OVERLAY_ID;
      overlay.style.cssText = [
        'position:fixed','inset:0','z-index:2147483646',
        'background:#243a5e','overflow-y:auto','overflow-x:hidden',
        'font-family:"Georgia","Times New Roman",serif',
        'color:#fdf7ec','line-height:1.7','font-size:1.15rem',
      ].join(';');
  
      // Toolbar
      const toolbar = document.createElement('div');
      toolbar.style.cssText = [
        'position:sticky','top:0','z-index:10','background:#243a5e',
        'border-bottom:2px solid #5f86a6','padding:16px 28px',
        'display:flex','align-items:center','justify-content:space-between',
        'box-shadow:0 2px 10px rgba(36,58,94,.12)',
      ].join(';');
  
      const left = document.createElement('div');
      left.style.cssText = 'display:flex;align-items:center;gap:10px;';
      const dot = document.createElement('div');
      dot.style.cssText = 'width:22px;height:22px;background:#243a5e;border-radius:6px;display:flex;align-items:center;justify-content:center;flex-shrink:0;';
      const dotTxt = document.createElement('span');
      dotTxt.textContent = 'AE';
      dotTxt.style.cssText = 'color:#cfe3f1;font-size:11px;font-weight:900;';
      dot.appendChild(dotTxt);
      const lbl = document.createElement('span');
      lbl.style.cssText = 'font-size:15px;color:#5f86a6;';
      lbl.innerHTML = '<strong style="color:#243a5e;">Simplified view</strong> <span style="color:#5f86a6;">·</span> <span style="color:#243a5e;">animations &amp; clutter removed</span>';
      left.append(dot, lbl);
  
      const restoreBtn = document.createElement('button');
      restoreBtn.textContent = '✕ Show original';
      restoreBtn.style.cssText = 'background:none;border:1px solid #5f86a6;border-radius:20px;padding:8px 18px;font-size:14px;color:#243a5e;cursor:pointer;font-family:"Courier New",Courier,monospace;font-weight:700;';
      restoreBtn.addEventListener('click', () => {
        disable();
        chrome.storage.local.set({ dynamicStaticEnabled: false });
      });
      toolbar.append(left, restoreBtn);
      overlay.appendChild(toolbar);
  
      // Content — full width container
      const wrap = document.createElement('div');
      wrap.style.cssText = 'max-width:680px;margin:0 auto;padding:48px 32px 96px;';
  
      // Single hero image (max 1, must have alt text or be in a figure)
      if (image) {
        const img = document.createElement('img');
        img.src = image.src;
        img.alt = image.alt;
        img.style.cssText = 'width:100%;max-height:380px;object-fit:cover;border-radius:14px;margin-bottom:28px;display:block;';
        img.addEventListener('error', () => img.remove());
        wrap.appendChild(img);
      }
  
      // Title
      if (title) {
        const h1 = document.createElement('h1');
        h1.textContent = title;
        h1.style.cssText = 'font-size:2.15rem;font-weight:900;line-height:1.25;margin:0 0 18px;color:#243a5e;letter-spacing:-.02em;';
        wrap.appendChild(h1);
      }
  
      // Description
      if (desc && desc !== title) {
        const p = document.createElement('p');
        p.textContent = desc;
        p.style.cssText = 'font-size:1.25rem;color:#5f86a6;margin:0 0 32px;line-height:1.7;border-left:3px solid #243a5e;padding-left:16px;';
        wrap.appendChild(p);
      }
  
      // Divider if we have sections
      if (sections.length > 0 && (title || desc)) {
        const hr = document.createElement('hr');
        hr.style.cssText = 'border:none;border-top:1px solid #5f86a6;margin:0 0 24px;';
        wrap.appendChild(hr);
      }
  
      // Sections
      sections.forEach(block => {
        let el;
        if (block.type === 'heading') {
          el = document.createElement(block.level === 2 ? 'h2' : 'h3');
          el.textContent = block.text;
          el.style.cssText = block.level === 2
            ? 'font-size:1.45rem;font-weight:800;margin:28px 0 8px;color:#243a5e;'
            : 'font-size:1.25rem;font-weight:700;margin:20px 0 6px;color:#5f86a6;';
        } else {
          el = document.createElement('p');
          el.textContent = block.text;
          el.style.cssText = 'font-size:1.25rem;line-height:1.9;margin:0 0 18px;color:#243a5e;';
        }
        if (el) wrap.appendChild(el);
      });
  
      if (!sections.length && !desc) {
        const note = document.createElement('div');
        note.style.cssText = 'text-align:center;padding:60px 20px;color:#5f86a6;';
        note.innerHTML = '<div style="font-size:2.25rem;margin-bottom:12px">📄</div><p style="font-size:16px">This page is mostly visual — not much readable text to show.</p>';
        wrap.appendChild(note);
      }
  
      overlay.appendChild(wrap);
      return overlay;
    }
  
    function enable() {
      if (active) return;
      active = true;
      document.body.appendChild(buildOverlay());
    }
    function disable() {
      active = false;
      document.getElementById(OVERLAY_ID)?.remove();
    }
    function init() {
      chrome.storage.local.get(['dynamicStaticEnabled'], d => { if (d.dynamicStaticEnabled) enable(); });
    }
  
    chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
      if (msg?.action === 'toggle-dynamic-static') {
        if (active) { disable(); chrome.storage.local.set({ dynamicStaticEnabled: false }); sendResponse({ enabled: false }); }
        else { enable(); chrome.storage.local.set({ dynamicStaticEnabled: true }); sendResponse({ enabled: true }); }
        return true;
      }
      if (msg?.action === 'get-dynamic-static-status') { sendResponse({ enabled: active }); return true; }
    });
  
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  })();
  