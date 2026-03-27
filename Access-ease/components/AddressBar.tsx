"use client";

import { useState } from "react";
import { Search, Lock, ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

interface AddressBarProps {
  url: string;
  onUrlChange: (url: string) => void;
  onSearch: (query: string) => void;
  blockedMessage?: string | null;
}

const AddressBar = ({ url, onUrlChange, onSearch, blockedMessage }: AddressBarProps) => {
  const [inputValue, setInputValue] = useState(url);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch(inputValue);
  };

  return (
    <div className="flex items-center gap-2 px-3 py-2">
      <div className="flex items-center gap-1">
        <button className="p-1.5 rounded-full hover:bg-muted text-muted-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" />
        </button>
        <button className="p-1.5 rounded-full hover:bg-muted text-muted-foreground transition-colors">
          <ArrowRight className="w-4 h-4" />
        </button>
        <button className="p-1.5 rounded-full hover:bg-muted text-muted-foreground transition-colors">
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
      <form onSubmit={handleSubmit} className="flex-1">
        <div
          className={cn(
            "flex items-center gap-2 bg-muted/50 rounded-full px-4 py-1.5 border transition-colors",
            blockedMessage ? "border-destructive" : "border-transparent focus-within:border-primary"
          )}
        >
          {url ? (
            <Lock className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
          ) : (
            <Search className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
          )}
          <input
            type="text"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              onUrlChange(e.target.value);
            }}
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            placeholder="Search or enter URL"
          />
        </div>
      </form>
    </div>
  );
};

export default AddressBar;
