"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Check, X, GripHorizontal } from "lucide-react";

export type GameType = "bubble-pop" | "dinosaur" | "color-sort";
export interface OnboardingActions {}

interface OnboardingStep {
  id: number;
  title: string;
  description: string;
  spotlightSelector?: string; // CSS selector of element to spotlight
}

interface OnboardingFlowProps {
  isActive: boolean;
  currentStep: number;
  onStepChange: (step: number) => void;
  onComplete: (selectedGames: GameType[]) => void;
  onSkip: () => void;
  actions?: OnboardingActions;
}

const STEPS: OnboardingStep[] = [
  {
    id: 1,
    title: "Welcome to Access-Ease",
    description: "Reduce distractions, simplify busy pages, and create a calmer browsing experience. Let's take a quick tour.",
  },
  {
    id: 2,
    title: "Your control center",
    description: "The extension popup lets you toggle Access-Ease on and manage all your focus tools.",
    spotlightSelector: "[data-onboarding='extension-icon']",
  },
  {
    id: 3,
    title: "Reading support",
    description: "Bionic reading bolds the first letters of each word to speed up reading. The ruler gives you a focus line that follows your mouse.",
    spotlightSelector: "[data-onboarding='reading-toolbar']",
  },
  {
    id: 4,
    title: "Less clutter, more focus",
    description: "Access-Ease removes ads, email popups, and other distractions from pages automatically.",
    spotlightSelector: "[data-onboarding='extension-icon']",
  },
  {
    id: 5,
    title: "A calmer tab bar",
    description: "With Access-Ease on, only 3 tabs stay visible at once. Hidden tabs are never lost.",
    spotlightSelector: "[data-onboarding='tab-bar']",
  },
  {
    id: 6,
    title: "Simplified pages",
    description: "Busy animated websites are converted to a clean, static layout — no parallax, no moving elements.",
    spotlightSelector: "[data-onboarding='extension-icon']",
  },
  {
    id: 7,
    title: "Stay with the video",
    description: "Recommendations are blurred so you stay focused on what you're watching.",
    spotlightSelector: "[data-onboarding='youtube-sidebar']",
  },
  {
    id: 8,
    title: "Choose 3 Break Games",
    description: "Pick 3 quick games for your focus breaks. They rotate automatically.",
  },
  {
    id: 9,
    title: "You're all set! 🎉",
    description: "Access-Ease is ready. Browse, focus, and take breaks your way. Toggle it any time from the extension icon.",
  },
];

const GAMES: { id: GameType; name: string; description: string; icon: string }[] = [
  { id: "bubble-pop",  name: "Bubble Pop",   description: "Click floating bubbles for a calming break", icon: "🫧" },
  { id: "dinosaur",   name: "Dinosaur Run", description: "Jump and duck over obstacles",                icon: "🦖" },
  { id: "color-sort", name: "Color Sort",   description: "Sort coloured items into matching bins",      icon: "🎨" },
];

// Padding around the spotlight cutout
const SPOTLIGHT_PADDING = 10;

