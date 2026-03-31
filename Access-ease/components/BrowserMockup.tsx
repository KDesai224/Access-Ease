"use client";

import { useState, useCallback, useEffect } from "react";
import { Plus, MoreVertical, Search, Puzzle, Eye } from "lucide-react";
import AccessEaseLogo from "./AccessEaseLogo";
import {
  Tab,
  SEARCH_RESULTS_MAP,
  DEFAULT_RESULTS,
  BLOCKED_KEYWORDS,
  SearchResult,
  getFavicon,
  getContentLabel,
} from "@/types/browser";
import { cn } from "@/lib/utils";
import ChromeTab from "./ChromeTab";
import AddressBar from "./AddressBar";
import BookmarksBar from "./BookmarksBar";
import SearchResults from "./SearchResults";
import ExtensionPopup from "./ExtensionPopup";
import ArticlePage from "./ArticlePage";
import YouTubePage from "./YouTubePage";
import DynamicWebsitePage from "./DynamicWebsitePage";
import AppleWebsitePage from "./AppleWebsitePage";
import AdsOverlay from "./AdsOverlay";
import OnboardingFlow, { GameType } from "./OnboardingFlow";

let tabCounter = Date.now();

const MAX_VISIBLE_TABS = 3;
const MAX_UNHIDE_LIMIT = 6;

const createTab = (
  title = "New Tab",
  url = "",
  contentType: Tab["contentType"] = "newtab",
  contentId?: string
): Tab => ({
  id: `tab-${tabCounter++}`,
  title,
  url,
  isActive: true,
  isHidden: false,
  contentType,
  contentId,
});

const SOCIAL_DOMAINS = ["instagram", "facebook", "twitter", "x.com", "tiktok", "reddit", "snapchat", "threads", "pinterest", "linkedin"];

