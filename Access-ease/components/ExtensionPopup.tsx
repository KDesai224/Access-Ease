"use client";

import { cn } from "@/lib/utils";
import { Bookmark, BookmarkX, Minus, Plus } from "lucide-react";
import AccessEaseLogo from "./AccessEaseLogo";

interface ExtensionPopupProps {
  isOpen: boolean;
  accessEaseOn: boolean;
  onToggle: () => void;
  onClose: () => void;
  bookmarksVisible: boolean;
  onToggleBookmarks: () => void;
  // New props
  socialBlockEnabled: boolean;
  onToggleSocialBlock: () => void;
  ytFocusEnabled: boolean;
  onToggleYtFocus: () => void;
  maxVisibleTabs: number;
  onChangeMaxTabs: (delta: number) => void;
  hiddenTabs: { id: string; title: string; url: string }[];
  onUnhideTab: (id: string) => void;
  simplifiedViewActive: boolean;
  onToggleSimplifiedView: () => void;
  currentContentType: string;
}

const ExtensionPopup = ({
  isOpen,
  accessEaseOn,
  onToggle,
  onClose,
  bookmarksVisible,
  onToggleBookmarks,
  socialBlockEnabled,
  onToggleSocialBlock,
  ytFocusEnabled,
  onToggleYtFocus,
  maxVisibleTabs,
  onChangeMaxTabs,
  hiddenTabs,
  onUnhideTab,
  simplifiedViewActive,
  onToggleSimplifiedView,
  currentContentType,
}: ExtensionPopupProps) => {
  if (!isOpen) return null;

  const canSimplify = currentContentType === "dynamic-site" || currentContentType === "article";

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="absolute top-full right-0 mt-1 w-72 bg-card border border-border rounded-xl shadow-lg z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
        {/* Header */}
        <div className="p-3 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AccessEaseLogo size="md" active={accessEaseOn} />
            <div>
              <h3 className="font-bold text-sm text-foreground">Access-Ease</h3>
              <p className="text-[10px] text-muted-foreground leading-none">Calmer browsing</p>
            </div>
          </div>
          <button
            onClick={onToggle}
            className={cn(
              "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none",
              accessEaseOn ? "bg-[#0747a1]" : "bg-muted"
            )}
            title={accessEaseOn ? "Turn Off" : "Turn On"}
          >
            <span
              className={cn(
                "inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
                accessEaseOn ? "translate-x-6" : "translate-x-1"
              )}
            />
          </button>
        </div>

        <div className="divide-y divide-border">
          {/* Social media blocking */}
          <div className="p-3">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold text-foreground">Social media blocking</p>
              <button
                onClick={onToggleSocialBlock}
                className={cn(
                  "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
                  socialBlockEnabled ? "bg-[#0747a1]" : "bg-muted"
                )}
              >
                <span className={cn("inline-block h-3 w-3 rounded-full bg-white shadow-sm transition-transform", socialBlockEnabled ? "translate-x-5" : "translate-x-1")} />
              </button>
            </div>
            <p className="text-[10px] text-muted-foreground">
              Blocks Instagram, Facebook, X, TikTok, Reddit and more. Snooze for 15 min on any blocked page.
            </p>
          </div>

          {/* YouTube focus */}
          <div className="p-3">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold text-foreground">YouTube focus</p>
              <button
                onClick={onToggleYtFocus}
                className={cn(
                  "relative inline-flex h-5 w-9 items-center rounded-full transition-colors",
                  ytFocusEnabled ? "bg-[#0747a1]" : "bg-muted"
                )}
              >
                <span className={cn("inline-block h-3 w-3 rounded-full bg-white shadow-sm transition-transform", ytFocusEnabled ? "translate-x-5" : "translate-x-1")} />
              </button>
            </div>
            <p className="text-[10px] text-muted-foreground">
              Blurs recommendations, idle pause, and <strong>Where Am I?</strong> recap button (bottom-right on watch pages).
            </p>
          </div>

          {/* Max visible tabs */}
          <div className="p-3">
            <p className="text-xs font-semibold text-foreground mb-2">Max visible tabs</p>
            <p className="text-[10px] text-muted-foreground mb-2">
              Tabs beyond this limit are hidden from the tab bar — still open, accessible below.
            </p>
            <div className="flex items-center gap-3">
              <button
                onClick={() => onChangeMaxTabs(-1)}
                className="w-7 h-7 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-sm font-bold text-foreground w-4 text-center">{maxVisibleTabs}</span>
              <button
                onClick={() => onChangeMaxTabs(1)}
                className="w-7 h-7 rounded-full border border-border flex items-center justify-center hover:bg-muted transition-colors"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Hidden tabs list */}
          {hiddenTabs.length > 0 && (
            <div className="p-3">
              <p className="text-xs font-semibold text-foreground mb-2">
                Hidden tabs <span className="text-muted-foreground font-normal">({hiddenTabs.length})</span>
              </p>
              <p className="text-[10px] text-muted-foreground mb-2">Click any tab to bring it back into view.</p>
              <ul className="space-y-1">
                {hiddenTabs.map((tab) => (
                  <li key={tab.id}>
                    <button
                      onClick={() => { onUnhideTab(tab.id); onClose(); }}
                      className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-muted text-xs text-foreground truncate transition-colors"
                    >
                      {tab.title || tab.url}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Page tools */}
          <div className="p-3 space-y-2">
            <p className="text-xs font-semibold text-foreground">Page tools</p>
            <button
              onClick={onToggleBookmarks}
              className="w-full flex items-center justify-between p-2 rounded-lg bg-secondary text-secondary-foreground hover:bg-accent text-xs transition-colors"
            >
              <span className="flex items-center gap-1.5">
                {bookmarksVisible ? <Bookmark className="w-3.5 h-3.5" /> : <BookmarkX className="w-3.5 h-3.5" />}
                {bookmarksVisible ? "Hide bookmarks bar" : "Show bookmarks bar"}
              </span>
            </button>
            {canSimplify && (
              <button
                onClick={onToggleSimplifiedView}
                className={cn(
                  "w-full flex items-center justify-between p-2 rounded-lg text-xs transition-colors",
                  simplifiedViewActive
                    ? "bg-[#0747a1]/10 border border-[#0747a1]/30 text-[#0747a1]"
                    : "bg-secondary text-secondary-foreground hover:bg-accent"
                )}
              >
                <span>🎭 Simplified view: {simplifiedViewActive ? "On" : "Off"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default ExtensionPopup;