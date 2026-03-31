"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, X, GripHorizontal } from "lucide-react";

export type GameType = "bubble-pop" | "dinosaur" | "color-sort";
export interface OnboardingActions {}

interface OnboardingFlowProps {
  isActive: boolean;
  currentStep: number;
  onStepChange: (step: number) => void;
  onComplete: (selectedGames: GameType[]) => void;
  onSkip: () => void;
  actions?: OnboardingActions;
}

const STEPS = [
  {
    id: 1,
    title: "Welcome to Access-Ease",
    description: "Calmer browsing for focused minds. Access-Ease reduces distractions, simplifies busy pages, and helps you stay on task. This tour takes about a minute.",
    spotlightSelector: null,
  },
  {
    id: 2,
    title: "Your control centre",
    description: "Click the puzzle icon in the toolbar to open the Access-Ease panel. From here you can turn the extension on/off, adjust max visible tabs, toggle social blocking, YouTube focus, and simplified view.",
    spotlightSelector: "[data-onboarding='extension-icon']",
  },
  {
    id: 3,
    title: "Reading tools",
    description: "On any article you get a reading toolbar. Bionic reading bolds the first letters of each word. The ruler adds a coloured highlight line that follows your mouse with dim overlays above and below. Highlighter lets you select and mark text yellow. Annotate lets you add notes to any selected passage.",
    spotlightSelector: "[data-onboarding='reading-toolbar']",
  },
  {
    id: 4,
    title: "Ads and clutter removed",
    description: "When Access-Ease is on, inline ads, sidebar ads, email subscribe popups, cookie banners, chat widgets, and push notification prompts are all removed automatically. A small badge shows what was blocked.",
    spotlightSelector: "[data-onboarding='extension-icon']",
  },
  {
    id: 5,
    title: "Calmer tab bar",
    description: "Only a set number of tabs stay visible at once — extras are hidden, never closed. Click the eye icon in the tab bar or open the panel to jump to any hidden tab. Adjust the limit from 1 to 8 in the panel.",
    spotlightSelector: "[data-onboarding='tab-bar']",
  },
  {
    id: 6,
    title: "Social media blocking",
    description: "Instagram, Facebook, X, TikTok, Reddit, Snapchat, Threads, Pinterest, and LinkedIn are blocked with a full-page overlay. You can snooze the block for 15 minutes or go back. Toggle this independently in the panel.",
    spotlightSelector: "[data-onboarding='extension-icon']",
  },
  {
    id: 7,
    title: "Simplified pages",
    description: "Busy animated sites like Apple.com are stripped of parallax, animations, and visual noise and converted to a clean readable layout. Toggle Simplified view in the panel when on any website or article.",
    spotlightSelector: "[data-onboarding='extension-icon']",
  },
  {
    id: 8,
    title: "YouTube focus tools",
    description: "Recommendations are blurred while you watch. A Where Am I? button gives you a recap of what was covered. A pop quiz fires at the 1-minute mark based on the actual transcript. If you rewind the same section 4 times, a frustration interceptor offers to slow the video or take a break.",
    spotlightSelector: "[data-onboarding='youtube-sidebar']",
  },
  {
    id: 9,
    title: "Break games",
    description: "Finish an article and Access-Ease suggests a 2-minute break game. Bubble Pop, Dinosaur Run, and Color Sort rotate automatically — no setup needed.",
    spotlightSelector: null,
  },
  {
    id: 10,
    title: "You're all set 🎉",
    description: "Access-Ease is ready. Toggle it any time from the extension icon. Everything adjusts to how you browse — turn individual features on or off from the panel whenever you need.",
    spotlightSelector: null,
  },
];

const SPOTLIGHT_PADDING = 10;

