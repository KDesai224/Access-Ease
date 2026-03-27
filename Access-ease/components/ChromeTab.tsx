"use client";

import { X, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tab, getFavicon } from "@/types/browser";

interface ChromeTabProps {
  tab: Tab;
  onActivate: (id: string) => void;
  onClose: (id: string) => void;
  onHide: (id: string) => void;
  accessEaseOn: boolean;
}

const ChromeTab = ({ tab, onActivate, onClose, onHide, accessEaseOn }: ChromeTabProps) => {
  const favicon = getFavicon(tab.url, tab.contentType);

  return (
    <div
      onClick={() => onActivate(tab.id)}
      className={cn(
        "group relative flex items-center gap-2 px-3 py-2 rounded-t-lg cursor-pointer transition-colors min-w-[120px] max-w-[200px]",
        tab.isActive
          ? "bg-background border-t border-x border-border"
          : "bg-muted/50 hover:bg-muted"
      )}
    >
      <span className="text-sm flex-shrink-0">{favicon}</span>
      <span className="text-xs truncate flex-1 text-foreground">{tab.title || "New Tab"}</span>
      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        {accessEaseOn && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onHide(tab.id);
            }}
            className="p-0.5 rounded hover:bg-accent"
            title="Hide tab"
          >
            <EyeOff className="w-3 h-3 text-muted-foreground" />
          </button>
        )}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onClose(tab.id);
          }}
          className="p-0.5 rounded hover:bg-accent"
        >
          <X className="w-3 h-3 text-muted-foreground" />
        </button>
      </div>
    </div>
  );
};

export default ChromeTab;
