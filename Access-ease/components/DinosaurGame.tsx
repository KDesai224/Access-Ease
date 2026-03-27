"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { cn } from "@/lib/utils";

interface DinosaurGameProps {
  onComplete: () => void;
  duration?: number;
}

// ─── Game constants (all in px, bottom-origin coords) ───────────────────────
const GAME_W      = 500;
const GAME_H      = 200;
const GROUND      = 4;     // px from bottom of game area

// Dino — standing
const DINO_LEFT   = 48;
const DINO_W      = 36;
const DINO_H_STAND= 44;    // standing height
const DINO_H_DUCK = 26;    // ducking height (crouched)

// Cactus
const CACTUS_W    = 18;    // bounding box incl arms

// Bird — flies at mid height, player must duck under it
const BIRD_W      = 28;
const BIRD_H      = 18;
const BIRD_BOTTOM = 30;    // bottom edge: 30px above ground  →  top edge: 48px
// Standing dino top = GROUND + DINO_H_STAND = 4 + 44 = 48  → bird clips standing dino
// Ducking  dino top = GROUND + DINO_H_DUCK  = 4 + 26 = 30  → duck clears the bird

const INSET       = 4;     // hitbox forgiveness

// ─── All mutable state in one ref (never stale in RAF) ──────────────────────
interface GS {
  dinoY:        number;
  isDucking:    boolean;
  jumpVel:      number;
  isJumping:    boolean;
  obstacles:    { id:number; x:number; h:number; type:"cactus"|"bird" }[];
  speed:        number;
  dist:         number;
  lastSpawnAt:  number;
  nextId:       number;
  timeLeft:     number;
  dead:         boolean;
  finished:     boolean;
}

const makeInitialGS = (timeLeft: number): GS => ({
  dinoY: 0, isDucking: false, jumpVel: 0, isJumping: false,
  obstacles: [], speed: 3.5, dist: 0, lastSpawnAt: 0,
  nextId: 0, timeLeft, dead: false, finished: false,
});

