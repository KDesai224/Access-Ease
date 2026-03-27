"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import BubblePopGame from "./BubblePopGame";
import DinosaurGame from "./DinosaurGame";
import ColorSortGame from "./ColorSortGame";

type GameType = "bubble-pop" | "dinosaur" | "color-sort" | null;

interface RewardPromptProps {
  show: boolean;
  onClose: () => void;
}

const GAMES = [
  {
    id: "bubble-pop" as const,
    name: "Bubble Pop",
    description: "Pop floating bubbles",
    icon: "🫧",
  },
  {
    id: "dinosaur" as const,
    name: "Dinosaur Run",
    description: "Jump over obstacles",
    icon: "🦖",
  },
  {
    id: "color-sort" as const,
    name: "Color Sort",
    description: "Sort colors into bins",
    icon: "🎨",
  },
];

export default function RewardPrompt({ show, onClose }: RewardPromptProps) {
  const [activeGame, setActiveGame] = useState<GameType>(null);
  const [gameCompleted, setGameCompleted] = useState(false);

  const handleGameComplete = () => {
    setGameCompleted(true);
    setActiveGame(null);
  };

  if (!show) return null;

  // Show the selected game
  if (activeGame === "bubble-pop") {
    return <BubblePopGame onComplete={handleGameComplete} durationSeconds={120} />;
  }

  if (activeGame === "dinosaur") {
    return <DinosaurGame onComplete={handleGameComplete} duration={120} />;
  }

  if (activeGame === "color-sort") {
    return <ColorSortGame onComplete={handleGameComplete} duration={120} />;
  }

  // Show completion state after game
  if (gameCompleted) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 backdrop-blur-sm">
        <div className="bg-card border border-border rounded-2xl p-8 max-w-sm mx-4 text-center shadow-lg">
          <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-teal-100 dark:bg-teal-900/30 flex items-center justify-center">
            <svg
              className="w-7 h-7 text-teal-600 dark:text-teal-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          </div>
          <h2 className="text-lg font-medium text-foreground mb-2">Article complete</h2>
          <p className="text-sm text-muted-foreground mb-6">Great job finishing this read.</p>
          <Button onClick={onClose} className="bg-teal-600 hover:bg-teal-700 text-white">
            Done
          </Button>
        </div>
      </div>
    );
  }

  // Show initial reward prompt with game selection
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 backdrop-blur-sm">
      <div
        className="bg-card border border-border rounded-2xl p-8 max-w-md mx-4 text-center shadow-lg"
        style={{ animation: "fade-in 0.3s ease-out" }}
      >
        {/* Calm icon */}
        <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-sky-100 dark:bg-sky-900/30 flex items-center justify-center">
          <svg
            className="w-7 h-7 text-sky-600 dark:text-sky-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"
            />
          </svg>
        </div>

        <h2 className="text-lg font-medium text-foreground mb-2">Nice work.</h2>
        <p className="text-sm text-muted-foreground mb-6">Want a 2-minute reset? Choose a game:</p>

        <div className="grid grid-cols-3 gap-3 mb-6">
          {GAMES.map((game) => (
            <button
              key={game.id}
              onClick={() => setActiveGame(game.id)}
              className="flex flex-col items-center gap-2 p-4 rounded-xl border border-border hover:border-teal-600 hover:bg-teal-600/5 transition-all"
            >
              <span className="text-3xl">{game.icon}</span>
              <span className="text-xs font-medium text-foreground">{game.name}</span>
            </button>
          ))}
        </div>

        <Button
          variant="ghost"
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground"
        >
          Skip break
        </Button>
      </div>
    </div>
  );
}
