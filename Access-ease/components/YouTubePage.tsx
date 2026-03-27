"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { AlertTriangle, ThumbsUp, ThumbsDown, Share2, MoreHorizontal, Bell, Play, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface YouTubePageProps {
  accessEaseOn: boolean;
  highlightStep?: number;
}

// Granular transcript chunks — each chunk is a short phrase with real start (seconds) + duration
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

const IDLE_THRESHOLD = 15000;

const YouTubePage = ({ accessEaseOn, highlightStep = 0 }: YouTubePageProps) => {
  const [currentVideoIdx, setCurrentVideoIdx] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoEnded, setVideoEnded] = useState(false);
  const [showIdleWarning, setShowIdleWarning] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [sidebarUnblurred, setSidebarUnblurred] = useState(false);
  const [switchPrompt, setSwitchPrompt] = useState<number | null>(null);
  const [playerReady, setPlayerReady] = useState(false);
  const playerRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastInteraction = useRef(Date.now());
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const currentVideo = VIDEOS[currentVideoIdx];
  const currentTranscript = TRANSCRIPTS[currentVideo.id] || [];

  // Load YouTube IFrame API & init player
  useEffect(() => {
    const tryInit = () => {
      if (playerRef.current) {
        playerRef.current.loadVideoById(currentVideo.id);
        return;
      }
      playerRef.current = new (window as any).YT.Player("yt-player", {
        videoId: currentVideo.id,
        playerVars: { rel: 0, modestbranding: 1, autoplay: 1 },
        events: {
          onReady: () => setPlayerReady(true),
          onStateChange: (e: any) => {
            // YT.PlayerState.ENDED === 0
            if (e.data === 0) {
              setVideoEnded(true);
            }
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

  // When video changes, load new video
  useEffect(() => {
    if (playerReady && playerRef.current?.loadVideoById) {
      playerRef.current.loadVideoById(currentVideo.id);
      setCurrentTime(0);
      setVideoEnded(false);
      setSidebarUnblurred(false);
    }
  }, [currentVideoIdx, playerReady]);

  // Auto-unblur sidebar when video ends
  useEffect(() => {
    if (videoEnded && accessEaseOn) {
      setSidebarUnblurred(true);
    }
  }, [videoEnded, accessEaseOn]);

  // Poll current time + duration
  useEffect(() => {
    if (!playerReady || !accessEaseOn) {
      if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
      return;
    }
    pollRef.current = setInterval(() => {
      if (playerRef.current?.getCurrentTime) {
        setCurrentTime(playerRef.current.getCurrentTime());
      }
      if (playerRef.current?.getDuration) {
        const d = playerRef.current.getDuration();
        if (d > 0) setVideoDuration(d);
      }
    }, 100);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [playerReady, accessEaseOn]);

  // Idle detection
  useEffect(() => {
    if (!accessEaseOn || !playerReady) return;
    const check = setInterval(() => {
      if (Date.now() - lastInteraction.current > IDLE_THRESHOLD) {
        playerRef.current?.pauseVideo?.();
        setShowIdleWarning(true);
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
  }, [accessEaseOn, playerReady]);

  const handleInteraction = useCallback(() => {
    lastInteraction.current = Date.now();
    if (showIdleWarning) setShowIdleWarning(false);
  }, [showIdleWarning]);

  // Find the active transcript chunk based on real getCurrentTime()
  const activeChunkIdx = currentTranscript.findIndex(
    (c) => currentTime >= c.start && currentTime < c.start + c.duration
  );

  const renderCaptionChunks = () => {
    if (activeChunkIdx === -1) return null;
    // Show a window of chunks around the active one for context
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
    if (accessEaseOn && !videoEnded) {
      setSwitchPrompt(vid.videoIdx);
    } else {
      if (vid.videoIdx >= 0) setCurrentVideoIdx(vid.videoIdx);
    }
  };

  const confirmSwitch = () => {
    if (switchPrompt !== null && switchPrompt >= 0) {
      setCurrentVideoIdx(switchPrompt);
    }
    setSwitchPrompt(null);
  };

  const renderSidePanel = (blurred: boolean) => (
    <div data-onboarding="youtube-sidebar" className={cn("w-64 flex-shrink-0 space-y-3 relative", highlightStep === 7 && "onboarding-highlight")}>
      {accessEaseOn && (
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-sm font-bold text-foreground">Recommended</h3>
          <button
            onClick={() => setSidebarUnblurred(!sidebarUnblurred)}
            className={cn(
              "text-[10px] px-2 py-0.5 rounded-full border transition-colors",
              sidebarUnblurred
                ? "bg-muted text-muted-foreground border-border"
                : "bg-teal-600 text-teal-600-foreground border-teal-600"
            )}
          >
            {sidebarUnblurred ? "Re-blur" : "👁 Unblur"}
          </button>
        </div>
      )}
      <div className={cn(blurred && "blur-[4px] opacity-40 pointer-events-none", "transition-all space-y-3")}>
        {RECOMMENDED.filter((_, i) => i !== currentVideoIdx).map((vid, i) => (
          <div
            key={i}
            onClick={() => handleRecommendedClick(vid)}
            className="flex gap-2 cursor-pointer group"
          >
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
          <p className="text-xs text-teal-600 font-medium">🛡 Distracting content hidden</p>
          <p className="text-[10px] text-muted-foreground">Stay focused on your current video</p>
        </div>
      )}
    </div>
  );

  // Switch confirmation dialog with progress %
  const renderSwitchDialog = () => {
    if (switchPrompt === null) return null;
    return (
      <div className="absolute inset-0 z-[10001] flex items-center justify-center bg-black/60">
        <div className="bg-card rounded-2xl p-6 max-w-sm shadow-2xl border border-border mx-4 text-center">
          <div className="w-10 h-10 rounded-full bg-[hsl(45_90%_50%)/0.15] flex items-center justify-center mx-auto mb-3">
            <AlertTriangle className="w-5 h-5 text-[hsl(45,90%,50%)]" />
          </div>
          <h3 className="font-bold text-foreground mb-1">Switch video?</h3>
          <p className="text-sm text-muted-foreground mb-2">
            You're <span className="font-bold text-foreground">{progressPercent}%</span> through the current video.
          </p>
          <p className="text-sm text-muted-foreground mb-5">Are you sure you want to switch?</p>
          {/* Progress bar */}
          <div className="w-full h-2 bg-muted rounded-full mb-5 overflow-hidden">
            <div className="h-full bg-teal-600 rounded-full transition-all" style={{ width: `${progressPercent}%` }} />
          </div>
          <div className="flex gap-3 justify-center">
            <button
              onClick={() => setSwitchPrompt(null)}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-border text-foreground hover:bg-accent transition-colors"
            >
              Stay
            </button>
            <button
              onClick={confirmSwitch}
              className="px-4 py-2 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Yes, switch
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Normal layout (extension OFF)
  if (!accessEaseOn) {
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

  // Extension ON layout
  return (
    <div className="h-full overflow-y-auto relative" onClick={handleInteraction}>
      {renderSwitchDialog()}
      <div className="flex gap-4 p-4">
        <div className="flex-1 min-w-0">
          <div ref={containerRef} className="relative bg-black rounded-xl overflow-hidden aspect-video mb-3 shadow-md">
            <div id="yt-player" className="absolute inset-0 w-full h-full" />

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
                  <AlertTriangle className="w-10 h-10 text-[hsl(45,90%,50%)] mx-auto mb-3" />
                  <h3 className="font-bold text-foreground mb-1">Still watching?</h3>
                  <p className="text-sm text-muted-foreground mb-4">Video paused due to inactivity.</p>
                  <button
                    onClick={() => { setShowIdleWarning(false); playerRef.current?.playVideo?.(); handleInteraction(); }}
                    className="bg-primary text-primary-foreground px-6 py-2 rounded-lg text-sm font-medium hover:bg-primary/90"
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
            <div className="bg-teal-600/10 border border-teal-600/30 rounded-xl p-3 mb-4 text-center">
              <p className="text-sm font-semibold text-teal-600">✅ Video complete!</p>
              <p className="text-xs text-muted-foreground">Sidebar unblurred — explore recommended videos</p>
            </div>
          )}

          <div className="bg-secondary rounded-xl border border-border p-3 mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-md bg-teal-600 flex items-center justify-center">
                <span className="text-teal-600-foreground text-[10px] font-black">AE</span>
              </div>
              <div>
                <span className="text-sm font-bold text-foreground">Synced Caption Highlights</span>
                <p className="text-[11px] text-muted-foreground">Word-by-word highlighting synced to video playback</p>
              </div>
            </div>
            <button
              onClick={() => setShowCaptions(!showCaptions)}
              className={cn("w-10 h-6 rounded-full transition-colors relative", showCaptions ? "bg-teal-600" : "bg-muted")}
            >
              <div className={cn("absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform shadow-sm", showCaptions ? "left-[18px]" : "left-0.5")} />
            </button>
          </div>

          <p className="text-[11px] text-muted-foreground italic">
            ⏱ Idle pause: Video pauses after 15s of no interaction
          </p>
        </div>

        {renderSidePanel(!sidebarUnblurred)}
      </div>
    </div>
  );
};

export default YouTubePage;
