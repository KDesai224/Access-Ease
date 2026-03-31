"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { AlertTriangle, ThumbsUp, ThumbsDown, Share2, MoreHorizontal, Bell, Play, X, Brain } from "lucide-react";
import { cn } from "@/lib/utils";

interface YouTubePageProps {
  accessEaseOn: boolean;
  ytFocusEnabled?: boolean;
  highlightStep?: number;
}

interface TranscriptChunk {
  text: string;
  start: number;
  duration: number;
}

const TRANSCRIPTS: Record<string, TranscriptChunk[]> = {
  aircAruvnKk: [
    { text: "But", start: 0.0, duration: 0.3 },
    { text: "what is", start: 0.3, duration: 0.5 },
    { text: "a neural network?", start: 0.8, duration: 1.0 },
    { text: "It's a piece of software", start: 2.5, duration: 1.2 },
    { text: "that is designed to learn.", start: 3.7, duration: 1.1 },
    { text: "Let me show you what I mean", start: 5.5, duration: 1.3 },
    { text: "by starting with a concrete example.", start: 6.8, duration: 1.5 },
    { text: "Take the number", start: 9.0, duration: 0.7 },
    { text: "three.", start: 9.7, duration: 0.8 },
    { text: "You can probably recognize it", start: 11.0, duration: 1.3 },
    { text: "without much effort.", start: 12.3, duration: 1.0 },
    { text: "But how would you", start: 14.0, duration: 0.8 },
    { text: "actually get a computer", start: 14.8, duration: 1.0 },
    { text: "to recognize this digit?", start: 15.8, duration: 1.2 },
    { text: "The challenge is", start: 17.5, duration: 0.8 },
    { text: "that every handwritten digit", start: 18.3, duration: 1.3 },
    { text: "looks a little different.", start: 19.6, duration: 1.1 },
    { text: "Each image", start: 21.5, duration: 0.6 },
    { text: "is a grid", start: 22.1, duration: 0.5 },
    { text: "of 28 by 28 pixels.", start: 22.6, duration: 1.2 },
    { text: "Each pixel has a value", start: 24.5, duration: 1.0 },
    { text: "between zero and one.", start: 25.5, duration: 1.0 },
    { text: "That is what", start: 27.0, duration: 0.6 },
    { text: "the neuron stores.", start: 27.6, duration: 0.9 },
    { text: "So the network starts", start: 29.0, duration: 1.0 },
    { text: "with 784 neurons.", start: 30.0, duration: 1.2 },
    { text: "Each one holds a number", start: 32.0, duration: 1.0 },
    { text: "that represents the grayscale value", start: 33.0, duration: 1.5 },
    { text: "of the corresponding pixel.", start: 34.5, duration: 1.2 },
    { text: "This number inside the neuron", start: 36.5, duration: 1.2 },
    { text: "is called its activation.", start: 37.7, duration: 1.1 },
    { text: "And the image you might have in mind", start: 39.5, duration: 1.4 },
    { text: "is that each neuron", start: 40.9, duration: 0.8 },
    { text: "is lit up", start: 41.7, duration: 0.5 },
    { text: "when its activation is high.", start: 42.2, duration: 1.2 },
  ],
  AbIxbDFBrAQ: [
    { text: "Here", start: 0.0, duration: 0.3 },
    { text: "I want to talk about", start: 0.3, duration: 0.8 },
    { text: "gradient descent,", start: 1.1, duration: 0.9 },
    { text: "which is the algorithm", start: 2.5, duration: 0.9 },
    { text: "underlying how", start: 3.4, duration: 0.6 },
    { text: "neural networks learn.", start: 4.0, duration: 1.0 },
    { text: "It requires some background", start: 5.5, duration: 1.0 },
    { text: "in what we mean by", start: 6.5, duration: 0.8 },
    { text: "a cost function.", start: 7.3, duration: 0.9 },
    { text: "So first let me remind you", start: 9.0, duration: 1.1 },
    { text: "of the network structure", start: 10.1, duration: 0.9 },
    { text: "from the last video.", start: 11.0, duration: 1.0 },
    { text: "The network has", start: 13.0, duration: 0.6 },
    { text: "784 input neurons,", start: 13.6, duration: 1.2 },
    { text: "two hidden layers", start: 15.5, duration: 0.9 },
    { text: "with 16 neurons each,", start: 16.4, duration: 1.0 },
    { text: "and 10 output neurons.", start: 18.0, duration: 1.2 },
    { text: "The idea is that", start: 20.0, duration: 0.7 },
    { text: "these weights and biases", start: 20.7, duration: 1.0 },
    { text: "are the knobs and dials", start: 21.7, duration: 1.0 },
    { text: "of this machine.", start: 22.7, duration: 0.9 },
    { text: "When I say the network learns,", start: 24.5, duration: 1.2 },
    { text: "I mean getting it", start: 25.7, duration: 0.8 },
    { text: "to find the right settings", start: 26.5, duration: 1.0 },
    { text: "for all of these weights.", start: 27.5, duration: 1.1 },
  ],
};

const VIDEOS = [
  { id: "aircAruvnKk", title: "But what is a neural network? | Deep learning, chapter 1", channel: "3Blue1Brown", views: "14M views", ago: "6 years ago" },
  { id: "AbIxbDFBrAQ", title: "Gradient descent, how neural networks learn", channel: "3Blue1Brown", views: "8.3M views", ago: "6 years ago" },
];

const RECOMMENDED = [
  { title: "But what is a neural network? | Deep learning chapter 1", channel: "3Blue1Brown", views: "14M views", ago: "6 years ago", thumb: "🧠", videoIdx: 0 },
  { title: "Gradient descent, how neural networks learn", channel: "3Blue1Brown", views: "8.3M views", ago: "6 years ago", thumb: "📉", videoIdx: 1 },
  { title: "What is backpropagation really doing?", channel: "3Blue1Brown", views: "6.1M views", ago: "6 years ago", thumb: "🔄", videoIdx: -1 },
  { title: "Backpropagation calculus | Deep learning", channel: "3Blue1Brown", views: "3.5M views", ago: "6 years ago", thumb: "∂", videoIdx: -1 },
  { title: "Attention in transformers, visually explained", channel: "3Blue1Brown", views: "4.2M views", ago: "1 year ago", thumb: "🤖", videoIdx: -1 },
  { title: "But what is GPT? Visual intro to transformers", channel: "3Blue1Brown", views: "9.8M views", ago: "1 year ago", thumb: "💡", videoIdx: -1 },
];

// Quiz questions tied to the 1-minute mark of each video.
// At ~60s of aircAruvnKk the video has covered: neural networks as software that learns,
// the digit recognition example, pixel grids, grayscale values, and neuron activations.
const QUIZ_BY_VIDEO: Record<string, {
  triggerTime: number; // seconds — when to fire the quiz
  question: string;
  options: string[];
  answerIndex: number;
  answerTimestamp: number;
  explanation: string;
}[]> = {
  aircAruvnKk: [
    {
      triggerTime: 60,
      question: "By the 1-minute mark, what problem is the video using to explain neural networks?",
      options: [
        "Recognising handwritten digits",
        "Translating between languages",
        "Playing chess",
        "Detecting faces in photos",
      ],
      answerIndex: 0,
      answerTimestamp: 9,
      explanation: "The video uses handwritten digit recognition — specifically identifying the number 3 from a 28×28 pixel image — as its concrete example for explaining how neural networks work.",
    },
    {
      triggerTime: 120,
      question: "What does the 'activation' of a neuron represent?",
      options: [
        "How many connections it has",
        "A number between 0 and 1 — like pixel brightness",
        "Whether the neuron fired or not",
        "The layer the neuron is in",
      ],
      answerIndex: 1,
      answerTimestamp: 37,
      explanation: "Activation is the number stored inside a neuron — for input neurons it represents the grayscale brightness of the corresponding pixel, ranging from 0 (black) to 1 (white).",
    },
  ],
  AbIxbDFBrAQ: [
    {
      triggerTime: 60,
      question: "What is gradient descent trying to find?",
      options: [
        "The fastest path through the network",
        "The right settings for all the weights and biases",
        "The number of layers needed",
        "The best learning rate",
      ],
      answerIndex: 1,
      answerTimestamp: 26,
      explanation: "Gradient descent is the algorithm that finds the right settings for all the weights and biases in the network — it's how the network 'learns' by minimising the cost function.",
    },
  ],
};

const IDLE_THRESHOLD = 15000; // 15 seconds — matches real extension
const REWIND_THRESHOLD = 4;   // 4 rewinds — matches real extension (FR_TRIGGER_REWINDS)
const LONG_PAUSE_MS = 12000;  // 12 seconds pause — matches real extension (FR_LONG_PAUSE_MS)