const OnboardingFlow = ({
  isActive,
  currentStep,
  onStepChange,
  onComplete,
  onSkip,
}: OnboardingFlowProps) => {
  const [selectedGames, setSelectedGames] = useState<Set<GameType>>(new Set());
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [spotlightRect, setSpotlightRect] = useState<DOMRect | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const step = STEPS[currentStep - 1];

  // Find and track the spotlight target element
  useEffect(() => {
    if (!isActive || !step?.spotlightSelector) {
      setSpotlightRect(null);
      return;
    }

    const update = () => {
      const el = document.querySelector(step.spotlightSelector!);
      if (el) {
        setSpotlightRect(el.getBoundingClientRect());
      } else {
        setSpotlightRect(null);
      }
    };

    update();
    const interval = setInterval(update, 300);
    window.addEventListener("resize", update);
    return () => {
      clearInterval(interval);
      window.removeEventListener("resize", update);
    };
  }, [isActive, currentStep, step?.spotlightSelector]);

  const handleDragStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const rect = cardRef.current?.getBoundingClientRect();
    const parentRect = cardRef.current?.closest(".absolute.inset-0")?.getBoundingClientRect();
    if (!rect || !parentRect) return;

    const currentX = position ? position.x : parentRect.right - rect.width - parentRect.left - 12;
    const currentY = position ? position.y : 12;

    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: currentX,
      origY: currentY,
    };

    const onMouseMove = (ev: MouseEvent) => {
      if (!dragRef.current || !cardRef.current) return;
      const parent = cardRef.current.closest<HTMLElement>(".absolute.inset-0");
      if (!parent) return;
      const pRect = parent.getBoundingClientRect();
      const cRect = cardRef.current.getBoundingClientRect();
      const dx = ev.clientX - dragRef.current.startX;
      const dy = ev.clientY - dragRef.current.startY;
      const newX = Math.max(0, Math.min(pRect.width - cRect.width, dragRef.current.origX + dx));
      const newY = Math.max(0, Math.min(pRect.height - cRect.height, dragRef.current.origY + dy));
      setPosition({ x: newX, y: newY });
    };

    const onMouseUp = () => {
      dragRef.current = null;
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  }, [position]);

  const toggleGame = (id: GameType) =>
    setSelectedGames((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const canProceed = currentStep !== 8 || selectedGames.size === 3;

  const handleNext = () => {
    if (currentStep === 9) onComplete(Array.from(selectedGames));
    else if (canProceed) onStepChange(currentStep + 1);
  };

  if (!isActive) return null;

  // Build SVG spotlight overlay path (full rect minus cutout)
  const renderSpotlight = () => {
    if (!spotlightRect || currentStep === 8) return null;

    const p = SPOTLIGHT_PADDING;
    const x = spotlightRect.left - p;
    const y = spotlightRect.top - p;
    const w = spotlightRect.width + p * 2;
    const h = spotlightRect.height + p * 2;
    const r = 12; // corner radius of cutout

    // SVG path: full viewport rect with a rounded-rect hole cut out
    const path = `
      M 0 0 H 9999 V 9999 H 0 Z
      M ${x + r} ${y}
      h ${w - 2 * r}
      a ${r} ${r} 0 0 1 ${r} ${r}
      v ${h - 2 * r}
      a ${r} ${r} 0 0 1 ${-r} ${r}
      h ${-(w - 2 * r)}
      a ${r} ${r} 0 0 1 ${-r} ${-r}
      v ${-(h - 2 * r)}
      a ${r} ${r} 0 0 1 ${r} ${-r}
      Z
    `;

    return (
      <svg
        className="fixed inset-0 w-full h-full pointer-events-none"
        style={{ zIndex: 150 }}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter id="ae-spotlight-blur">
            <feGaussianBlur stdDeviation="0" />
          </filter>
        </defs>
        {/* Dark overlay with cutout */}
        <path d={path} fill="rgba(0,0,0,0.6)" fillRule="evenodd" />
        {/* Teal glowing ring around cutout */}
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={r}
          ry={r}
          fill="none"
          stroke="#2f6f5e"
          strokeWidth="2"
          opacity="0.9"
          style={{
            filter: "drop-shadow(0 0 6px rgba(47,111,94,0.8)) drop-shadow(0 0 14px rgba(47,111,94,0.5))",
          }}
        />
      </svg>
    );
  };

  return (
    <div className="absolute inset-0 z-[300] pointer-events-none">
      {/* Spotlight rendered at fixed position over the whole viewport */}
      {renderSpotlight()}

      {/* Card */}
      <div
        className={cn(
          "absolute pointer-events-auto",
          currentStep === 8
            ? "inset-0 flex items-center justify-center bg-black/60"
            : ""
        )}
        style={
          currentStep !== 8 && position
            ? { left: position.x, top: position.y, zIndex: 310 }
            : currentStep !== 8
            ? { top: 12, right: 12, zIndex: 310 }
            : undefined
        }
      >
        <div
          ref={cardRef}
          className={cn(
            "bg-card border border-border rounded-2xl shadow-2xl overflow-hidden",
            currentStep === 8 ? "w-full max-w-lg mx-4" : "w-[272px]"
          )}
        >
          {/* Header — drag handle */}
          <div
            className={cn(
              "px-4 py-3 border-b border-border flex items-start gap-3",
              currentStep !== 8 ? "cursor-grab active:cursor-grabbing select-none" : ""
            )}
            onMouseDown={currentStep !== 8 ? handleDragStart : undefined}
          >
            {currentStep !== 8 && (
              <GripHorizontal className="w-3.5 h-3.5 text-muted-foreground/50 absolute top-3 left-1/2 -translate-x-1/2 pointer-events-none" />
            )}
            <div className="w-7 h-7 rounded-lg bg-teal-600 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-white text-[9px] font-black">AE</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] text-muted-foreground">Step {currentStep} of {STEPS.length}</p>
              <h3 className="font-bold text-foreground text-sm leading-tight">{step.title}</h3>
            </div>
            <button onClick={onSkip} className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="px-4 py-3 space-y-3">
            <p className="text-xs text-muted-foreground leading-relaxed">{step.description}</p>

            {/* Game picker — step 8 only */}
            {currentStep === 8 && (
              <div className="space-y-2">
                <p className="text-[11px] text-muted-foreground">Select exactly 3 to continue</p>
                {GAMES.map((game) => {
                  const sel = selectedGames.has(game.id);
                  return (
                    <button key={game.id} onClick={() => toggleGame(game.id)}
                      className={cn(
                        "w-full flex items-center gap-3 p-3 rounded-xl border transition-all text-left",
                        sel ? "border-teal-600 bg-teal-600/10" : "border-border hover:border-muted-foreground"
                      )}>
                      <span className="text-xl">{game.icon}</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground text-sm">{game.name}</p>
                        <p className="text-[11px] text-muted-foreground">{game.description}</p>
                      </div>
                      <div className={cn("w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0",
                        sel ? "border-teal-600 bg-teal-600" : "border-muted-foreground")}>
                        {sel && <Check className="w-3 h-3 text-white" />}
                      </div>
                    </button>
                  );
                })}
                <p className={cn("text-[11px] text-center", selectedGames.size === 3 ? "text-teal-600 font-medium" : "text-muted-foreground")}>
                  {selectedGames.size}/3 selected
                </p>
              </div>
            )}

            {/* Progress bar */}
            <div className="w-full h-0.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-teal-600 transition-all duration-300"
                   style={{ width: `${(currentStep / STEPS.length) * 100}%` }} />
            </div>

            {/* Nav */}
            <div className="flex items-center justify-between">
              <button
                onClick={() => currentStep > 1 && onStepChange(currentStep - 1)}
                className={cn("flex items-center gap-0.5 text-xs font-medium transition-colors",
                  currentStep === 1 ? "text-muted-foreground/40 cursor-not-allowed" : "text-muted-foreground hover:text-foreground")}
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Back
              </button>
              <div className="flex items-center gap-2">
                {currentStep < 9 && (
                  <button onClick={onSkip} className="text-[11px] text-muted-foreground hover:text-foreground">
                    Skip tour
                  </button>
                )}
                <button
                  onClick={handleNext}
                  disabled={!canProceed}
                  className={cn(
                    "flex items-center gap-0.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                    canProceed ? "bg-teal-600 text-white hover:bg-teal-700" : "bg-muted text-muted-foreground cursor-not-allowed"
                  )}
                >
                  {currentStep === 9 ? "Finish" : "Next"}{currentStep < 9 && <ChevronRight className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnboardingFlow;