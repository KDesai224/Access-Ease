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
  function getAllImages() {
    const seenSrc = new Set();
    const candidates = [];

    // Only look inside the main content area, not the whole page
    const mainEl =
      document.querySelector('article, main, [role="main"], [itemprop="articleBody"], .article-body, .post-content, .entry-content, .story-body') ||
      document.body;

    Array.from(mainEl.querySelectorAll('img')).forEach(img => {
      // Skip if the image is inside a nav, aside, ad, or widget
      if (isNav(img)) return;
      const inAd = !!img.closest('[class*="ad"], [id*="ad"], [class*="promo"], [class*="sponsor"], [class*="widget"], [class*="related"], [class*="recommend"], [class*="sidebar"], [class*="shop"], [class*="product"], [class*="commerce"]');
      if (inAd) return;

      const src = img.currentSrc || img.src || img.dataset.src || img.dataset.lazySrc || '';
      if (!src || src.startsWith('data:') || seenSrc.has(src)) return;
      if (/logo|icon|avatar|badge|sprite|pixel|tracking|1x1|blank|svg|spinner|loader|placeholder/i.test(src)) return;

      const w = img.naturalWidth || img.offsetWidth || parseInt(img.getAttribute('width') || '0');
      const h = img.naturalHeight || img.offsetHeight || parseInt(img.getAttribute('height') || '0');
      if (w < 150 || h < 100) return;

      // Skip banners and spacers
      if (w > 0 && h > 0 && (w / h > 5 || h / w > 5)) return;

      seenSrc.add(src);
      candidates.push({ src, alt: img.alt || '', w, h });
    });

    candidates.sort((a, b) => (b.w * b.h) - (a.w * a.h));
    return candidates;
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
      document.querySelector('article, main, [role="main"], [itemprop="articleBody"], .article-body, .post-content, .entry-content, .story-body') ||
      document.body;

    // Strategy 1: headings + ALL paragraphs under each heading
    const headings = Array.from(mainEl.querySelectorAll('h2, h3, h4'))
      .filter(h => !isNav(h));

    headings.forEach(h => {
      const text = clean(h.textContent);
      if (!text || isJunk(text) || seen.has(text)) return;
      if (text.length > 200) return;

      seen.add(text);
      sections.push({ type: 'heading', text, level: Math.min(parseInt(h.tagName[1]), 3) });

      // Grab every paragraph until the next heading — no limit
      let sib = h.nextElementSibling;
      while (sib) {
        if (['H1','H2','H3','H4','SECTION','HR'].includes(sib.tagName)) break;
        if (sib.tagName === 'P' || sib.tagName === 'BLOCKQUOTE') {
          const t = clean(sib.textContent);
          if (t.length > 20 && !isJunk(t) && !seen.has(t)) {
            seen.add(t);
            sections.push({ type: 'paragraph', text: t });
          }
        }
        if (sib.tagName === 'DIV' && !sib.querySelector('h1,h2,h3,h4,h5,ul,ol,table')) {
          const t = clean(sib.textContent);
          if (t.length > 60 && t.length < 1000 && !isJunk(t) && !seen.has(t)) {
            seen.add(t);
            sections.push({ type: 'paragraph', text: t });
          }
        }
        sib = sib.nextElementSibling;
      }
    });

    // Strategy 2: always grab ALL paragraphs (catches news articles with no headings)
    Array.from(mainEl.querySelectorAll('p'))
      .filter(p => !isNav(p))
      .map(p => clean(p.textContent))
      .filter(t => t.length > 30 && !isJunk(t) && !seen.has(t))
      .forEach(t => {
        seen.add(t);
        sections.push({ type: 'paragraph', text: t });
      });

    // Strategy 3: list items (specs, features, bullet points)
    Array.from(mainEl.querySelectorAll('ul, ol'))
      .filter(list => !isNav(list))
      .forEach(list => {
        const items = Array.from(list.querySelectorAll('li'))
          .map(li => clean(li.textContent))
          .filter(t => t.length > 10 && t.length < 300 && !isJunk(t) && !seen.has(t));
        if (items.length >= 2) {
          items.forEach(t => {
            seen.add(t);
            sections.push({ type: 'list-item', text: t });
          });
        }
      });

    return sections; // no cap — show everything
  }

  // ── Build overlay ──────────────────────────────────────────────────────
  function buildOverlay() {
    const title    = getTitle();
    const desc     = getDescription();
    const image    = null; // replaced by getAllImages() below
    const sections = extractSections();

    const overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.style.cssText = [
      'position:fixed','inset:0','z-index:2147483646',
      'background:#f5f7fa','overflow-y:auto','overflow-x:hidden',
      'font-family:"DM Sans","Georgia",system-ui,sans-serif',
      'color:#111827','line-height:1.7','font-size:1rem',
    ].join(';');

    // Toolbar
    const toolbar = document.createElement('div');
    toolbar.style.cssText = [
      'position:sticky','top:0','z-index:10','background:#0747a1',
      'padding:12px 24px',
      'display:flex','align-items:center','justify-content:space-between',
      'box-shadow:0 2px 8px rgba(7,71,161,0.15)',
    ].join(';');

    const left = document.createElement('div');
    left.style.cssText = 'display:flex;align-items:center;gap:10px;';
    const dot = document.createElement('div');
    dot.style.cssText = 'width:24px;height:24px;background:rgba(255,255,255,0.15);border-radius:6px;display:flex;align-items:center;justify-content:center;flex-shrink:0;';
    const dotTxt = document.createElement('span');
    dotTxt.textContent = 'AE';
    dotTxt.style.cssText = 'color:#ffffff;font-size:10px;font-weight:700;';
    dot.appendChild(dotTxt);
    const lbl = document.createElement('span');
    lbl.style.cssText = 'font-size:13px;color:rgba(255,255,255,0.85);font-weight:500;';
    lbl.textContent = 'Simplified view — animations & clutter removed';
    left.append(dot, lbl);

    const restoreBtn = document.createElement('button');
    restoreBtn.textContent = '✕ Show original';
    restoreBtn.style.cssText = [
      'background:rgba(255,255,255,0.15)',
      'border:1px solid rgba(255,255,255,0.3)',
      'border-radius:20px','padding:6px 14px',
      'font-size:12px','color:#ffffff',
      'cursor:pointer','font-family:inherit','font-weight:500',
    ].join(';');
    restoreBtn.addEventListener('mouseover', () => restoreBtn.style.background = 'rgba(255,255,255,0.25)');
    restoreBtn.addEventListener('mouseout',  () => restoreBtn.style.background = 'rgba(255,255,255,0.15)');
    restoreBtn.addEventListener('click', () => {
      disable();
      chrome.storage.local.set({ dynamicStaticEnabled: false });
    });
    toolbar.append(left, restoreBtn);
    overlay.appendChild(toolbar);

    // Content wrapper
    const wrap = document.createElement('div');
    wrap.style.cssText = 'max-width:700px;margin:0 auto;padding:40px 28px 80px;';

    // Images — hero first, then grid for the rest
    const images = getAllImages();
    if (images.length > 0) {
      // First image as full-width hero
      const heroImg = document.createElement('img');
      heroImg.src = images[0].src;
      heroImg.alt = images[0].alt;
      heroImg.style.cssText = 'width:100%;max-height:400px;object-fit:cover;border-radius:12px;margin-bottom:20px;display:block;box-shadow:0 2px 12px rgba(0,0,0,0.08);';
      heroImg.addEventListener('error', () => heroImg.remove());
      wrap.appendChild(heroImg);

      // Remaining images in a responsive grid
      if (images.length > 1) {
        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin-bottom:24px;';
        images.slice(1).forEach(({ src, alt }) => {
          const img = document.createElement('img');
          img.src = src;
          img.alt = alt;
          img.style.cssText = 'width:100%;height:160px;object-fit:cover;border-radius:8px;display:block;box-shadow:0 1px 6px rgba(0,0,0,0.07);';
          img.addEventListener('error', () => img.parentElement?.removeChild(img));
          grid.appendChild(img);
        });
        wrap.appendChild(grid);
      }
    }

    // Title
    if (title) {
      const h1 = document.createElement('h1');
      h1.textContent = title;
      h1.style.cssText = 'font-size:1.9rem;font-weight:700;line-height:1.25;margin:0 0 16px;color:#0f172a;letter-spacing:-0.02em;';
      wrap.appendChild(h1);
    }

    // Description
    if (desc && desc !== title) {
      const p = document.createElement('p');
      p.textContent = desc;
      p.style.cssText = 'font-size:1.05rem;color:#4b5563;margin:0 0 28px;line-height:1.7;border-left:3px solid #0747a1;padding-left:14px;';
      wrap.appendChild(p);
    }

    // Divider
    if (sections.length > 0 && (title || desc)) {
      const hr = document.createElement('hr');
      hr.style.cssText = 'border:none;border-top:1px solid #e5eaf2;margin:0 0 24px;';
      wrap.appendChild(hr);
    }

    // Group consecutive list-items into ul blocks
    const grouped = [];
    let currentList = null;
    sections.forEach(block => {
      if (block.type === 'list-item') {
        if (!currentList) { currentList = { type: 'list', items: [] }; grouped.push(currentList); }
        currentList.items.push(block.text);
      } else {
        currentList = null;
        grouped.push(block);
      }
    });

    grouped.forEach(block => {
      let el;
      if (block.type === 'list') {
        el = document.createElement('ul');
        el.style.cssText = 'margin:0 0 16px 0;padding-left:20px;';
        block.items.forEach(item => {
          const li = document.createElement('li');
          li.textContent = item;
          li.style.cssText = 'font-size:1rem;line-height:1.7;margin-bottom:4px;color:#374151;';
          el.appendChild(li);
        });
      } else if (block.type === 'heading') {
        el = document.createElement(block.level === 2 ? 'h2' : 'h3');
        el.textContent = block.text;
        el.style.cssText = block.level === 2
          ? 'font-size:1.25rem;font-weight:600;margin:28px 0 8px;color:#0f172a;'
          : 'font-size:1.1rem;font-weight:600;margin:20px 0 6px;color:#374151;';
      } else {
        el = document.createElement('p');
        el.textContent = block.text;
        el.style.cssText = 'font-size:1rem;line-height:1.8;margin:0 0 14px;color:#374151;';
      }
      if (el) wrap.appendChild(el);
    });

    if (!sections.length && !desc) {
      const note = document.createElement('div');
      note.style.cssText = 'text-align:center;padding:60px 20px;';
      note.innerHTML = '<div style="font-size:2rem;margin-bottom:12px">📄</div><p style="font-size:14px;color:#6b7280;">This page is mostly visual — not much readable text to show.</p>';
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