/**
 * Access-Ease — Declutter
 * Removes cookie banners, newsletter popups, chat widgets, and ads.
 * Runs immediately, on DOM changes, and sweeps periodically for delayed popups.
 */
(function () {
    'use strict';
  
    const SELECTORS = [
      // OneTrust / Cookiebot / TrustArc (most common consent tools)
      '#onetrust-banner-sdk', '#onetrust-consent-sdk', '.onetrust-pc-dark-filter',
      '#cookiebanner', '#cookie-banner', '#cookie-notice', '#cookie-law-info-bar',
      '#CybotCookiebotDialog', '#CybotCookiebotDialogBodyUnderlay',
      '.cc-window', '.cc-banner', '.cc-floating', // Cookie Consent JS
      '[id*="cookie-banner"]', '[class*="cookie-banner"]',
      '[id*="cookie-consent"]', '[class*="cookie-consent"]',
      '[id*="cookie-notice"]', '[class*="cookie-notice"]',
      '[id*="cookiebanner"]', '[class*="cookiebanner"]',
      '[id*="gdpr"]', '[class*="gdpr"]',
      // Newsletter / signup modals
      '[class*="newsletter-modal"]', '[class*="newsletter-popup"]',
      '[class*="email-popup"]', '[class*="email-modal"]',
      '[class*="email-capture"]', '[class*="subscribe-popup"]',
      '[class*="signup-modal"]', '[class*="signup-popup"]',
      '[class*="lead-popup"]', '[class*="lead-modal"]',
      '[id*="newsletter"]', '[id*="subscribe"]',
      // Push notification prompts
      '[class*="push-prompt"]', '[class*="push-notification"]',
      '[id*="push-prompt"]', '[class*="notification-prompt"]',
      // Chat / support widgets
      '#hubspot-messages-iframe-container',
      '#intercom-container', '#intercom-frame',
      '[class*="intercom-"]',
      '#tidio-chat', '#tidio-chat-iframe',
      '#drift-widget-container', '[id*="drift-widget"]',
      '[id*="freshchat"]', '[id*="crisp-chatbox"]',
      '#launcher', // Zendesk
      // App download banners
      '.smartbanner', '[class*="smart-banner"]', '[id*="app-banner"]',
      // Exit-intent overlays
      '[class*="exit-popup"]', '[class*="exit-intent"]',
      '[id*="exit-popup"]', '[id*="exit-intent"]',
      // Generic overlay/modal that isn't page content
      '[class*="overlay--cookie"]', '[class*="modal--cookie"]',
      // Specific known sites
      '.truste-overlay', '.truste-box-button', // TrustArc
      '#sp-cc', // Amazon cookie
      '.fc-consent-root', // Funding Choices (Google)
      '.qc-cmp2-container', // Quantcast
    ];
  
    const CSS_BLOCK = `
      ins.adsbygoogle,
      [id*="google_ads_iframe"],
      [id*="div-gpt-ad"],
      [class*="adsbygoogle"],
      [data-ad-slot], [data-ad-unit],
      [class*=" ad-"], [class*="ad- "],
      .fc-consent-root,
      .qc-cmp2-container,
      #sp-cc {
        display: none !important;
      }
    `;
  
    function injectCSS() {
      if (document.getElementById('ae-declutter-css')) return;
      const s = document.createElement('style');
      s.id = 'ae-declutter-css';
      s.textContent = CSS_BLOCK;
      (document.head || document.documentElement).appendChild(s);
    }
  
    function removeClutter() {
      for (const sel of SELECTORS) {
        try {
          document.querySelectorAll(sel).forEach(el => {
            const tag = el.tagName?.toLowerCase();
            // Never remove structural page elements
            if (['html','body','main','header','nav','footer','article'].includes(tag)) return;
            el.remove();
          });
        } catch (_) {}
      }
    }
  
    // Run immediately
    injectCSS();
    if (document.body) removeClutter();
  
    // Run on DOM ready
    document.addEventListener('DOMContentLoaded', removeClutter);
  
    // Watch for dynamically injected popups
    new MutationObserver(removeClutter).observe(
      document.documentElement,
      { childList: true, subtree: true }
    );
  
    // Sweep every 1s for first 15s to catch delayed popups
    let sweeps = 0;
    const sweepInterval = setInterval(() => {
      removeClutter();
      if (++sweeps >= 15) clearInterval(sweepInterval);
    }, 1000);
  
  })();
  