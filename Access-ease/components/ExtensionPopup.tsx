"use client";

import { cn } from "@/lib/utils";
import { Bookmark, BookmarkX } from "lucide-react";
import AccessEaseLogo from "./AccessEaseLogo";

interface ExtensionPopupProps {
  isOpen: boolean;
  accessEaseOn: boolean;
  onToggle: () => void;
  onClose: () => void;
  bookmarksVisible: boolean;
  onToggleBookmarks: () => void;
}

const ExtensionPopup = ({
  isOpen,
  accessEaseOn,
  onToggle,
  onClose,
  bookmarksVisible,
  onToggleBookmarks,
}: ExtensionPopupProps) => {
  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="absolute top-full right-0 mt-1 w-64 bg-card border border-border rounded-xl shadow-lg z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
        {/* Header */}
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AccessEaseLogo size="md" active={accessEaseOn} />
            <div>
              <h3 className="font-bold text-sm text-foreground">Access-Ease</h3>
              <p className="text-[10px] text-muted-foreground leading-none">ADHD Focus Extension</p>
            </div>
          </div>
          {/* On/Off toggle */}
          <button
            onClick={onToggle}
            className={cn(
              "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none",
              accessEaseOn ? "bg-teal-600" : "bg-muted"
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

        <div className="p-4 space-y-3">
          <p className="text-xs text-muted-foreground">
            {accessEaseOn
              ? "Focus mode active - distractions removed."
              : "Turn on to enable focus mode for distraction-free browsing."}
          </p>

          {accessEaseOn && (
            <>
              {/* Bookmarks toggle */}
              <button
                onClick={onToggleBookmarks}
                className="w-full flex items-center justify-between p-2 rounded-lg bg-secondary text-secondary-foreground hover:bg-accent text-xs"
              >
                <span className="flex items-center gap-1.5">
                  {bookmarksVisible ? (
                    <Bookmark className="w-3.5 h-3.5" />
                  ) : (
                    <BookmarkX className="w-3.5 h-3.5" />
                  )}
                  {bookmarksVisible ? "Hide Bookmarks" : "Show Bookmarks"}
                </span>
              </button>

              <div className="text-xs text-muted-foreground space-y-1.5 pt-1">
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-teal-600" />
                  <span>Top results highlighted per scroll</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-teal-600" />
                  <span>Distracting results blurred</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-teal-600" />
                  <span>Max 3 tabs visible</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-teal-600" />
                  <span>Social media blocked</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-teal-600" />
                  <span>Ads & popups removed</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-teal-600" />
                  <span>Reading tools for articles</span>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default ExtensionPopup;