const DinosaurGame = ({ onComplete, duration = 120 }: DinosaurGameProps) => {
  const [tick,    setTick]    = useState(0);
  const [screen,  setScreen]  = useState<"play"|"dead"|"done">("play");
  const gs        = useRef<GS>(makeInitialGS(duration));
  const raf       = useRef<number|null>(null);
  const timerRef  = useRef<ReturnType<typeof setInterval>|null>(null);

  // ── controls ──────────────────────────────────────────────────────────────
  const jump = useCallback(() => {
    const s = gs.current;
    if (s.dead || s.finished || s.isJumping) return;
    s.isJumping  = true;
    s.isDucking  = false;
    s.jumpVel    = 12;
  }, []);

  const duck = useCallback((on: boolean) => {
    const s = gs.current;
    if (s.dead || s.finished) return;
    if (on && !s.isJumping) s.isDucking = true;
    if (!on) s.isDucking = false;
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp")   { e.preventDefault(); jump(); }
      if (e.code === "ArrowDown")                        { e.preventDefault(); duck(true); }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "ArrowDown") duck(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup",   up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [jump, duck]);

  // ── timer ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    timerRef.current = setInterval(() => {
      const s = gs.current;
      if (s.dead || s.finished) return;
      s.timeLeft = Math.max(0, s.timeLeft - 1);
      if (s.timeLeft === 0) { s.finished = true; setScreen("done"); }
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, []);

  // ── main loop ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const loop = () => {
      const s = gs.current;
      if (s.dead || s.finished) return;

      // physics
      if (s.isJumping) {
        s.dinoY   += s.jumpVel;
        s.jumpVel -= 0.65;
        if (s.dinoY <= 0) { s.dinoY = 0; s.isJumping = false; s.jumpVel = 0; }
      }

      // move obstacles
      s.obstacles = s.obstacles
        .map(o => ({ ...o, x: o.x - s.speed }))
        .filter(o => o.x > -60);

      // spawn
      s.dist += s.speed;
      if (s.dist - s.lastSpawnAt > 270 + Math.random() * 230) {
        s.lastSpawnAt = s.dist;
        s.obstacles.push({
          id:   s.nextId++,
          x:    GAME_W + 10,
          h:    20 + Math.floor(Math.random() * 18),
          type: Math.random() > 0.7 ? "bird" : "cactus",
        });
      }

      // speed ramp
      s.speed = Math.min(s.speed + 0.001, 8);

      // ── collision ────────────────────────────────────────────────────────
      const dinoH = s.isDucking ? DINO_H_DUCK : DINO_H_STAND;
      const dL    = DINO_LEFT + INSET;
      const dR    = DINO_LEFT + DINO_W - INSET;
      const dBot  = GROUND + s.dinoY + INSET;
      const dTop  = GROUND + s.dinoY + dinoH - INSET;

      for (const obs of s.obstacles) {
        let oL: number, oR: number, oBtm: number, oTop: number;
        if (obs.type === "cactus") {
          oL   = obs.x + INSET;
          oR   = obs.x + CACTUS_W - INSET;
          oBtm = GROUND + INSET;
          oTop = GROUND + obs.h - INSET;
        } else {
          // bird — must duck under
          oL   = obs.x + INSET;
          oR   = obs.x + BIRD_W - INSET;
          oBtm = BIRD_BOTTOM + INSET;
          oTop = BIRD_BOTTOM + BIRD_H - INSET;
        }
        if (dR > oL && dL < oR && dTop > oBtm && dBot < oTop) {
          s.dead = true;
          setScreen("dead");
          return;
        }
      }

      setTick(t => t + 1);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, []); // runs once — all state in ref

  const restart = () => {
    if (raf.current) cancelAnimationFrame(raf.current);
    gs.current = makeInitialGS(gs.current.timeLeft);
    setScreen("play");
    // restart loop
    const loop = () => {
      const s = gs.current;
      if (s.dead || s.finished) return;
      if (s.isJumping) {
        s.dinoY += s.jumpVel; s.jumpVel -= 0.65;
        if (s.dinoY <= 0) { s.dinoY = 0; s.isJumping = false; s.jumpVel = 0; }
      }
      s.obstacles = s.obstacles.map(o => ({ ...o, x: o.x - s.speed })).filter(o => o.x > -60);
      s.dist += s.speed;
      if (s.dist - s.lastSpawnAt > 270 + Math.random() * 230) {
        s.lastSpawnAt = s.dist;
        s.obstacles.push({ id: s.nextId++, x: GAME_W + 10, h: 20 + Math.floor(Math.random() * 18), type: Math.random() > 0.7 ? "bird" : "cactus" });
      }
      s.speed = Math.min(s.speed + 0.001, 8);
      const dinoH = s.isDucking ? DINO_H_DUCK : DINO_H_STAND;
      const dL = DINO_LEFT+INSET, dR = DINO_LEFT+DINO_W-INSET;
      const dBot = GROUND+s.dinoY+INSET, dTop = GROUND+s.dinoY+dinoH-INSET;
      for (const obs of s.obstacles) {
        const oL = obs.x+INSET, oR = obs.x+(obs.type==="bird"?BIRD_W:CACTUS_W)-INSET;
        const oBtm = obs.type==="bird" ? BIRD_BOTTOM+INSET : GROUND+INSET;
        const oTop2 = obs.type==="bird" ? BIRD_BOTTOM+BIRD_H-INSET : GROUND+obs.h-INSET;
        if (dR>oL && dL<oR && dTop>oBtm && dBot<oTop2) { s.dead=true; setScreen("dead"); return; }
      }
      setTick(t => t+1);
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
  };

  const s = gs.current;
  const fmtTime = (sec: number) => `${Math.floor(sec/60)}:${(sec%60).toString().padStart(2,"0")}`;
  const dinoH = s.isDucking ? DINO_H_DUCK : DINO_H_STAND;

  // ── Dead screen ────────────────────────────────────────────────────────────
  if (screen === "dead") return (
    <div className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center">
      <div className="bg-card rounded-2xl p-8 max-w-sm text-center shadow-xl border border-border">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-amber-100 flex items-center justify-center">
          <span className="text-3xl">💥</span>
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">Oops!</h2>
        <p className="text-sm text-muted-foreground mb-4">
          You ran {Math.floor(s.dist / 10)}m before hitting an obstacle.
        </p>
        <div className="flex gap-3 justify-center">
          <button onClick={restart} className="px-5 py-2.5 rounded-full bg-teal-600 text-white font-medium hover:bg-teal-700 transition-colors">
            Try Again
          </button>
          <button onClick={onComplete} className="px-5 py-2.5 rounded-full border border-border text-foreground font-medium hover:bg-muted transition-colors">
            End Break
          </button>
        </div>
      </div>
    </div>
  );

  // ── Done screen ────────────────────────────────────────────────────────────
  if (screen === "done") return (
    <div className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center">
      <div className="bg-card rounded-2xl p-8 max-w-sm text-center shadow-xl border border-border">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-teal-600/20 flex items-center justify-center">
          <span className="text-3xl">🦖</span>
        </div>
        <h2 className="text-xl font-bold text-foreground mb-2">Break finished!</h2>
        <p className="text-sm text-muted-foreground mb-4">
          Nice run! You covered {Math.floor(s.dist / 10)}m
        </p>
        <button onClick={onComplete} className="px-6 py-2.5 rounded-full bg-teal-600 text-white font-medium hover:bg-teal-700 transition-colors">
          Continue
        </button>
      </div>
    </div>
  );

  // ── Game canvas ─────────────────────────────────────────────────────────────
  return (
    <div
      className="fixed inset-0 z-[200] bg-gradient-to-b from-sky-100 to-sky-50 flex flex-col items-center justify-center select-none"
      onClick={jump}
    >
      {/* Timer */}
      <div className="absolute top-8 left-1/2 -translate-x-1/2 pointer-events-none">
        <div className="bg-white/80 backdrop-blur-sm rounded-full px-6 py-2 shadow-sm">
          <span className="text-2xl font-mono font-bold text-slate-700">{fmtTime(s.timeLeft)}</span>
        </div>
      </div>

      {/* Score */}
      <div className="absolute top-8 left-8 pointer-events-none">
        <div className="bg-white/60 rounded-full px-4 py-2 shadow-sm">
          <span className="text-sm font-mono font-bold text-slate-600">{Math.floor(s.dist / 10)}m</span>
        </div>
      </div>

      {/* Game area */}
      <div
        className="relative bg-white/50 rounded-2xl border border-slate-200 overflow-hidden"
        style={{ width: GAME_W, height: GAME_H }}
      >
        {/* Ground */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-300" />

        {/* Dino */}
        <div
          className="absolute bg-slate-600 rounded-lg"
          style={{
            left:   DINO_LEFT,
            bottom: GROUND + s.dinoY,
            width:  DINO_W,
            height: dinoH,
          }}
        >
          {/* Head — only when standing */}
          {!s.isDucking && (
            <div className="absolute -top-2 right-0 w-4 h-4 bg-slate-600 rounded">
              <div className="absolute top-1 right-1 w-1.5 h-1.5 bg-white rounded-full" />
            </div>
          )}
          {/* Eye when ducking */}
          {s.isDucking && (
            <div className="absolute top-1 right-2 w-1.5 h-1.5 bg-white rounded-full" />
          )}
          {/* Legs */}
          <div className={cn("absolute bottom-0 left-1 w-2 h-3 bg-slate-700 rounded-b",
            !s.isJumping && !s.isDucking && "animate-[walk_0.2s_ease-in-out_infinite]")} />
          <div className={cn("absolute bottom-0 right-3 w-2 h-3 bg-slate-700 rounded-b",
            !s.isJumping && !s.isDucking && "animate-[walk_0.2s_ease-in-out_infinite_0.1s]")} />
        </div>

        {/* Obstacles */}
        {s.obstacles.map(obs =>
          obs.type === "cactus" ? (
            <div key={obs.id} className="absolute" style={{ left: obs.x, bottom: GROUND }}>
              <div className="bg-emerald-600 rounded-t relative" style={{ width: 12, height: obs.h }}>
                <div className="absolute -left-2 top-2 w-2 h-3 bg-emerald-600 rounded-l" />
                <div className="absolute -right-2 top-4 w-2 h-3 bg-emerald-600 rounded-r" />
              </div>
            </div>
          ) : (
            /* Bird — sits at BIRD_BOTTOM, player must duck */
            <div key={obs.id} className="absolute flex items-center gap-0.5"
                 style={{ left: obs.x, bottom: BIRD_BOTTOM, width: BIRD_W, height: BIRD_H }}>
              {/* Body */}
              <div className="w-5 h-3.5 bg-slate-500 rounded-full relative flex-shrink-0">
                <div className="absolute -left-1.5 top-1 w-2 h-1 bg-amber-400 rounded-sm" /> {/* beak */}
                <div className="absolute top-0.5 right-1 w-1 h-1 bg-white rounded-full" />    {/* eye */}
              </div>
              {/* Wing — animated flap */}
              <div className="w-3 h-2 bg-slate-400 rounded" style={{ animation: "wing-flap 0.3s ease-in-out infinite" }} />
            </div>
          )
        )}
      </div>

      {/* Controls hint */}
      <div className="mt-5 flex gap-6 text-xs text-slate-400 pointer-events-none">
        <span>⬆ Space — Jump</span>
        <span>⬇ Down — Duck (under birds!)</span>
      </div>

      {/* Skip */}
      <button
        onClick={(e) => { e.stopPropagation(); onComplete(); }}
        className="absolute top-8 right-8 text-slate-400 hover:text-slate-600 text-sm"
      >
        Skip break
      </button>

      <style>{`
        @keyframes walk {
          0%, 100% { height: 12px; }
          50%       { height: 8px; }
        }
        @keyframes wing-flap {
          0%, 100% { transform: translateY(0px) rotate(-10deg); }
          50%       { transform: translateY(-4px) rotate(10deg); }
        }
      `}</style>
    </div>
  );
};

export default DinosaurGame;
