"use client";

import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";

interface ColorSortGameProps {
  onComplete: () => void;
  duration?: number; // in seconds
}

interface ColorItem {
  id: number;
  color: string;
  colorName: string;
}

const COLORS = [
  { name: "sky", value: "bg-sky-300", border: "border-sky-400" },
  { name: "rose", value: "bg-rose-300", border: "border-rose-400" },
  { name: "amber", value: "bg-amber-300", border: "border-amber-400" },
  { name: "emerald", value: "bg-emerald-300", border: "border-emerald-400" },
];

const ColorSortGame = ({ onComplete, duration = 120 }: ColorSortGameProps) => {
  const [items, setItems] = useState<ColorItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<ColorItem | null>(null);
  const [sorted, setSorted] = useState<Record<string, ColorItem[]>>({});
  const [timeRemaining, setTimeRemaining] = useState(duration);
  const [isFinished, setIsFinished] = useState(false);
  const [correctSorts, setCorrectSorts] = useState(0);

  // Initialize items
  useEffect(() => {
    const newItems: ColorItem[] = [];
    let id = 0;
    // Create 3 items of each color
    COLORS.forEach((color) => {
      for (let i = 0; i < 3; i++) {
        newItems.push({
          id: id++,
          color: color.value,
          colorName: color.name,
        });
      }
    });
    // Shuffle
    for (let i = newItems.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [newItems[i], newItems[j]] = [newItems[j], newItems[i]];
    }
    setItems(newItems);

    // Initialize sorted bins
    const bins: Record<string, ColorItem[]> = {};
    COLORS.forEach((c) => {
      bins[c.name] = [];
    });
    setSorted(bins);
  }, []);

  // Timer
  useEffect(() => {
    if (isFinished) return;
    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          setIsFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isFinished]);

  // Check if all items are sorted
  useEffect(() => {
    if (items.length === 0 && Object.values(sorted).some((arr) => arr.length > 0)) {
      setIsFinished(true);
    }
  }, [items, sorted]);

  const handleItemClick = (item: ColorItem) => {
    if (isFinished) return;
    setSelectedItem(item);
  };

  const handleBinClick = (colorName: string) => {
    if (!selectedItem || isFinished) return;

    // Check if correct bin
    if (selectedItem.colorName === colorName) {
      // Correct sort
      setSorted((prev) => ({
        ...prev,
        [colorName]: [...prev[colorName], selectedItem],
      }));
      setItems((prev) => prev.filter((i) => i.id !== selectedItem.id));
      setCorrectSorts((prev) => prev + 1);
    }
    setSelectedItem(null);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  if (isFinished) {
    return (
      <div className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center">
        <div className="bg-card rounded-2xl p-8 max-w-sm text-center shadow-xl border border-border">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-teal-600/20 flex items-center justify-center">
            <span className="text-3xl">🎨</span>
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">Break finished</h2>
          <p className="text-sm text-muted-foreground mb-4">
            {items.length === 0
              ? "Great job! You sorted all the colors!"
              : `Nice work! You sorted ${correctSorts} items.`}
          </p>
          <button
            onClick={onComplete}
            className="px-6 py-2.5 rounded-full bg-teal-600 text-white font-medium hover:bg-teal-700 transition-colors"
          >
            Continue
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[200] bg-gradient-to-b from-slate-50 to-slate-100 flex flex-col items-center justify-center">
      {/* Timer */}
      <div className="absolute top-8 left-1/2 -translate-x-1/2">
        <div className="bg-white/80 backdrop-blur-sm rounded-full px-6 py-2 shadow-sm">
          <span className="text-2xl font-mono font-bold text-slate-700">
            {formatTime(timeRemaining)}
          </span>
        </div>
      </div>

      {/* Game area */}
      <div className="w-full max-w-md px-4">
        {/* Unsorted items */}
        <div className="bg-white/60 rounded-2xl p-4 mb-6 min-h-[100px] border border-slate-200">
          <p className="text-xs text-slate-400 mb-3 text-center">
            Click an item, then click its matching bin
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {items.map((item) => (
              <button
                key={item.id}
                onClick={() => handleItemClick(item)}
                className={cn(
                  "w-10 h-10 rounded-full transition-all duration-200",
                  item.color,
                  selectedItem?.id === item.id
                    ? "ring-4 ring-slate-400 scale-110"
                    : "hover:scale-105"
                )}
              />
            ))}
          </div>
        </div>

        {/* Sorting bins */}
        <div className="grid grid-cols-4 gap-3">
          {COLORS.map((color) => (
            <button
              key={color.name}
              onClick={() => handleBinClick(color.name)}
              className={cn(
                "aspect-square rounded-2xl border-2 border-dashed transition-all duration-200 flex flex-col items-center justify-center gap-1",
                color.border,
                selectedItem?.colorName === color.name
                  ? "scale-105 border-solid bg-white/80"
                  : "bg-white/40 hover:bg-white/60"
              )}
            >
              {/* Show sorted items count */}
              <div className="flex flex-wrap justify-center gap-1 max-w-[80%]">
                {sorted[color.name]?.map((item) => (
                  <div
                    key={item.id}
                    className={cn("w-4 h-4 rounded-full", item.color)}
                  />
                ))}
              </div>
              {sorted[color.name]?.length === 0 && (
                <div className={cn("w-8 h-8 rounded-full opacity-30", color.value)} />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Progress */}
      <p className="mt-6 text-sm text-slate-500">
        Sorted: {correctSorts} / 12
      </p>

      {/* Close button */}
      <button
        onClick={onComplete}
        className="absolute top-8 right-8 text-slate-400 hover:text-slate-600 text-sm"
      >
        Skip break
      </button>
    </div>
  );
};

export default ColorSortGame;
