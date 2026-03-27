"use client";

import { useState } from "react";
import { X, ChevronRight, ExternalLink } from "lucide-react";

interface AdsOverlayProps {
  onClose: () => void;
}

const AdsOverlay = ({ onClose }: AdsOverlayProps) => {
  const [closedItems, setClosedItems] = useState<Set<string>>(new Set());

  const close = (id: string) => {
    setClosedItems((prev) => {
      const next = new Set(prev).add(id);
      // Close overlay once cookie + 2 ads dismissed
      if (next.has("cookie") && next.has("ad1") && next.has("ad2")) {
        setTimeout(onClose, 400);
      }
      return next;
    });
  };

  return (
    <div className="absolute inset-0 z-50 pointer-events-none">
      {/* Dimmed backdrop */}
      <div className="absolute inset-0 bg-background/20 pointer-events-auto" />

      {/* Cookie consent banner - bottom */}
      {!closedItems.has("cookie") && (
        <div
          className="absolute bottom-0 left-0 right-0 bg-card border-t border-border shadow-lg pointer-events-auto"
          style={{ animation: "fade-in 0.4s ease-out both" }}
        >
          <div className="max-w-4xl mx-auto p-4 flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground mb-0.5">We value your privacy</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                We and our partners use cookies to store and/or access device information,
                personalise ads and content, measure performance, and develop and improve products.
                <span className="text-primary underline cursor-pointer"> Cookie Policy</span>
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => close("cookie")}
                className="text-xs text-muted-foreground border border-border rounded px-3 py-1.5 hover:bg-secondary transition-colors"
              >
                Manage preferences
              </button>
              <button
                onClick={() => close("cookie")}
                className="text-xs bg-primary text-primary-foreground rounded px-3 py-1.5 hover:bg-primary/90 transition-colors font-medium"
              >
                Accept all
              </button>
              <button
                onClick={() => close("cookie")}
                className="text-xs text-muted-foreground border border-border rounded px-3 py-1.5 hover:bg-secondary transition-colors"
              >
                Reject all
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Display ad - top right (realistic banner ad) */}
      {!closedItems.has("ad1") && (
        <div
          className="absolute top-4 right-4 w-72 bg-card border border-border rounded-lg shadow-xl overflow-hidden pointer-events-auto"
          style={{ animation: "fade-in 0.5s ease-out 0.4s both" }}
        >
          <div className="flex items-center justify-between bg-secondary px-3 py-1.5 border-b border-border">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wide">Sponsored</span>
            <button
              onClick={() => close("ad1")}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <div className="p-4">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[hsl(217_89%_51%)] to-[hsl(250_80%_60%)] flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-lg">N</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">
                  Notion - One workspace, everything you need
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Write, plan, collaborate, and get organised - all in one tool.
                </p>
              </div>
            </div>
            <button className="mt-3 w-full flex items-center justify-center gap-1.5 bg-foreground text-background text-xs font-medium px-3 py-2 rounded-md hover:opacity-90 transition-opacity">
              Try Notion free <ExternalLink className="w-3 h-3" />
            </button>
          </div>
          <div className="px-3 pb-2 flex items-center gap-1">
            <span className="text-[9px] text-muted-foreground/60">notion.so</span>
          </div>
        </div>
      )}

      {/* Newsletter / signup prompt - bottom left */}
      {!closedItems.has("ad2") && (
        <div
          className="absolute bottom-20 left-4 w-64 bg-card border border-border rounded-xl shadow-xl overflow-hidden pointer-events-auto"
          style={{ animation: "fade-in 0.5s ease-out 0.8s both" }}
        >
          <div className="flex items-center justify-between px-3 pt-3 pb-2">
            <span className="text-xs font-semibold text-foreground">Before you leave...</span>
            <button
              onClick={() => close("ad2")}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <div className="px-3 pb-3">
            <p className="text-xs text-muted-foreground mb-2.5 leading-relaxed">
              Get our weekly newsletter - expert summaries of the top tech articles, curated for you.
            </p>
            <div className="flex gap-1.5">
              <input
                className="flex-1 min-w-0 text-xs border border-input rounded px-2 py-1.5 bg-background focus:outline-none focus:ring-1 focus:ring-ring"
                placeholder="your@email.com"
              />
              <button className="bg-primary text-primary-foreground text-xs px-2.5 py-1.5 rounded flex items-center gap-0.5 hover:bg-primary/90 transition-colors flex-shrink-0">
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
            <p className="text-[10px] text-muted-foreground/70 mt-1.5">No spam. Unsubscribe anytime.</p>
          </div>
        </div>
      )}

      {/* Push notification prompt */}
      {!closedItems.has("notif") && (
        <div
          className="absolute top-4 left-4 w-80 bg-card border border-border rounded-xl shadow-xl overflow-hidden pointer-events-auto"
          style={{ animation: "fade-in 0.5s ease-out 1.1s both" }}
        >
          <div className="p-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[hsl(145_63%_42%)] to-[hsl(170_60%_35%)] flex items-center justify-center flex-shrink-0">
                <span className="text-white text-lg">📖</span>
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">
                  techcrunch.com wants to send notifications
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Get notified about breaking tech news
                </p>
              </div>
              <button
                onClick={() => close("notif")}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <div className="flex gap-2 mt-3">
              <button
                onClick={() => close("notif")}
                className="flex-1 text-xs border border-border rounded px-3 py-1.5 hover:bg-secondary transition-colors text-foreground"
              >
                Block
              </button>
              <button
                onClick={() => close("notif")}
                className="flex-1 text-xs bg-primary text-primary-foreground rounded px-3 py-1.5 hover:bg-primary/90 transition-colors"
              >
                Allow
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdsOverlay;