const YouTubePage = ({ accessEaseOn, ytFocusEnabled = true, highlightStep = 0 }: YouTubePageProps) => {
  const focusActive = accessEaseOn && ytFocusEnabled;

  const [currentVideoIdx, setCurrentVideoIdx] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoEnded, setVideoEnded] = useState(false);
  const [showIdleWarning, setShowIdleWarning] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [sidebarUnblurred, setSidebarUnblurred] = useState(false);
  const [switchPrompt, setSwitchPrompt] = useState<number | null>(null);
  const [playerReady, setPlayerReady] = useState(false);

  // Where Am I?
  const [showWhereAmI, setShowWhereAmI] = useState(false);

  // Pop Quiz
  const [showQuiz, setShowQuiz] = useState(false);
  const [activeQuiz, setActiveQuiz] = useState<typeof QUIZ_BY_VIDEO["aircAruvnKk"][0] | null>(null);
  const [quizAnswered, setQuizAnswered] = useState<number | null>(null);
  const [quizCorrect, setQuizCorrect] = useState(false);
  const firedQuizTimestamps = useRef<Set<number>>(new Set());

  // Frustration interceptor
  const [showFrustration, setShowFrustration] = useState(false);
  const [frustrationFired, setFrustrationFired] = useState(false);
  const [showBreak, setShowBreak] = useState(false);
  const rewindCountRef = useRef(0);
  const lastTimeRef = useRef(0);
  const pauseStartRef = useRef<number | null>(null);

  const playerRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastInteraction = useRef(Date.now());
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const currentVideo = VIDEOS[currentVideoIdx];
  const currentTranscript = TRANSCRIPTS[currentVideo.id] || [];

  // Load YouTube IFrame API & init player
  useEffect(() => {
    const tryInit = () => {
      if (playerRef.current?.loadVideoById) {
        playerRef.current.loadVideoById(currentVideo.id);
        return;
      }
      playerRef.current = new (window as any).YT.Player("yt-player", {
        videoId: currentVideo.id,
        playerVars: { rel: 0, modestbranding: 1, autoplay: 1 },
        events: {
          onReady: () => setPlayerReady(true),
          onStateChange: (e: any) => {
            if (e.data === 0) setVideoEnded(true);
          },
        },
      });
    };

    if ((window as any).YT && (window as any).YT.Player) {
      tryInit();
      return;
    }
    if (!document.getElementById("yt-iframe-api")) {
      const tag = document.createElement("script");
      tag.id = "yt-iframe-api";
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
    }
    (window as any).onYouTubeIframeAPIReady = tryInit;
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  // When video changes — reset everything
  useEffect(() => {
    if (playerReady && playerRef.current?.loadVideoById) {
      playerRef.current.loadVideoById(currentVideo.id);
      setCurrentTime(0);
      setVideoEnded(false);
      setSidebarUnblurred(false);
      setFrustrationFired(false);
      rewindCountRef.current = 0;
      lastTimeRef.current = 0;
      firedQuizTimestamps.current = new Set();
      setShowQuiz(false);
      setActiveQuiz(null);
    }
  }, [currentVideoIdx, playerReady]);

  // Auto-unblur sidebar when video ends
  useEffect(() => {
    if (videoEnded && focusActive) setSidebarUnblurred(true);
  }, [videoEnded, focusActive]);

  // Keep refs in sync with state so poll closure always has fresh values
  const frustrationFiredRef = useRef(false);
  const showQuizRef = useRef(false);

  useEffect(() => { frustrationFiredRef.current = frustrationFired; }, [frustrationFired]);
  useEffect(() => { showQuizRef.current = showQuiz; }, [showQuiz]);

  // Main poll — time tracking, rewind detection, long pause, quiz trigger
  useEffect(() => {
    if (!playerReady || !focusActive) {
      if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
      return;
    }
    pollRef.current = setInterval(() => {
      if (!playerRef.current) return;

      const t = playerRef.current.getCurrentTime?.() ?? 0;
      const d = playerRef.current.getDuration?.() ?? 0;
      const state = playerRef.current.getPlayerState?.() ?? -1;

      setCurrentTime(t);
      if (d > 0) setVideoDuration(d);

      // ── Rewind detection — 4 rewinds within same 20s segment ──
      if (state === 1 && lastTimeRef.current > 1 && t < lastTimeRef.current - 1 && !frustrationFiredRef.current) {
        const bucket = Math.floor(t / 20);
        const lastBucket = Math.floor(lastTimeRef.current / 20);
        if (bucket === lastBucket) {
          rewindCountRef.current += 1;
          if (rewindCountRef.current >= REWIND_THRESHOLD) {
            setShowFrustration(true);
            setFrustrationFired(true);
            frustrationFiredRef.current = true;
          }
        } else {
          rewindCountRef.current = 1;
        }
      }
      if (state === 1) lastTimeRef.current = t;

      // ── Long pause detection ──
      if (state === 2) {
        if (pauseStartRef.current === null) {
          pauseStartRef.current = Date.now();
        } else if (!frustrationFiredRef.current && Date.now() - pauseStartRef.current > LONG_PAUSE_MS) {
          setShowFrustration(true);
          setFrustrationFired(true);
          frustrationFiredRef.current = true;
          pauseStartRef.current = null;
        }
      } else {
        pauseStartRef.current = null;
      }

      // ── Quiz trigger at specific timestamps ──
      if (!showQuizRef.current && state === 1) {
        const videoQuizzes = QUIZ_BY_VIDEO[currentVideo.id] ?? [];
        for (const quiz of videoQuizzes) {
          if (t >= quiz.triggerTime && !firedQuizTimestamps.current.has(quiz.triggerTime)) {
            firedQuizTimestamps.current.add(quiz.triggerTime);
            playerRef.current?.pauseVideo?.();
            setActiveQuiz(quiz);
            setQuizAnswered(null);
            setQuizCorrect(false);
            setShowQuiz(true);
            showQuizRef.current = true;
            break;
          }
        }
      }
    }, 250);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [playerReady, focusActive, currentVideo.id]);
  // Idle detection — only fires after genuine inactivity
  useEffect(() => {
    if (!focusActive || !playerReady) return;

    const check = setInterval(() => {
      const state = playerRef.current?.getPlayerState?.() ?? -1;
      // Only fire idle warning if video is actually playing AND no interaction
      if (state === 1 && Date.now() - lastInteraction.current > IDLE_THRESHOLD) {
        playerRef.current?.pauseVideo?.();
        setShowIdleWarning(true);
        lastInteraction.current = Date.now(); // prevent repeated firing
      }
    }, 1000);

    const reset = () => { lastInteraction.current = Date.now(); };
    window.addEventListener("mousemove", reset);
    window.addEventListener("keydown", reset);
    window.addEventListener("click", reset);

    return () => {
      clearInterval(check);
      window.removeEventListener("mousemove", reset);
      window.removeEventListener("keydown", reset);
      window.removeEventListener("click", reset);
    };
  }, [focusActive, playerReady]);

  const handleInteraction = useCallback(() => {
    lastInteraction.current = Date.now();
    if (showIdleWarning) setShowIdleWarning(false);
  }, [showIdleWarning]);

  const activeChunkIdx = currentTranscript.findIndex(
    (c) => currentTime >= c.start && currentTime < c.start + c.duration
  );

  const renderCaptionChunks = () => {
    if (activeChunkIdx === -1) return null;
    const windowStart = Math.max(0, activeChunkIdx - 2);
    const windowEnd = Math.min(currentTranscript.length, activeChunkIdx + 4);
    const visibleChunks = currentTranscript.slice(windowStart, windowEnd);
    return visibleChunks.map((chunk, i) => {
      const realIdx = windowStart + i;
      const isActive = realIdx === activeChunkIdx;
      return (
        <span
          key={realIdx}
          className={cn(
            "transition-all duration-200 ease-out inline",
            isActive
              ? "text-white font-bold text-[15px] drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]"
              : realIdx < activeChunkIdx
              ? "text-white/30"
              : "text-white/50"
          )}
        >
          {chunk.text}{" "}
        </span>
      );
    });
  };

  const progressPercent = videoDuration > 0 ? Math.min(Math.round((currentTime / videoDuration) * 100), 100) : 0;

  const handleRecommendedClick = (vid: typeof RECOMMENDED[0]) => {
    if (focusActive && !videoEnded) {
      setSwitchPrompt(vid.videoIdx);
    } else {
      if (vid.videoIdx >= 0) setCurrentVideoIdx(vid.videoIdx);
    }
  };

  const confirmSwitch = () => {
    if (switchPrompt !== null && switchPrompt >= 0) setCurrentVideoIdx(switchPrompt);
    setSwitchPrompt(null);
  };

  const handleQuizAnswer = (idx: number) => {
    if (quizAnswered !== null || !activeQuiz) return;
    const correct = idx === activeQuiz.answerIndex;
    setQuizAnswered(idx);
    setQuizCorrect(correct);
  };

  const handleSeekToAnswer = () => {
    if (!activeQuiz) return;
    playerRef.current?.seekTo?.(activeQuiz.answerTimestamp, true);
    setShowQuiz(false);
    playerRef.current?.playVideo?.();
  };

  const closeQuiz = () => {
    setShowQuiz(false);
    playerRef.current?.playVideo?.();
  };

  const closeFrustration = () => {
    setShowFrustration(false);
    rewindCountRef.current = 0;
  };

  // ── Where Am I? modal ──────────────────────────────────────────
  const renderWhereAmI = () => {
    if (!showWhereAmI) return null;
    return (
      <div className="absolute inset-0 z-[10002] flex items-center justify-center bg-black/70">
        <div className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-border mx-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-full bg-[#0747a1] flex items-center justify-center flex-shrink-0">
              <span className="text-white text-xs font-bold">◇</span>
            </div>
            <h3 className="font-bold text-foreground text-sm">Where Am I? — Recap</h3>
            <button onClick={() => setShowWhereAmI(false)} className="ml-auto text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="mb-3">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
              <span>Progress</span>
              <span className="font-bold text-foreground">{progressPercent}%</span>
            </div>
            <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
              <div className="h-full bg-[#0747a1] rounded-full transition-all" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed mb-3">
            <strong className="text-foreground">So far:</strong> The video introduces neural networks — each neuron holds a number called its <em>activation</em>, representing pixel brightness. A 28×28 image feeds into 784 input neurons. The goal is to understand how layers of these neurons transform raw pixel values into recognised digits.
          </p>
          <p className="text-[11px] text-[#0747a1] font-medium mb-4">
            💡 Try rewinding 30s and watching at 0.75× speed if you feel lost.
          </p>
          <button
            onClick={() => setShowWhereAmI(false)}
            className="w-full py-2 rounded-xl bg-[#0747a1] text-white text-sm font-medium hover:bg-[#90cbf9] hover:text-[#0747a1] transition-colors"
          >
            Got it, keep watching
          </button>
        </div>
      </div>
    );
  };

  // ── Pop Quiz modal ─────────────────────────────────────────────
  const renderQuiz = () => {
    if (!showQuiz || !activeQuiz) return null;
    const q = activeQuiz;
    return (
      <div className="absolute inset-0 z-[10003] flex items-center justify-center bg-black/75">
        <div className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-border mx-4">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-full bg-[#0747a1] flex items-center justify-center flex-shrink-0">
              <Brain className="w-3.5 h-3.5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-foreground text-sm">Pop Quiz — 1 min check</h3>
              <p className="text-[10px] text-muted-foreground">Video paused — answer to continue</p>
            </div>
          </div>

          <p className="text-sm font-medium text-foreground mb-4 leading-snug">{q.question}</p>

          <div className="space-y-2 mb-4">
            {q.options.map((opt, i) => {
              let style = "border-border text-foreground hover:bg-muted";
              if (quizAnswered !== null) {
                if (i === q.answerIndex) style = "border-[#0747a1] bg-[#0747a1]/10 text-[#0747a1] font-semibold";
                else if (i === quizAnswered && !quizCorrect) style = "border-red-400 bg-red-50 text-red-600";
                else style = "border-border text-muted-foreground opacity-50";
              }
              return (
                <button
                  key={i}
                  onClick={() => handleQuizAnswer(i)}
                  disabled={quizAnswered !== null}
                  className={cn(
                    "w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-colors",
                    style
                  )}
                >
                  <span className="font-bold mr-2">{["A", "B", "C", "D"][i]}.</span>
                  {opt}
                </button>
              );
            })}
          </div>

          {quizAnswered !== null && (
            <div className={cn(
              "rounded-xl p-3 mb-4 text-xs",
              quizCorrect ? "bg-[#0747a1]/10 border border-[#0747a1]/30" : "bg-red-50 border border-red-200"
            )}>
              <p className={cn("font-semibold mb-1", quizCorrect ? "text-[#0747a1]" : "text-red-600")}>
                {quizCorrect ? "✅ Correct!" : "❌ Not quite"}
              </p>
              <p className="text-muted-foreground leading-relaxed">{q.explanation}</p>
            </div>
          )}

          <div className="flex gap-2">
            {quizAnswered !== null && !quizCorrect && (
              <button
                onClick={handleSeekToAnswer}
                className="flex-1 py-2 rounded-xl border border-[#0747a1] text-[#0747a1] text-xs font-medium hover:bg-[#0747a1]/10 transition-colors"
              >
                ⏪ Take me there ({q.answerTimestamp}s)
              </button>
            )}
            {quizAnswered !== null && (
              <button
                onClick={closeQuiz}
                className="flex-1 py-2 rounded-xl bg-[#0747a1] text-white text-xs font-medium hover:bg-[#90cbf9] hover:text-[#0747a1] transition-colors"
              >
                Continue watching
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  // ── Frustration interceptor modal ──────────────────────────────
  const renderFrustration = () => {
    if (!showFrustration) return null;
    return (
      <div className="absolute inset-0 z-[10004] flex items-center justify-center bg-black/75">
        <div className="bg-card rounded-2xl p-6 max-w-sm w-full shadow-2xl border border-border mx-4">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            </div>
            <div>
              <h3 className="font-bold text-foreground text-sm">Looks like you're stuck</h3>
              <p className="text-[10px] text-muted-foreground">Access-Ease noticed some rewinding</p>
            </div>
            <button onClick={closeFrustration} className="ml-auto text-muted-foreground hover:text-foreground">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4">
            <p className="text-xs text-amber-800 leading-relaxed">
              Getting stuck on a concept is completely normal — it doesn't mean you're not getting it. Dense ideas often need a few passes.
            </p>
          </div>

          <p className="text-xs text-muted-foreground leading-relaxed mb-4">
            <strong className="text-foreground">This part of the video</strong> is likely covering how pixel values map to neuron activations — one of the core ideas that everything else builds on. It's worth taking a moment here.
          </p>

          <div className="space-y-2">
            <button
              onClick={() => {
                playerRef.current?.pauseVideo?.();
                closeFrustration();
                setShowBreak(true);
              }}
              className="w-full py-2.5 rounded-xl bg-[#0747a1] text-white text-xs font-medium hover:bg-[#90cbf9] hover:text-[#0747a1] transition-colors"
            >
              ☕ Take a short break
            </button>
            <button
              onClick={() => { playerRef.current?.setPlaybackRate?.(0.75); closeFrustration(); playerRef.current?.playVideo?.(); }}
              className="w-full py-2.5 rounded-xl border border-[#0747a1] text-[#0747a1] text-xs font-medium hover:bg-[#0747a1]/10 transition-colors"
            >
              🐢 Switch to 0.75× speed
            </button>
            <button
              onClick={closeFrustration}
              className="w-full py-2.5 rounded-xl border border-border text-muted-foreground text-xs font-medium hover:bg-muted transition-colors"
            >
              I'm fine, keep going
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderBreak = () => {
    if (!showBreak) return null;
    return (
      <div className="absolute inset-0 z-[10005] flex items-center justify-center bg-background/95 backdrop-blur-sm">
        <div className="bg-card rounded-2xl p-8 max-w-sm w-full shadow-2xl border border-border mx-4 text-center">
          <div className="text-5xl mb-4">☕</div>
          <h3 className="font-bold text-foreground text-base mb-2">Take a moment</h3>
          <p className="text-sm text-muted-foreground leading-relaxed mb-6">
            Step away from the screen for a minute. Grab some water. Let the concept settle — your brain is still processing even when you're not watching.
          </p>
          <div className="bg-[#0747a1]/5 border border-[#0747a1]/20 rounded-xl p-4 mb-6 text-left">
            <p className="text-xs text-[#0747a1] font-semibold mb-1">💡 Try this</p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              In your own words, explain to yourself what the video has covered so far. If you can't, that's the exact spot to rewind to when you come back.
            </p>
          </div>
          <button
            onClick={() => {
              setShowBreak(false);
              playerRef.current?.playVideo?.();
            }}
            className="w-full py-2.5 rounded-xl bg-[#0747a1] text-white text-sm font-medium hover:bg-[#90cbf9] hover:text-[#0747a1] transition-colors"
          >
            I'm ready to continue
          </button>
        </div>
      </div>
    );
  };

  // ── Switch confirmation dialog ─────────────────────────────────
  const renderSwitchDialog = () => {
    if (switchPrompt === null) return null;
    return (
      <div className="absolute inset-0 z-[10001] flex items-center justify-center bg-black/60">
        <div className="bg-card rounded-2xl p-6 max-w-sm shadow-2xl border border-border mx-4 text-center">
          <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center mx-auto mb-3">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
          </div>
          <h3 className="font-bold text-foreground mb-1">Switch video?</h3>
          <p className="text-sm text-muted-foreground mb-2">
            You're <span className="font-bold text-foreground">{progressPercent}%</span> through the current video.
          </p>
          <p className="text-sm text-muted-foreground mb-5">Are you sure you want to switch?</p>
          <div className="w-full h-2 bg-muted rounded-full mb-5 overflow-hidden">
            <div className="h-full bg-[#0747a1] rounded-full transition-all" style={{ width: `${progressPercent}%` }} />
          </div>
          <div className="flex gap-3 justify-center">
            <button
              onClick={() => setSwitchPrompt(null)}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-border text-foreground hover:bg-muted transition-colors"
            >
              Stay
            </button>
            <button
              onClick={confirmSwitch}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-[#0747a1] text-white hover:bg-[#90cbf9] hover:text-[#0747a1] transition-colors"
            >
              Yes, switch
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ── Sidebar ────────────────────────────────────────────────────
  const renderSidePanel = (blurred: boolean) => (
    <div data-onboarding="youtube-sidebar" className={cn("w-64 flex-shrink-0 space-y-3 relative", highlightStep === 7 && "onboarding-highlight")}>
      {focusActive && (
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-sm font-bold text-foreground">Recommended</h3>
          <button
            onClick={() => setSidebarUnblurred(!sidebarUnblurred)}
            className={cn(
              "text-[10px] px-2 py-0.5 rounded-full border transition-colors",
              sidebarUnblurred
                ? "bg-muted text-muted-foreground border-border"
                : "bg-[#0747a1] text-white border-[#0747a1]"
            )}
          >
            {sidebarUnblurred ? "Re-blur" : "👁 Unblur"}
          </button>
        </div>
      )}
      <div className={cn(blurred && "blur-[4px] opacity-40 pointer-events-none", "transition-all space-y-3")}>
        {RECOMMENDED.filter((_, i) => i !== currentVideoIdx).map((vid, i) => (
          <div key={i} onClick={() => handleRecommendedClick(vid)} className="flex gap-2 cursor-pointer group">
            <div className="w-40 h-24 rounded-xl bg-gradient-to-br from-[hsl(217_89%_51%/0.15)] to-[hsl(250_80%_60%/0.1)] flex-shrink-0 flex items-center justify-center border border-[hsl(0,0%,88%)] overflow-hidden relative">
              <span className="text-2xl">{vid.thumb}</span>
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
                <Play className="w-6 h-6 text-white fill-white" />
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[hsl(0,0%,6%)] dark:text-foreground line-clamp-2 leading-snug">{vid.title}</p>
              <p className="text-[11px] text-[hsl(0,0%,46%)] dark:text-muted-foreground mt-1">{vid.channel}</p>
              <p className="text-[11px] text-[hsl(0,0%,46%)] dark:text-muted-foreground">{vid.views} · {vid.ago}</p>
            </div>
          </div>
        ))}
      </div>
      {blurred && (
        <div className="text-center py-2">
          <p className="text-xs text-[#0747a1] font-medium">🛡 Distracting content hidden</p>
          <p className="text-[10px] text-muted-foreground">Stay focused on your current video</p>
        </div>
      )}
    </div>
  );

  // ── Normal layout (focus OFF) ──────────────────────────────────
  if (!focusActive) {
    return (
      <div className="h-full overflow-y-auto bg-[hsl(0,0%,98%)] relative" onClick={handleInteraction}>
        <div className="flex gap-6 p-4 max-w-[1200px] mx-auto">
          <div className="flex-1 min-w-0">
            <div className="relative rounded-xl overflow-hidden bg-black aspect-video mb-4 shadow-sm">
              <div id="yt-player" className="absolute inset-0 w-full h-full" />
            </div>
            <h1 className="text-lg font-semibold text-[hsl(0,0%,6%)] mb-2 leading-snug">{currentVideo.title}</h1>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[hsl(217_89%_51%)] to-[hsl(250_80%_60%)] flex items-center justify-center">
                  <span className="text-white text-sm font-bold">3B</span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-[hsl(0,0%,6%)]">{currentVideo.channel}</p>
                  <p className="text-xs text-[hsl(0,0%,46%)]">5.8M subscribers</p>
                </div>
                <button className="ml-2 bg-[hsl(0,0%,6%)] text-white text-xs font-medium px-4 py-1.5 rounded-full flex items-center gap-1.5 hover:bg-[hsl(0,0%,20%)] transition-colors">
                  <Bell className="w-3.5 h-3.5" /> Subscribe
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center border border-[hsl(0,0%,88%)] rounded-full overflow-hidden">
                  <button className="flex items-center gap-1.5 px-3 py-1.5 hover:bg-[hsl(0,0%,94%)] text-xs font-medium text-[hsl(0,0%,6%)] border-r border-[hsl(0,0%,88%)] transition-colors">
                    <ThumbsUp className="w-3.5 h-3.5" /> 487K
                  </button>
                  <button className="flex items-center px-3 py-1.5 hover:bg-[hsl(0,0%,94%)] transition-colors">
                    <ThumbsDown className="w-3.5 h-3.5 text-[hsl(0,0%,46%)]" />
                  </button>
                </div>
                <button className="flex items-center gap-1.5 border border-[hsl(0,0%,88%)] rounded-full px-3 py-1.5 hover:bg-[hsl(0,0%,94%)] text-xs font-medium text-[hsl(0,0%,6%)] transition-colors">
                  <Share2 className="w-3.5 h-3.5" /> Share
                </button>
                <button className="p-1.5 rounded-full hover:bg-[hsl(0,0%,94%)] text-[hsl(0,0%,46%)] transition-colors">
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-[hsl(0,0%,94%)] rounded-xl p-3 text-xs text-[hsl(0,0%,6%)]">
              <p className="font-semibold mb-0.5">{currentVideo.views} &nbsp;•&nbsp; {currentVideo.ago}</p>
              <p className="text-[hsl(0,0%,30%)] leading-relaxed">
                An intuitive visual explanation covering the fundamentals of deep learning, neural networks, and how machines learn from data.
              </p>
            </div>
          </div>
          {renderSidePanel(false)}
        </div>
      </div>
    );
  }

  // ── Focus layout (focus ON) ────────────────────────────────────
  return (
    <div className="h-full overflow-y-auto relative" onClick={handleInteraction}>
      {renderSwitchDialog()}
      {renderWhereAmI()}
      {renderQuiz()}
      {renderFrustration()}

      <div className="flex gap-4 p-4">
        <div className="flex-1 min-w-0">
          <div ref={containerRef} className="relative bg-black rounded-xl overflow-hidden aspect-video mb-3 shadow-md">
            <div id="yt-player" className="absolute inset-0 w-full h-full" />

            {focusActive && playerReady && (
              <button
                onClick={() => setShowWhereAmI(true)}
                style={{ zIndex: 9998 }}
                className="absolute bottom-3 right-3 bg-[#0747a1] hover:bg-[#90cbf9] hover:text-[#0747a1] text-white text-[11px] font-bold px-3 py-1.5 rounded-full shadow-lg transition-colors flex items-center gap-1.5"
              >
                <span>◇</span> Where Am I?
              </button>
            )}

            {showCaptions && (
              <div className="absolute bottom-4 left-0 right-0 text-center pointer-events-none" style={{ zIndex: 9999 }}>
                <div className="inline-block bg-black/85 px-5 py-2.5 rounded-lg text-base max-w-[90%]">
                  {renderCaptionChunks() || (
                    <span className="text-white/40 text-sm">Captions syncing...</span>
                  )}
                </div>
              </div>
            )}

            {showIdleWarning && (
              <div className="absolute inset-0 bg-black/80 flex items-center justify-center" style={{ zIndex: 10000 }}>
                <div className="bg-card rounded-2xl p-6 max-w-sm text-center shadow-2xl border border-border mx-4">
                  <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
                  <h3 className="font-bold text-foreground mb-1">Still watching?</h3>
                  <p className="text-sm text-muted-foreground mb-4">Video paused due to inactivity.</p>
                  <button
                    onClick={() => { setShowIdleWarning(false); playerRef.current?.playVideo?.(); handleInteraction(); }}
                    className="bg-[#0747a1] text-white px-6 py-2 rounded-lg text-sm font-medium hover:bg-[#90cbf9] hover:text-[#0747a1] transition-colors"
                  >
                    Continue Watching
                  </button>
                </div>
              </div>
            )}
          </div>

          <h2 className="text-base font-bold text-foreground mb-1">{currentVideo.title}</h2>
          <p className="text-xs text-muted-foreground mb-4">{currentVideo.views} · {currentVideo.ago} · {currentVideo.channel}</p>

          {videoEnded && (
            <div className="bg-[#0747a1]/10 border border-[#0747a1]/30 rounded-xl p-3 mb-4 text-center">
              <p className="text-sm font-semibold text-[#0747a1]">✅ Video complete!</p>
              <p className="text-xs text-muted-foreground">Sidebar unblurred — explore recommended videos</p>
            </div>
          )}

          <div className="bg-secondary rounded-xl border border-border p-3 mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-md bg-[#0747a1] flex items-center justify-center">
                <span className="text-white text-[10px] font-black">AE</span>
              </div>
              <div>
                <span className="text-sm font-bold text-foreground">Synced Caption Highlights</span>
                <p className="text-[11px] text-muted-foreground">Word-by-word highlighting synced to video playback</p>
              </div>
            </div>
            <button
              onClick={() => setShowCaptions(!showCaptions)}
              className={cn("w-10 h-6 rounded-full transition-colors relative", showCaptions ? "bg-[#0747a1]" : "bg-muted")}
            >
              <div className={cn("absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform shadow-sm", showCaptions ? "left-[18px]" : "left-0.5")} />
            </button>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] text-muted-foreground">⏱ Idle pause after 15s of no interaction while playing</p>
            <p className="text-[11px] text-muted-foreground">🧠 Pop quiz fires at the 1 min mark based on what was covered</p>
            <p className="text-[11px] text-muted-foreground">😤 Rewind {REWIND_THRESHOLD}× triggers frustration support</p>
          </div>
        </div>

        {renderSidePanel(focusActive && !sidebarUnblurred)}
      </div>
    </div>
  );
};

export default YouTubePage;