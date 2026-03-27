"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface Bubble {
  id: number;
  x: number;
  y: number;
  size: number;
  color: string;
  speed: number;
  popped: boolean;
}

// Soft, calming ADHD-friendly colors
const BUBBLE_COLORS = [
  "bg-sky-200",
  "bg-teal-200",
  "bg-rose-200",
  "bg-amber-200",
  "bg-emerald-200",
  "bg-indigo-200",
];

interface BubblePopGameProps {
  onComplete: () => void;
  durationSeconds?: number;
}

export default function BubblePopGame({
  onComplete,
  durationSeconds = 120,
}: BubblePopGameProps) {
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [timeLeft, setTimeLeft] = useState(durationSeconds);
  const [isFinished, setIsFinished] = useState(false);
  const [poppedCount, setPoppedCount] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const bubbleIdRef = useRef(0);
  const animationRef = useRef<number | null>(null);

  // Create a new bubble
  const createBubble = useCallback((): Bubble => {
    const size = 50 + Math.random() * 40; // 50-90px for easier clicking
    return {
      id: bubbleIdRef.current++,
      x: Math.random() * 70 + 15, // 15-85% from left (avoid edges)
      y: 105, // Start below screen
      size,
      color: BUBBLE_COLORS[Math.floor(Math.random() * BUBBLE_COLORS.length)],
      speed: 0.15 + Math.random() * 0.2, // Slower for easier clicking
      popped: false,
    };
  }, []);

  // Pop a bubble
  const popBubble = useCallback((id: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    setBubbles((prev) => {
      const bubble = prev.find((b) => b.id === id);
      if (!bubble || bubble.popped) return prev;
      return prev.map((b) => (b.id === id ? { ...b, popped: true } : b));
    });
    setPoppedCount((prev) => prev + 1);
    
    // Remove after pop animation
    setTimeout(() => {
      setBubbles((prev) => prev.filter((b) => b.id !== id));
    }, 350);
  }, []);

  // Animation loop for moving bubbles
  useEffect(() => {
    if (isFinished) return;

    let lastTime = performance.now();

    const animate = (currentTime: number) => {
      const delta = (currentTime - lastTime) / 16;
      lastTime = currentTime;

      setBubbles((prev) => {
        return prev
          .map((b) => ({
            ...b,
            y: b.y - b.speed * delta,
          }))
          .filter((b) => b.y > -15); // Remove bubbles off screen
      });

      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isFinished]);

  // Spawn bubbles periodically
  useEffect(() => {
    if (isFinished) return;

    const spawnInterval = setInterval(() => {
      setBubbles((prev) => {
        if (prev.filter((b) => !b.popped).length < 10) {
          return [...prev, createBubble()];
        }
        return prev;
      });
    }, 1000);

    // Initial bubbles
    const initial = [createBubble(), createBubble(), createBubble()];
    // Stagger their starting positions
    initial[0].y = 90;
    initial[1].y = 70;
    initial[2].y = 50;
    setBubbles(initial);

    return () => clearInterval(spawnInterval);
  }, [createBubble, isFinished]);

  // Timer countdown
  useEffect(() => {
    if (isFinished) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setIsFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isFinished]);

  // Format time as M:SS
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  if (isFinished) {
    return (
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-background/95 backdrop-blur-sm">
        <div className="text-center p-8 max-w-sm">
          <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-teal-100 flex items-center justify-center">
            <svg
              className="w-8 h-8 text-teal-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h2 className="text-xl font-medium text-foreground mb-2">
            Break finished
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            You popped {poppedCount} bubbles. Ready to continue?
          </p>
          <Button
            onClick={onComplete}
            className="bg-teal-600 hover:bg-teal-700 text-white px-6"
          >
            Continue
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-[200] bg-gradient-to-b from-sky-50 to-teal-50 dark:from-slate-900 dark:to-slate-800 overflow-hidden select-none"
    >
      {/* Timer */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 z-10">
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-full px-5 py-2 shadow-sm border border-border">
          <span className="text-lg font-medium text-foreground tabular-nums">
            {formatTime(timeLeft)}
          </span>
        </div>
      </div>

      {/* Gentle instruction */}
      <div className="absolute top-20 left-1/2 -translate-x-1/2 z-10">
        <p className="text-sm text-muted-foreground">
          Click or tap the bubbles to pop them
        </p>
      </div>

      {/* Pop counter */}
      <div className="absolute top-6 right-6 z-10">
        <div className="bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-full px-4 py-2 shadow-sm border border-border">
          <span className="text-sm text-muted-foreground">
            Popped: <span className="font-medium text-foreground">{poppedCount}</span>
          </span>
        </div>
      </div>

      {/* Bubbles container - use absolute positioning with pixels */}
      <div className="absolute inset-0">
        {bubbles.map((bubble) => (
          <div
            key={bubble.id}
            onMouseDown={(e) => { if (!bubble.popped) popBubble(bubble.id, e); }}
            className={cn(
              "absolute rounded-full cursor-pointer select-none shadow-lg",
              bubble.color,
              bubble.popped ? "pointer-events-none" : "hover:shadow-xl active:scale-90"
            )}
            style={{
              left: `${bubble.x}%`,
              top: `${bubble.y}%`,
              width: bubble.size,
              height: bubble.size,
              transform: `translate(-50%, -50%) scale(${bubble.popped ? 1.6 : 1})`,
              opacity: bubble.popped ? 0 : 1,
              transition: bubble.popped
                ? "transform 350ms ease-out, opacity 350ms ease-out"
                : "box-shadow 200ms ease",
            }}
          >
            {/* Inner shine effect */}
            <div className="absolute top-2 left-2 w-1/3 h-1/3 rounded-full bg-white/60" />
            <div className="absolute top-1/4 left-1/4 w-1/4 h-1/4 rounded-full bg-white/40" />
          </div>
        ))}
      </div>

      {/* Skip button */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10">
        <Button
          variant="ghost"
          onClick={() => setIsFinished(true)}
          className="text-muted-foreground hover:text-foreground"
        >
          End break early
        </Button>
      </div>
    </div>
  );
}
