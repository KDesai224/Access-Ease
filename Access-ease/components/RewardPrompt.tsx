"use client";

import { useRef } from "react";
import { Button } from "@/components/ui/button";
import BubblePopGame from "./BubblePopGame";
import DinosaurGame from "./DinosaurGame";
import ColorSortGame from "./ColorSortGame";
import { useState } from "react";

type GameType = "bubble-pop" | "dinosaur" | "color-sort";

const GAME_ROTATION: GameType[] = ["bubble-pop", "dinosaur", "color-sort"];

// Tracks which game to show next across renders
let rotationIndex = 0;

interface RewardPromptProps {
  show: boolean;
  onClose: () => void;
}

export default function RewardPrompt({ show, onClose }: RewardPromptProps) {
  const [phase, setPhase] = useState<"prompt" | "playing" | "done">("prompt");
  const gameRef = useRef<GameType>(GAME_ROTATION[rotationIndex % GAME_ROTATION.length]);

  const handleStartGame = () => {
    setPhase("playing");
  };

  const handleGameComplete = () => {
    rotationIndex++;
    setPhase("done");
  };

  if (!show) return null;

  if (phase === "playing") {
    const game = gameRef.current;
    if (game === "bubble-pop") return <BubblePopGame onComplete={handleGameComplete} durationSeconds={120} />;
    if (game === "dinosaur") return <DinosaurGame onComplete={handleGameComplete} duration={120} />;
    if (game === "color-sort") return <ColorSortGame onComplete={handleGameComplete} duration={120} />;
  }

  if (phase === "done") {
    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/90 backdrop-blur-sm">
        <div className="bg-card border border-border rounded-2xl p-8 max-w-sm mx-4 text-center shadow-lg">
          <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-[#0747a1]/10 flex items-center justify-center">
            <svg className="w-7 h-7 text-[#0747a1]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-lg font-medium text-foreground mb-2">Break complete</h2>
          <p className="text-sm text-muted-foreground mb-6">Ready to keep going?</p>
          <Button onClick={onClose} className="bg-[#0747a1] hover:bg-[#90cbf9] text-white hover:text-[#0747a1]">
            Back to reading
          </Button>
        </div>
      </div>
    );
  }

  // Prompt phase — show which game is up next, no choice needed
  const upNext = gameRef.current;
  const gameInfo = {
    "bubble-pop": { name: "Bubble Pop", icon: "🫧", desc: "Pop floating bubbles" },
    "dinosaur": { name: "Dinosaur Run", icon: "🦖", desc: "Jump over obstacles" },
    "color-sort": { name: "Color Sort", icon: "🎨", desc: "Sort colours into bins" },
  }[upNext];

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/90 backdrop-blur-sm">
      <div
        className="bg-card border border-border rounded-2xl p-8 max-w-sm mx-4 text-center shadow-lg"
        style={{ animation: "fade-in 0.3s ease-out" }}
      >
        <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-[#0747a1]/10 flex items-center justify-center">
          <svg className="w-7 h-7 text-[#0747a1]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
          </svg>
        </div>

        <h2 className="text-lg font-medium text-foreground mb-1">Nice work finishing that.</h2>
        <p className="text-sm text-muted-foreground mb-6">Time for a 2-minute break:</p>

        <div className="flex flex-col items-center gap-2 p-5 rounded-xl border border-[#0747a1]/20 bg-[#0747a1]/5 mb-6">
          <span className="text-4xl">{gameInfo.icon}</span>
          <span className="text-base font-semibold text-foreground">{gameInfo.name}</span>
          <span className="text-xs text-muted-foreground">{gameInfo.desc}</span>
        </div>

        <div className="flex flex-col gap-2">
          <Button
            onClick={handleStartGame}
            className="bg-[#0747a1] hover:bg-[#90cbf9] text-white hover:text-[#0747a1] w-full"
          >
            Start break
          </Button>
          <Button
            variant="ghost"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground w-full"
          >
            Skip break
          </Button>
        </div>
      </div>
    </div>
  );
}