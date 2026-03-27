"use client";

import { BOOKMARKS } from "@/types/browser";

interface BookmarksBarProps {
  visible?: boolean;
}

const BookmarksBar = ({ visible = true }: BookmarksBarProps) => {
  if (!visible) return null;

  return (
    <div className="flex items-center gap-1 px-3 py-1 bg-muted/30 border-b border-border overflow-x-auto">
      {BOOKMARKS.map((bm) => (
        <button
          key={bm.url}
          className="flex items-center gap-1.5 px-2 py-1 rounded text-xs text-muted-foreground hover:bg-muted transition-colors whitespace-nowrap"
        >
          <div className="w-3.5 h-3.5 rounded bg-primary/20 flex-shrink-0" />
          {bm.title}
        </button>
      ))}
    </div>
  );
};

export default BookmarksBar;
