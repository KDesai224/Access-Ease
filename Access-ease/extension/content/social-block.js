/**
 * Access-Ease — Social Media Block
 * Shows a focus reminder when visiting distracting social sites.
 * User can snooze for 15 min or go back.
 */
(function () {
    'use strict';
  
    const BLOCK_ID   = 'ae-social-block';
    const SNOOZE_KEY = 'ae_social_snooze_until';
  
    // Check if currently snoozed
    chrome.storage.local.get([SNOOZE_KEY, 'socialBlockEnabled'], data => {
      if (data.socialBlockEnabled === false) return; // user disabled it
  
      const snoozeUntil = Number(data[SNOOZE_KEY] || 0);
      if (Date.now() < snoozeUntil) return; // snoozed
  
      showBlock();
    });
  
    function showBlock() {
      if (document.getElementById(BLOCK_ID)) return;
  
      const site = location.hostname.replace(/^www\./, '').split('.')[0];
      const siteLabel = site.charAt(0).toUpperCase() + site.slice(1);
  
      const overlay = document.createElement('div');
      overlay.id = BLOCK_ID;
      overlay.style.cssText = [
        'position:fixed', 'inset:0', 'z-index:2147483647',
        'background:#243a5e',
        'display:flex', 'flex-direction:column', 'align-items:center', 'justify-content:center',
        'font-family:"Georgia","Times New Roman",serif',
        'padding:24px',
      ].join(';');
  
      const card = document.createElement('div');
      card.style.cssText = [
        'max-width:420px', 'width:100%', 'text-align:center',
        'background:#243a5e', 'border-radius:20px',
        'padding:44px 32px', 'box-shadow:0 8px 40px rgba(15,23,42,.4)',
        'border:1px solid #5f86a6',
      ].join(';');
  
      // Icon
      const icon = document.createElement('div');
      icon.textContent = '🛡';
      icon.style.cssText = 'font-size:3rem;margin-bottom:16px;';
  
      // Heading
      const heading = document.createElement('h1');
      heading.textContent = `${siteLabel} is blocked`;
      heading.style.cssText = 'font-size:2rem;font-weight:800;color:#fdf7ec;margin:0 0 12px;';
  
      // Message
      const msg = document.createElement('p');
      msg.textContent = 'Access-Ease is keeping you focused. Social media can wait.';
      msg.style.cssText = 'font-size:1.2rem;color:#fdf7ec;line-height:1.8;margin:0 0 36px;';
  
      // Buttons
      const btnRow = document.createElement('div');
      btnRow.style.cssText = 'display:flex;flex-direction:column;gap:10px;';
  
      const backBtn = document.createElement('button');
      backBtn.textContent = '← Go back';
      backBtn.style.cssText = [
        'background:#243a5e', 'color:#fdf7ec', 'border:none',
        'border-radius:12px', 'padding:14px 24px',
        'font-size:1.2rem', 'font-weight:700', 'cursor:pointer',
        'width:100%',
      ].join(';');
      backBtn.addEventListener('click', () => history.back());
  
      const snoozeBtn = document.createElement('button');
      snoozeBtn.textContent = 'Snooze block for 15 minutes';
      snoozeBtn.style.cssText = [
        'background:none', 'color:#fdf7ec', 'border:1px solid #5f86a6',
        'border-radius:12px', 'padding:12px 24px',
        'font-size:1.1rem', 'cursor:pointer', 'width:100%',
      ].join(';');
      snoozeBtn.addEventListener('click', () => {
        chrome.storage.local.set({ [SNOOZE_KEY]: Date.now() + 15 * 60 * 1000 });
        overlay.remove();
      });
  
      btnRow.append(backBtn, snoozeBtn);
  
      // AE badge at bottom
      const badge = document.createElement('p');
      badge.style.cssText = 'font-size:14px;color:#fdf7ec;margin:24px 0 0;';
      badge.innerHTML = 'Access-Ease · <span style="cursor:pointer;text-decoration:underline;" id="ae-disable-block">disable site blocking</span>';
  
      card.append(icon, heading, msg, btnRow, badge);
      overlay.appendChild(card);
      document.body.appendChild(overlay);
  
      // Disable link
      document.getElementById('ae-disable-block')?.addEventListener('click', () => {
        chrome.storage.local.set({ socialBlockEnabled: false });
        overlay.remove();
      });
  
      // Prevent scrolling the site behind
      document.body.style.overflow = 'hidden';
    }
  })();
  