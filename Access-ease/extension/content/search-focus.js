(() => {
  const BLUR_CLASS = "ae-search-blur";
  const CLEAR_CLASS = "ae-search-clear";
  const STYLE_ID = "ae-search-focus-style";

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .${BLUR_CLASS} {
        filter: blur(3px) saturate(0.85) !important;
        opacity: 0.52 !important;
        transition: filter 120ms ease, opacity 120ms ease;
      }
      .${CLEAR_CLASS} {
        filter: none !important;
        opacity: 1 !important;
      }
    `;
    document.documentElement.appendChild(style);
  }

  function hostType() {
    const h = location.hostname;
    if (h.includes("google.")) return "google";
    if (h.includes("bing.com")) return "bing";
    if (h.includes("duckduckgo.com")) return "ddg";
    return "generic";
  }

  function getCandidates() {
    const host = hostType();
    if (host === "google") {
      return Array.from(document.querySelectorAll("#search .MjjYud, #search .g"));
    }
    if (host === "bing") {
      return Array.from(document.querySelectorAll("#b_results > li.b_algo, #b_results > .b_ans"));
    }
    if (host === "ddg") {
      return Array.from(
        document.querySelectorAll(
          "[data-testid='result'], .results .result, .react-results--main article",
        ),
      );
    }
    return Array.from(
      document.querySelectorAll("main article, main section, [role='main'] article"),
    );
  }

  function toTopLevel(nodes) {
    // Keep only outermost result containers to avoid parent/child blur conflicts.
    return nodes.filter((node) => !nodes.some((other) => other !== node && other.contains(node)));
  }

  function isVisible(el) {
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 18) return false;
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    if (vh <= 0) return false;
    if (rect.bottom <= 0 || rect.top >= vh) return false;
    const visiblePx = Math.min(rect.bottom, vh) - Math.max(rect.top, 0);
    // Require meaningful on-screen area so off-screen cards do not stay clear.
    return visiblePx >= Math.min(56, rect.height * 0.35);
  }

  function updateBlur() {
    const all = toTopLevel(getCandidates());
    if (!all.length) return;
    const visible = all
      .filter(isVisible)
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);

    // Keep roughly one-third clear so ~two-thirds remain blurred for stronger focus.
    const clearCount = Math.max(1, Math.ceil(visible.length / 3));
    const clear = new Set(visible.slice(0, clearCount));

    for (const el of all) {
      if (clear.has(el)) {
        el.classList.remove(BLUR_CLASS);
        el.classList.add(CLEAR_CLASS);
      } else {
        el.classList.add(BLUR_CLASS);
        el.classList.remove(CLEAR_CLASS);
      }
    }
  }

  let rafId = 0;
  function queueUpdate() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      updateBlur();
    });
  }

  function installObservers() {
    window.addEventListener("scroll", queueUpdate, { passive: true });
    window.addEventListener("resize", queueUpdate, { passive: true });

    const mo = new MutationObserver(queueUpdate);
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  injectStyle();
  installObservers();
  queueUpdate();
})();