const BrowserMockup = () => {
  const [tabs, setTabs] = useState<Tab[]>([
    { id: "tab-0", title: "New Tab", url: "", isActive: true, isHidden: false, contentType: "newtab" },
  ]);
  const [addressValue, setAddressValue] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [accessEaseOn, setAccessEaseOn] = useState(false);
  const [extensionOpen, setExtensionOpen] = useState(false);
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const [bookmarksVisible, setBookmarksVisible] = useState(true);
  const [showAds, setShowAds] = useState(false);
  const [hiddenMenuOpen, setHiddenMenuOpen] = useState(false);
  const [socialBlockEnabled, setSocialBlockEnabled] = useState(true);
  const [ytFocusEnabled, setYtFocusEnabled] = useState(true);
  const [maxVisibleTabs, setMaxVisibleTabs] = useState(MAX_VISIBLE_TABS);
  const [simplifiedViewActive, setSimplifiedViewActive] = useState(false);
  const [showSocialBlockOverlay, setShowSocialBlockOverlay] = useState(false);
  const [socialSnoozedUntil, setSocialSnoozedUntil] = useState(0);
  const [declutterEnabled, setDeclutterEnabled] = useState(true);

  // Onboarding state
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [selectedGames, setSelectedGames] = useState<GameType[]>([]);

  const activeTab = tabs.find((t) => t.isActive);

  // Compute visible tabs
  const getVisibleTabs = useCallback(() => {
    const nonHidden = tabs.filter((t) => !t.isHidden);
    if (!accessEaseOn) return nonHidden;
    if (nonHidden.length <= maxVisibleTabs) return nonHidden;
    const activeIdx = nonHidden.findIndex((t) => t.isActive);
    const visible = new Set<number>();
    visible.add(activeIdx);
    for (let i = nonHidden.length - 1; i >= 0 && visible.size < maxVisibleTabs; i--) {
      visible.add(i);
    }
    return nonHidden.filter((_, i) => visible.has(i));
  }, [tabs, accessEaseOn, maxVisibleTabs]);

  const visibleTabs = getVisibleTabs();

  // All hidden tabs
  const getAllHiddenTabs = useCallback(() => {
    const userHidden = tabs.filter((t) => t.isHidden);
    if (!accessEaseOn) return userHidden;
    const visibleIds = new Set(visibleTabs.map((t) => t.id));
    const autoHidden = tabs.filter((t) => !t.isHidden && !visibleIds.has(t.id));
    return [...userHidden, ...autoHidden];
  }, [tabs, accessEaseOn, visibleTabs]);

  const allHiddenTabs = getAllHiddenTabs();

  // Control demo state based on onboarding step
  useEffect(() => {
    if (!showOnboarding) return;

    switch (onboardingStep) {
      case 1:
        // Welcome — clean new tab, AE off
        setAccessEaseOn(false);
        setExtensionOpen(false);
        setSimplifiedViewActive(false);
        setShowSocialBlockOverlay(false);
        setShowAds(false);
        setTabs([createTab()]);
        setAddressValue("");
        break;
      case 2:
        // Control centre — open the popup so user can see it
        setExtensionOpen(true);
        break;
      case 3:
        // Reading tools — open article with AE on so toolbar appears
        setExtensionOpen(false);
        setAccessEaseOn(true);
        setTabs([createTab("Tech Article", "techcrunch.com/ai-2025", "article", "ai-2025")]);
        setAddressValue("techcrunch.com/ai-2025");
        break;
      case 4:
        // Ads and clutter — show ads overlay so user sees what gets removed
        setExtensionOpen(false);
        setDeclutterEnabled(false);
        setShowAds(true);
        break;
      case 5:
        // Calmer tab bar — multiple tabs so hiding is visible
        setShowAds(false);
        setDeclutterEnabled(true);
        setAccessEaseOn(true);
        setTabs([
          createTab("Tech Article", "techcrunch.com/ai-2025", "article", "ai-2025"),
          { ...createTab("Search", "google.com", "search"), isActive: false },
          { ...createTab("YouTube", "youtube.com", "youtube"), isActive: false },
          { ...createTab("Apple", "apple.com", "dynamic-site", "apple"), isActive: false },
          { ...createTab("Docs", "docs.google.com", "newtab"), isActive: false },
        ]);
        break;
      case 6:
        // Social media blocking — show the block overlay
        setShowAds(false);
        setAccessEaseOn(true);
        setSocialBlockEnabled(true);
        setTabs([createTab("Instagram", "instagram.com", "newtab")]);
        setAddressValue("instagram.com");
        setShowSocialBlockOverlay(true);
        break;
      case 7:
        // Simplified pages — show Apple site in dynamic animated mode
        setShowSocialBlockOverlay(false);
        setAccessEaseOn(false);
        setSimplifiedViewActive(false);
        setTabs([createTab("Apple", "apple.com/iphone", "dynamic-site", "apple")]);
        setAddressValue("apple.com/iphone");
        break;
      case 8:
        // YouTube focus tools
        setAccessEaseOn(true);
        setTabs([createTab("YouTube", "youtube.com/watch", "youtube", "neural-nets")]);
        setAddressValue("youtube.com/watch?v=aircAruvnKk");
        break;
      case 9:
        // Break games — show article context
        setTabs([createTab("Tech Article", "techcrunch.com/ai-2025", "article", "ai-2025")]);
        setAddressValue("techcrunch.com/ai-2025");
        break;
      case 10:
        // All set — clean new tab with AE on
        setTabs([createTab()]);
        setAddressValue("");
        setAccessEaseOn(true);
        setExtensionOpen(false);
        break;
    }
  }, [onboardingStep, showOnboarding]);

  const activateTab = useCallback(
    (id: string) => {
      setTabs((prev) => prev.map((t) => ({ ...t, isActive: t.id === id })));
      const tab = tabs.find((t) => t.id === id);
      if (tab) {
        setAddressValue(tab.url);
        if (socialBlockEnabled && accessEaseOn) {
          const isSocial = SOCIAL_DOMAINS.some((d) => tab.url.includes(d));
          if (isSocial && Date.now() > socialSnoozedUntil) {
            setShowSocialBlockOverlay(true);
          }
        }
      }
    },
    [tabs, socialBlockEnabled, accessEaseOn, socialSnoozedUntil]
  );

  const addTab = useCallback(() => {
    setTabs((prev) => {
      const deactivated = prev.map((t) => ({ ...t, isActive: false }));
      return [...deactivated, createTab()];
    });
    setAddressValue("");
    setSearchQuery("");
    setSearchResults([]);
    setHasSearched(false);
  }, []);

  const closeTab = useCallback((id: string) => {
    setTabs((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((t) => t.id !== id);
      if (!filtered.some((t) => t.isActive)) {
        filtered[filtered.length - 1].isActive = true;
      }
      return filtered;
    });
  }, []);

  const hideTab = useCallback((id: string) => {
    setTabs((prev) => {
      const updated = prev.map((t) =>
        t.id === id ? { ...t, isHidden: true, isActive: false } : t
      );
      if (!updated.some((t) => t.isActive && !t.isHidden)) {
        const firstVisible = updated.find((t) => !t.isHidden);
        if (firstVisible) firstVisible.isActive = true;
      }
      return updated;
    });
  }, []);

  const unhideTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        const currentlyVisible = prev.filter((t) => !t.isHidden).length;
        if (currentlyVisible >= MAX_UNHIDE_LIMIT) return prev;
        return prev.map((t) =>
          t.id === id ? { ...t, isHidden: false, isActive: true } : { ...t, isActive: false }
        );
      });
      setHiddenMenuOpen(false);
      const tab = tabs.find((t) => t.id === id);
      if (tab) setAddressValue(tab.url);
    },
    [tabs]
  );

  const handleSearch = useCallback(
    (query: string) => {
      if (blockedMessage) setBlockedMessage(null);
      const lowerQuery = query.toLowerCase().trim();

      if (accessEaseOn && socialBlockEnabled) {
        const isSocialSearch = SOCIAL_DOMAINS.some((d) => lowerQuery.includes(d));
        const isBlockedKeyword = BLOCKED_KEYWORDS.find((kw) => lowerQuery.includes(kw));
        if (isSocialSearch || isBlockedKeyword) {
          const fakeDomain = SOCIAL_DOMAINS.find((d) => lowerQuery.includes(d)) ?? "social";
          setTabs((prev) => {
            const deactivated = prev.map((t) => ({ ...t, isActive: false }));
            return [...deactivated, {
              id: `tab-social-${Date.now()}`,
              title: lowerQuery,
              url: `${fakeDomain}.com`,
              isActive: true,
              isHidden: false,
              contentType: "newtab" as const,
            }];
          });
          setAddressValue(`${fakeDomain}.com`);
          if (Date.now() > socialSnoozedUntil) {
            setShowSocialBlockOverlay(true);
          }
          return;
        }
      }

      const key = Object.keys(SEARCH_RESULTS_MAP).find((k) =>
        lowerQuery.includes(k.toLowerCase())
      );
      const results = key ? SEARCH_RESULTS_MAP[key] : DEFAULT_RESULTS;

      setSearchQuery(query);
      setSearchResults(results);
      setHasSearched(true);
      const newUrl = `google.com/search?q=${encodeURIComponent(query)}`;
      setTabs((prev) =>
        prev.map((t) =>
          t.isActive ? { ...t, title: query, url: newUrl, contentType: "search" as const } : t
        )
      );
      setAddressValue(newUrl);
    },
    [accessEaseOn, socialBlockEnabled, socialSnoozedUntil, blockedMessage]
  );

  const handleResultClick = useCallback(
    (result: SearchResult, index: number) => {
      const lowerQuery = searchQuery.toLowerCase();
      let contentType: Tab["contentType"] = "article";
      let contentId = "generic";

      if (lowerQuery.includes("tech article")) {
        if (index === 0) contentId = "ai-2025";
        else if (index === 1) contentId = "wasm";
        else return;
      } else if (lowerQuery.includes("videos on machine learning")) {
        if (index === 0) {
          contentType = "youtube";
          contentId = "neural-nets";
        } else return;
      } else if (lowerQuery.includes("apple")) {
        if (index === 0) {
          contentType = "dynamic-site";
          contentId = "apple";
        } else return;
      } else return;

      const newTab = createTab(result.title, result.url, contentType, contentId);
      setTabs((prev) => {
        const deactivated = prev.map((t) => ({ ...t, isActive: false }));
        return [...deactivated, newTab];
      });
      setAddressValue(result.url);
    },
    [searchQuery]
  );

  const toggleAccessEase = () => {
    if (accessEaseOn) {
      setTabs((prev) => prev.map((t) => ({ ...t, isHidden: false })));
      setBookmarksVisible(true);
      setSimplifiedViewActive(false);
      setDeclutterEnabled(true);
      if (activeTab?.contentType === "article") {
        setShowAds(true);
      }
    } else {
      setBookmarksVisible(false);
    }
    setAccessEaseOn((prev) => !prev);
    setExtensionOpen(false);
  };

  const handleChangeMaxTabs = useCallback((delta: number) => {
    setMaxVisibleTabs((prev) => Math.min(8, Math.max(1, prev + delta)));
  }, []);

  const hiddenByLimitCount = accessEaseOn
    ? Math.max(0, tabs.filter((t) => !t.isHidden).length - visibleTabs.length)
    : 0;

  const getKeyword = (title: string) => {
    const words = title.split(/[\s:—–\-|]+/).filter(Boolean);
    if (words.length <= 2) return title;
    return words.slice(0, 2).join(" ");
  };

  const getRemainder = (title: string) => {
    const words = title.split(/[\s:—–\-|]+/).filter(Boolean);
    if (words.length <= 2) return "";
    return words.slice(2).join(" ");
  };

  const handleOnboardingComplete = (games: GameType[]) => {
    setSelectedGames(games);
    setShowOnboarding(false);
    setShowSocialBlockOverlay(false);
    setShowAds(false);
    setDeclutterEnabled(true);
    setTabs([createTab()]);
    setAddressValue("");
    setAccessEaseOn(true);
  };

  const handleOnboardingSkip = () => {
    setShowOnboarding(false);
    setShowSocialBlockOverlay(false);
    setShowAds(false);
    setDeclutterEnabled(true);
    setTabs([createTab()]);
    setAddressValue("");
    setAccessEaseOn(false);
  };

  return (
    <div className="w-full max-w-5xl mx-auto rounded-xl overflow-hidden border border-border shadow-2xl relative">
      {/* Title bar */}
      <div className="flex items-center justify-between bg-muted px-2 pt-2">
        <div className="flex items-center gap-0.5 flex-1 min-w-0">
          {visibleTabs.map((tab) => (
            <ChromeTab
              key={tab.id}
              tab={tab}
              onActivate={activateTab}
              onClose={closeTab}
              onHide={hideTab}
              accessEaseOn={accessEaseOn}
            />
          ))}
          {hiddenByLimitCount > 0 && (
            <div className="px-2 py-1 text-xs text-muted-foreground bg-muted/50 rounded-t-lg">
              +{hiddenByLimitCount} more
            </div>
          )}
          {/* Hidden tabs dropdown */}
          {accessEaseOn && allHiddenTabs.length > 0 && (
            <div className="relative">
              <div className="relative">
                <button
                  data-onboarding="tab-bar"
                  onClick={() => setHiddenMenuOpen(!hiddenMenuOpen)}
                  className={cn(
                    "p-1.5 rounded-full hover:bg-muted text-muted-foreground transition-colors relative",
                    showOnboarding && onboardingStep === 5 ? "onboarding-highlight" : ""
                  )}
                  title={`${allHiddenTabs.length} hidden tab${allHiddenTabs.length > 1 ? "s" : ""}`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span className="absolute -top-0.5 -right-0.5 bg-[#0747a1] text-white text-[9px] font-bold rounded-full w-3.5 h-3.5 flex items-center justify-center">
                    {allHiddenTabs.length}
                  </span>
                </button>
              </div>
              {hiddenMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setHiddenMenuOpen(false)} />
                  <div className="absolute top-full left-0 mt-1 w-72 bg-card border border-border rounded-xl shadow-lg z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                    <div className="px-3 py-2 border-b border-border">
                      <p className="text-xs font-bold text-foreground">
                        Hidden Tabs ({allHiddenTabs.length})
                      </p>
                    </div>
                    <div className="max-h-48 overflow-y-auto">
                      {allHiddenTabs.map((tab) => {
                        const favicon = getFavicon(tab.url, tab.contentType);
                        const label = getContentLabel(tab.contentType);
                        const keyword = getKeyword(tab.title);
                        const remainder = getRemainder(tab.title);
                        return (
                          <button
                            key={tab.id}
                            onClick={() => unhideTab(tab.id)}
                            className="w-full flex items-center gap-2 px-3 py-2 hover:bg-accent text-left transition-colors"
                          >
                            <span className="text-sm flex-shrink-0">{favicon}</span>
                            <div className="min-w-0 flex-1">
                              <p className="text-xs truncate">
                                <span className="font-bold text-foreground">{keyword}</span>
                                {remainder && (
                                  <span className="text-muted-foreground">: {remainder}</span>
                                )}
                              </p>
                              <p className="text-[10px] text-muted-foreground">{label}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
          <button
            onClick={addTab}
            className="p-1.5 rounded-full hover:bg-muted text-muted-foreground transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-2 px-2 pb-1">
          <div className="w-3 h-3 rounded-full bg-[hsl(40_90%_60%)]" />
          <div className="w-3 h-3 rounded-full bg-[hsl(140_50%_55%)]" />
          <div className="w-3 h-3 rounded-full bg-[hsl(0_70%_60%)]" />
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-background border-b border-border">
        <div className="flex items-center gap-1">
          <div className="flex-1">
            <AddressBar
              url={addressValue}
              onUrlChange={setAddressValue}
              onSearch={handleSearch}
              blockedMessage={blockedMessage}
            />
          </div>
          <div className="relative pr-2">
            <button
              data-onboarding="extension-icon"
              onClick={() => setExtensionOpen(!extensionOpen)}
              className={cn(
                "p-1 rounded-full transition-all",
                accessEaseOn
                  ? "shadow-[0_0_10px_rgba(7,71,161,0.4)]"
                  : "hover:bg-muted",
                showOnboarding && [2, 4, 6].includes(onboardingStep)
                  ? "onboarding-highlight"
                  : ""
              )}
              title="Access-Ease Extension"
            >
              {accessEaseOn ? (
                <AccessEaseLogo size="sm" active={true} />
              ) : (
                <Puzzle className="w-5 h-5 text-muted-foreground" />
              )}
            </button>
            <ExtensionPopup
              isOpen={extensionOpen}
              accessEaseOn={accessEaseOn}
              onToggle={toggleAccessEase}
              onClose={() => setExtensionOpen(false)}
              bookmarksVisible={bookmarksVisible}
              onToggleBookmarks={() => setBookmarksVisible((p) => !p)}
              socialBlockEnabled={socialBlockEnabled}
              onToggleSocialBlock={() => setSocialBlockEnabled((p) => !p)}
              ytFocusEnabled={ytFocusEnabled}
              onToggleYtFocus={() => setYtFocusEnabled((p) => !p)}
              maxVisibleTabs={maxVisibleTabs}
              onChangeMaxTabs={handleChangeMaxTabs}
              hiddenTabs={allHiddenTabs}
              onUnhideTab={unhideTab}
              simplifiedViewActive={simplifiedViewActive}
              onToggleSimplifiedView={() => setSimplifiedViewActive((p) => !p)}
              currentContentType={activeTab?.contentType ?? "newtab"}
              declutterEnabled={declutterEnabled}
              onToggleDeclutter={() => setDeclutterEnabled((p) => !p)}
            />
          </div>
          <button className="p-1.5 rounded-full hover:bg-muted text-muted-foreground mr-2">
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>
        <BookmarksBar visible={bookmarksVisible} />
      </div>

      {/* Content area */}
      <div
        className={cn(
          "bg-background h-[500px] relative",
          accessEaseOn && activeTab?.contentType === "search" && "select-none"
        )}
      >
        {activeTab?.contentType === "newtab" && (
          <div className="flex flex-col items-center justify-center py-24 px-6 h-full">
            <h2 className="text-6xl font-medium tracking-tight mb-8">
              <span className="text-primary">G</span>
              <span className="text-destructive">o</span>
              <span className="text-[hsl(45_90%_50%)]">o</span>
              <span className="text-primary">g</span>
              <span className="text-[hsl(140_50%_45%)]">l</span>
              <span className="text-destructive">e</span>
            </h2>
            <div className="w-full max-w-lg">
              <div className="flex items-center border border-border rounded-full px-5 py-3 hover:shadow-md transition-shadow bg-card">
                <Search className="w-4 h-4 text-muted-foreground mr-3" />
                <input
                  type="text"
                  value={addressValue}
                  onChange={(e) => setAddressValue(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch(addressValue)}
                  className="flex-1 outline-none text-sm bg-transparent placeholder:text-muted-foreground"
                  placeholder='Try "Tech article", "Videos on machine learning", or "Apple"'
                />
              </div>
              {blockedMessage && (
                <div className="mt-3 bg-destructive text-destructive-foreground text-xs px-4 py-2 rounded-lg text-center animate-in fade-in">
                  {blockedMessage}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab?.contentType === "search" && (
          <SearchResults
            results={searchResults}
            query={searchQuery}
            accessEaseOn={accessEaseOn}
            onResultClick={handleResultClick}
          />
        )}

        {activeTab?.contentType === "article" && (
          <ArticlePage
            contentId={activeTab.contentId || "ai-2025"}
            accessEaseOn={accessEaseOn}
            highlightStep={showOnboarding ? onboardingStep : 0}
            simplifiedView={simplifiedViewActive}
            declutterEnabled={declutterEnabled}
          />
        )}

        {activeTab?.contentType === "youtube" && (
          <YouTubePage
            accessEaseOn={accessEaseOn}
            ytFocusEnabled={ytFocusEnabled}
            highlightStep={showOnboarding ? onboardingStep : 0}
          />
        )}

        {activeTab?.contentType === "dynamic-site" && activeTab?.contentId === "apple" && (
          <AppleWebsitePage
            accessEaseOn={accessEaseOn || simplifiedViewActive}
            highlightStep={showOnboarding ? onboardingStep : 0}
          />
        )}

        {/* Social Block Overlay */}
        {showSocialBlockOverlay && (
          <div className="absolute inset-0 z-50 bg-[#f7f7f5] flex flex-col items-center justify-center p-6">
            <div className="max-w-sm w-full text-center bg-white rounded-2xl border border-border shadow-lg p-8">
              <div className="w-12 h-12 rounded-full bg-[#0747a1]/10 flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">🛡</span>
              </div>
              <h2 className="text-lg font-bold text-foreground mb-2">Heads up</h2>
              <p className="text-sm text-muted-foreground mb-6">
                This is a social media site. You turned on blocking to help yourself stay focused.
              </p>
              <div className="flex flex-col gap-2">
                <button
                  onClick={() => {
                    setSocialSnoozedUntil(Date.now() + 15 * 60 * 1000);
                    setShowSocialBlockOverlay(false);
                  }}
                  className="w-full py-2.5 rounded-xl border border-border text-sm font-medium text-foreground hover:bg-muted transition-colors"
                >
                  Snooze for 15 min
                </button>
                <button
                  onClick={() => {
                    setShowSocialBlockOverlay(false);
                    setTabs((prev) => {
                      const updated = prev.filter((t) => !t.isActive);
                      if (updated.length) updated[updated.length - 1] = { ...updated[updated.length - 1], isActive: true };
                      return updated.length ? updated : prev;
                    });
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#0747a1] text-white text-sm font-medium hover:bg-[#90cbf9] hover:text-[#0747a1] transition-colors"
                >
                  Go back
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab?.contentType === "dynamic-site" && activeTab?.contentId !== "apple" && (
          <DynamicWebsitePage accessEaseOn={accessEaseOn} />
        )}

        {showAds && <AdsOverlay onClose={() => setShowAds(false)} />}
      </div>

      {/* Access-Ease status bar */}
      {accessEaseOn && (
        <div className="bg-[#0747a1] px-4 py-1.5 flex items-center gap-2">
          <AccessEaseLogo size="sm" active={true} />
          <span className="text-xs font-medium text-white">Access-Ease Active</span>
          <span className="text-xs text-[#90cbf9] ml-auto">
            Focus mode enabled · Social media blocked
          </span>
        </div>
      )}

      {/* Onboarding overlay */}
      <OnboardingFlow
        isActive={showOnboarding}
        currentStep={onboardingStep}
        onStepChange={setOnboardingStep}
        onComplete={handleOnboardingComplete}
        onSkip={handleOnboardingSkip}
      />
    </div>
  );
};

export default BrowserMockup;