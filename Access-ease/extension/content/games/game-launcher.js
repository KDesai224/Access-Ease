/**
 * Access-Ease — Game Launcher
 * 
 * Shared rotation index stored in chrome.storage so both the 25-min timer
 * and the article-completion trigger always advance through the same sequence.
 * Games rotate: Bubble Pop → Dinosaur Run → Color Sort → repeat.
 */
(function () {
    'use strict';
  
    const INTERVAL_MS = 25 * 60 * 1000;
    const PROMPT_ID   = 'ae-break-prompt';
    const ALL_GAMES   = ['bubble-pop', 'dinosaur', 'color-sort'];
    const GAME_META   = {
      'bubble-pop': { label: 'Bubble Pop',    emoji: '🫧', desc: 'Pop floating bubbles — calming' },
      'dinosaur':   { label: 'Dinosaur Run',  emoji: '🦖', desc: 'Jump over obstacles — energising' },
      'color-sort': { label: 'Color Sort',    emoji: '🎨', desc: 'Sort colours into bins — focused' },
    };
  
    let breakTimer = null;
    let lastActive = Date.now();
  
    ['mousemove','keydown','scroll','click','touchstart'].forEach(ev =>
      document.addEventListener(ev, () => { lastActive = Date.now(); }, { passive: true })
    );
  
    // ── Rotation helpers ────────────────────────────────────────────────────
    // nextGame reads the current rotation index, returns the game, and advances the index.
    function getNextGame(cb) {
      chrome.storage.local.get(['gameRotationIndex', 'breakGamesEnabled'], data => {
        const enabled = data.breakGamesEnabled !== false;
        const idx     = Number(data.gameRotationIndex) || 0;
        const game    = ALL_GAMES[idx % ALL_GAMES.length];
        const nextIdx = (idx + 1) % ALL_GAMES.length;
        chrome.storage.local.set({ gameRotationIndex: nextIdx });
        cb(enabled, game);
      });
    }
  
    // Peek at next game without advancing (for the article prompt to show what's coming)
    function peekNextGame(cb) {
      chrome.storage.local.get(['gameRotationIndex'], data => {
        const idx  = Number(data.gameRotationIndex) || 0;
        const game = ALL_GAMES[idx % ALL_GAMES.length];
        cb(game);
      });
    }
  
    // ── Timer schedule ──────────────────────────────────────────────────────
    function schedule() {
      if (breakTimer) clearTimeout(breakTimer);
      breakTimer = setTimeout(() => {
        if (Date.now() - lastActive > 5 * 60 * 1000) { schedule(); return; }
        getNextGame((enabled, game) => {
          if (!enabled) { schedule(); return; }
          showTimerPrompt(game, schedule);
        });
      }, INTERVAL_MS);
    }
  
    // ── Timer break prompt ──────────────────────────────────────────────────
    function showTimerPrompt(game, onClose) {
      document.getElementById(PROMPT_ID)?.remove();
      const meta = GAME_META[game];
      const el   = document.createElement('div');
      el.id = PROMPT_ID;
      el.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(36,58,94,.72);display:flex;align-items:center;justify-content:center;font-family:"Georgia","Times New Roman",serif;';
  
      const card = document.createElement('div');
      card.style.cssText = 'background:#243a5e;border:1px solid #5f86a6;border-radius:18px;padding:28px 24px;width:min(320px,90vw);color:#cfe3f1;text-align:center;box-shadow:0 20px 60px rgba(36,58,94,.35);';
      card.innerHTML = `
        <div style="font-size:2.6rem;margin-bottom:8px">${meta.emoji}</div>
        <h2 style="margin:0 0 6px;font-size:1.35rem;color:#cfe3f1;">Time for a break!</h2>
        <p style="margin:0 0 8px;font-size:1.02rem;color:#5f86a6;line-height:1.55;">25 minutes done — a 2-min game helps you refocus.</p>
        <p style="margin:0 0 20px;font-size:1.02rem;color:#8fb6d8;font-weight:700;">${meta.label}</p>
        <p style="margin:0 0 18px;font-size:0.95rem;color:#5f86a6;">${meta.desc}</p>
      `;
  
      const playBtn = document.createElement('button');
      playBtn.textContent = '▶ Play now';
      playBtn.style.cssText = 'background:#243a5e;color:#cfe3f1;border:none;border-radius:10px;padding:14px 28px;font-size:1.1rem;font-weight:700;cursor:pointer;margin-right:8px;';
  
      const skipBtn = document.createElement('button');
      skipBtn.textContent = 'Skip';
      skipBtn.style.cssText = 'background:transparent;color:#8fb6d8;border:1px solid #5f86a6;border-radius:10px;padding:14px 20px;font-size:1.1rem;cursor:pointer;';
  
      const btnRow = document.createElement('div');
      btnRow.style.cssText = 'display:flex;justify-content:center;gap:0;';
      btnRow.append(playBtn, skipBtn);
      card.appendChild(btnRow);
      el.appendChild(card);
      document.body.appendChild(el);
  
      playBtn.addEventListener('click', () => { el.remove(); launchGame(game, onClose); });
      skipBtn.addEventListener('click', () => { el.remove(); onClose(); });
    }
  
    // ── Article completion prompt ───────────────────────────────────────────
    // Called by article.js when the user finishes reading.
    // Shows which game is next in rotation and auto-launches it.
    window.AE_showArticleGamePrompt = function (onClose) {
      peekNextGame(game => {
        const meta    = GAME_META[game];
        const MODAL_ID = 'ae-article-game-prompt';
        document.getElementById(MODAL_ID)?.remove();
  
        const overlay = document.createElement('div');
        overlay.id = MODAL_ID;
        overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(36,58,94,.65);display:flex;align-items:center;justify-content:center;font-family:"Courier New",Courier,monospace;';
  
        const card = document.createElement('div');
        card.style.cssText = 'background:#243a5e;border:1px solid #5f86a6;border-radius:18px;padding:28px 24px;width:min(320px,90vw);color:#cfe3f1;text-align:center;box-shadow:0 20px 60px rgba(36,58,94,.35);';
        card.innerHTML = `
          <div style="font-size:2.6rem;margin-bottom:8px">${meta.emoji}</div>
          <h2 style="margin:0 0 6px;font-size:1.35rem;color:#cfe3f1;">Article complete! 🏆</h2>
          <p style="margin:0 0 6px;font-size:1.02rem;color:#5f86a6;">Great focus. Time for a 2-minute break.</p>
          <p style="margin:0 0 6px;font-size:1.02rem;color:#8fb6d8;font-weight:700;">${meta.label}</p>
          <p style="margin:0 0 20px;font-size:0.95rem;color:#5f86a6;">${meta.desc}</p>
        `;
  
        const playBtn = document.createElement('button');
        playBtn.textContent = '▶ Play now';
        playBtn.style.cssText = 'background:#243a5e;color:#cfe3f1;border:none;border-radius:10px;padding:14px 28px;font-size:1.1rem;font-weight:700;cursor:pointer;margin-right:8px;';
  
        const skipBtn = document.createElement('button');
        skipBtn.textContent = 'Skip break';
        skipBtn.style.cssText = 'background:transparent;color:#8fb6d8;border:1px solid #5f86a6;border-radius:10px;padding:14px 20px;font-size:1.1rem;cursor:pointer;';
  
        const btnRow = document.createElement('div');
        btnRow.style.cssText = 'display:flex;justify-content:center;';
        btnRow.append(playBtn, skipBtn);
        card.appendChild(btnRow);
        overlay.appendChild(card);
        document.body.appendChild(overlay);
  
        playBtn.addEventListener('click', () => {
          overlay.remove();
          // Advance rotation when play is clicked
          getNextGame((_enabled, _game) => {
            launchGame(game, () => { if (onClose) onClose(); });
          });
        });
        skipBtn.addEventListener('click', () => {
          overlay.remove();
          if (onClose) onClose();
        });
      });
    };
  
    // ── Launch game ─────────────────────────────────────────────────────────
    function launchGame(game, onClose) {
      const fn = window.AE_GAMES?.[game];
      if (fn) fn(() => { if (onClose) onClose(); });
      else { console.warn('[AE] Game script not found:', game); if (onClose) onClose(); }
    }
  
    // ── Boot ────────────────────────────────────────────────────────────────
    chrome.storage.local.get(['breakGamesEnabled'], data => {
      if (data.breakGamesEnabled !== false) schedule();
    });
  
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes.breakGamesEnabled) return;
      if (!changes.breakGamesEnabled.newValue) {
        if (breakTimer) { clearTimeout(breakTimer); breakTimer = null; }
      } else {
        schedule();
      }
    });
  })();
  