const OnboardingFlow = ({
  isActive,
  currentStep,
  onStepChange,
  onComplete,
  onSkip,
}: OnboardingFlowProps) => {
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const [spotlightRect, setSpotlightRect] = useState<DOMRect | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const step = STEPS[currentStep - 1];

  useEffect(() => {
    if (!isActive || !step?.spotlightSelector) {
      setSpotlightRect(null);
      return;
    }
    const update = () => {
      const el = document.querySelector(step.spotlightSelector!);
      setSpotlightRect(el ? el.getBoundingClientRect() : null);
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

  const handleNext = () => {
    if (currentStep === STEPS.length) {
      onComplete([]);
    } else {
      onStepChange(currentStep + 1);
    }
  };

  if (!isActive) return null;

  const renderSpotlight = () => {
    if (!spotlightRect) return null;
    const p = SPOTLIGHT_PADDING;
    const x = spotlightRect.left - p;
    const y = spotlightRect.top - p;
    const w = spotlightRect.width + p * 2;
    const h = spotlightRect.height + p * 2;
    const r = 12;

    return (
      <svg
        className="fixed inset-0 w-full h-full pointer-events-none"
        style={{ zIndex: 150 }}
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Blue glowing ring only — no dark overlay */}
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={r}
          ry={r}
          fill="none"
          stroke="#0747a1"
          strokeWidth="2.5"
          opacity="1"
          style={{
            filter:
              "drop-shadow(0 0 6px rgba(7,71,161,0.9)) drop-shadow(0 0 14px rgba(7,71,161,0.5))",
          }}
        />
      </svg>
    );
  };

  return (
    <div className="absolute inset-0 z-[300] pointer-events-none">
      {renderSpotlight()}

      {/* Floating card */}
      <div
        className="absolute pointer-events-auto"
        style={
          position
            ? { left: position.x, top: position.y, zIndex: 310 }
            : { top: 12, right: 12, zIndex: 310 }
        }
      >
        <div
          ref={cardRef}
          className="w-[280px] bg-card border border-border rounded-2xl shadow-2xl overflow-hidden"
        >
          {/* Drag handle header */}
          <div
            className="px-4 pt-3 pb-2 border-b border-border flex items-start gap-2.5 cursor-grab active:cursor-grabbing select-none relative"
            onMouseDown={handleDragStart}
          >
            <GripHorizontal className="w-3.5 h-3.5 text-muted-foreground/40 absolute top-2 left-1/2 -translate-x-1/2" />
            <div className="w-7 h-7 rounded-lg bg-[#0747a1] flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-white text-[9px] font-black">AE</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] text-muted-foreground">
                Step {currentStep} of {STEPS.length}
              </p>
              <h3 className="font-bold text-foreground text-sm leading-tight">
                {step.title}
              </h3>
            </div>
            <button
              onClick={onSkip}
              className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0 mt-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="px-4 py-3 space-y-3">
            <p className="text-xs text-muted-foreground leading-relaxed">
              {step.description}
            </p>

            {/* Progress dots */}
            <div className="flex items-center justify-center gap-1">
              {STEPS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => onStepChange(s.id)}
                  className={cn(
                    "rounded-full transition-all",
                    s.id === currentStep
                      ? "w-4 h-1.5 bg-[#0747a1]"
                      : s.id < currentStep
                      ? "w-1.5 h-1.5 bg-[#90cbf9]"
                      : "w-1.5 h-1.5 bg-muted"
                  )}
                />
              ))}
            </div>

            {/* Nav */}
            <div className="flex items-center justify-between">
              <button
                onClick={() => currentStep > 1 && onStepChange(currentStep - 1)}
                className={cn(
                  "flex items-center gap-0.5 text-xs font-medium transition-colors",
                  currentStep === 1
                    ? "text-muted-foreground/30 cursor-not-allowed"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Back
              </button>
              <div className="flex items-center gap-2">
                {currentStep < STEPS.length && (
                  <button
                    onClick={onSkip}
                    className="text-[11px] text-muted-foreground hover:text-foreground"
                  >
                    Skip tour
                  </button>
                )}
                <button
                  onClick={handleNext}
                  className="flex items-center gap-0.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#0747a1] text-white hover:bg-[#90cbf9] hover:text-[#0747a1] transition-colors"
                >
                  {currentStep === STEPS.length ? "Finish" : "Next"}
                  {currentStep < STEPS.length && <ChevronRight className="w-3.5 h-3.5" />}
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