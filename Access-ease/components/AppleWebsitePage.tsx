"use client";

import { useState, useEffect, useRef, useCallback } from "react";

interface AppleWebsitePageProps {
  accessEaseOn: boolean;
  highlightStep?: number;
}

// Placeholder images for demo
const appleHero = "https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=800&q=80";
const appleChip = "https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&q=80";
const appleCamera = "https://images.unsplash.com/photo-1606983340126-99ab4feaa64a?w=800&q=80";
const appleDisplay = "https://images.unsplash.com/photo-1512054502232-10a0a035d672?w=800&q=80";

const AppleWebsitePage = ({ accessEaseOn, highlightStep = 0 }: AppleWebsitePageProps) => {
  const [scrollY, setScrollY] = useState(0);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [phase, setPhase] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (accessEaseOn) return;
    const interval = setInterval(() => setPhase((p) => (p + 1) % 3600), 30);
    return () => clearInterval(interval);
  }, [accessEaseOn]);

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollY(e.currentTarget.scrollTop);
  }, []);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (accessEaseOn) return;
      const rect = e.currentTarget.getBoundingClientRect();
      setMousePos({
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
      });
    },
    [accessEaseOn]
  );

  const scrollProgress = Math.min(scrollY / 600, 1);
  const shapeScale = accessEaseOn ? 1 : 0.3 + scrollProgress * 0.7;
  const shapeRotation = accessEaseOn ? 0 : scrollProgress * 180;
  const shapeOpacity = accessEaseOn ? 1 : 0.2 + scrollProgress * 0.8;
  const glowX = accessEaseOn ? 50 : mousePos.x * 100;
  const glowY = accessEaseOn ? 50 : mousePos.y * 100;
  const wave = accessEaseOn ? 0 : Math.sin(phase * 0.02) * 20;

  const FEATURES = [
    {
      img: appleChip,
      icon: "lightning",
      title: "A18 Pro Chip",
      desc: "The fastest chip ever. A 6-core GPU with hardware-accelerated ray tracing.",
    },
    {
      img: appleCamera,
      icon: "camera",
      title: "48MP Camera",
      desc: "Pro-level photography with 5x Telephoto and Photonic Engine.",
    },
    {
      img: appleDisplay,
      icon: "display",
      title: '6.9" Display',
      desc: "Super Retina XDR with ProMotion. The largest iPhone display ever.",
    },
  ];

  // STATIC VERSION
  if (accessEaseOn) {
    return (
      <div className="h-full overflow-y-auto bg-black text-white" onScroll={handleScroll}>
        <div className="max-w-2xl mx-auto px-6 py-8 space-y-10">
          <header className="text-center py-8">
            <img
              src={appleHero}
              alt="iPhone 16 Pro"
              className="w-full h-48 object-cover rounded-2xl mb-6"
            />
            <h1 className="text-2xl font-bold text-white">iPhone 16 Pro</h1>
            <p className="text-sm text-white/50 mt-2">The ultimate iPhone.</p>
          </header>

          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-white text-center">Key Features</h2>
            <ul className="space-y-3 text-sm text-white/60">
              {FEATURES.map((f, i) => (
                <li
                  key={i}
                  className="rounded-lg bg-white/5 border border-white/10 overflow-hidden"
                >
                  <img src={f.img} alt={f.title} className="w-full h-32 object-cover" />
                  <div className="flex items-start gap-3 p-3">
                    <span className="text-lg">
                      {f.icon === "lightning" && "⚡"}
                      {f.icon === "camera" && "📸"}
                      {f.icon === "display" && "🖥️"}
                    </span>
                    <div>
                      <p className="font-medium text-white">{f.title}</p>
                      <p>{f.desc}</p>
                    </div>
                  </div>
                </li>
              ))}
              <li className="flex items-start gap-3 p-3 rounded-lg bg-white/5 border border-white/10">
                <span className="text-lg">🤖</span>
                <div>
                  <p className="font-medium text-white">Apple Intelligence</p>
                  <p>AI-powered writing tools, image generation, and a smarter Siri.</p>
                </div>
              </li>
            </ul>
          </section>

          <section className="text-center border-t border-white/10 pt-6">
            <p className="text-sm text-white/40">Starting at</p>
            <p className="text-2xl font-bold text-white">$1,199</p>
            <button className="mt-4 px-6 py-2.5 rounded-full bg-white text-black text-sm font-medium">
              Learn More
            </button>
          </section>

          <div className="bg-white/5 rounded-lg border border-white/10 p-3">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-4 h-4 rounded bg-teal-600 flex items-center justify-center">
                <span className="text-white text-[8px] font-black">AE</span>
              </div>
              <span className="text-xs font-semibold text-teal-400">Static View Active</span>
            </div>
            <p className="text-[11px] text-white/40">
              All animations, parallax scrolling, and interactive effects have been converted to
              static content.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // DYNAMIC VERSION
  return (
    <div
      ref={containerRef}
      className="h-full overflow-y-auto bg-black text-white"
      onScroll={handleScroll}
      onMouseMove={handleMouseMove}
    >
      <div
        className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-500"
        style={{
          background: `radial-gradient(600px circle at ${glowX}% ${glowY}%, rgba(120,120,255,0.12), transparent 60%)`,
        }}
      />

      {/* Hero with real photo */}
      <section className="relative min-h-[500px] flex flex-col items-center justify-center overflow-hidden">
        <img
          src={appleHero}
          alt="iPhone 16 Pro hero"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
          style={{
            transform: `scale(${1 + scrollProgress * 0.15})`,
            transition: "transform 0.15s linear",
          }}
        />

        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full"
            style={{
              width: `${20 + i * 15}px`,
              height: `${20 + i * 15}px`,
              background: `rgba(${120 + i * 20}, ${100 + i * 25}, 255, ${0.1 + i * 0.03})`,
              top: `${15 + Math.sin(phase * 0.01 + i * 1.2) * 30}%`,
              left: `${10 + i * 15 + Math.cos(phase * 0.008 + i) * 10}%`,
              filter: "blur(2px)",
              transition: "top 0.5s ease, left 0.5s ease",
            }}
          />
        ))}

        <div
          className="relative z-10 mb-8"
          style={{
            transform: `scale(${shapeScale}) rotate(${shapeRotation}deg)`,
            opacity: shapeOpacity,
            transition: "transform 0.1s linear, opacity 0.1s linear",
          }}
        >
          <div className="w-40 h-40 relative">
            <div
              className="absolute inset-0 rounded-3xl border-2 border-white/30"
              style={{
                transform: `rotate(${-shapeRotation * 0.5}deg)`,
                borderColor: `rgba(255,255,255,${0.1 + scrollProgress * 0.5})`,
              }}
            />
            <div
              className="absolute inset-4 rounded-2xl border border-white/20"
              style={{
                transform: `rotate(${shapeRotation * 0.3}deg) scale(${0.8 + scrollProgress * 0.2})`,
              }}
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <span
                className="text-5xl"
                style={{
                  filter: `drop-shadow(0 0 ${20 + scrollProgress * 30}px rgba(120,120,255,0.5))`,
                }}
              >
                📱
              </span>
            </div>
          </div>
        </div>

        <h1
          className="text-6xl font-black tracking-tight z-10 text-center"
          style={{
            opacity: 0.3 + scrollProgress * 0.7,
            transform: `translateY(${(1 - scrollProgress) * 30}px)`,
            background: "linear-gradient(to bottom, white, rgba(255,255,255,0.6))",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          iPhone 16 Pro
        </h1>
        <p
          className="text-xl text-white/50 mt-3 z-10 tracking-wide"
          style={{
            transform: `translateY(${(1 - scrollProgress) * 20 + wave * 0.3}px)`,
            opacity: 0.2 + scrollProgress * 0.8,
          }}
        >
          The ultimate iPhone.
        </p>
      </section>

      {/* Feature blocks with real photos */}
      <section className="py-20 px-8 space-y-32 relative z-10">
        {FEATURES.map((feat, i) => {
          const itemScroll = Math.max(0, Math.min(1, (scrollY - 200 - i * 150) / 200));
          return (
            <div
              key={i}
              className="max-w-lg mx-auto"
              style={{
                opacity: 0.1 + itemScroll * 0.9,
                transform: `translateY(${(1 - itemScroll) * 60}px) scale(${0.9 + itemScroll * 0.1})`,
                transition: "opacity 0.15s, transform 0.15s",
              }}
            >
              <img
                src={feat.img}
                alt={feat.title}
                className="w-full h-48 object-cover rounded-2xl mb-6"
                style={{
                  filter: `drop-shadow(0 0 ${10 + itemScroll * 25}px rgba(120,120,255,${0.2 + itemScroll * 0.4}))`,
                }}
              />
              <div className="text-center">
                <h2 className="text-3xl font-black mb-3">{feat.title}</h2>
                <p className="text-white/50 text-lg leading-relaxed">{feat.desc}</p>
              </div>
            </div>
          );
        })}

        {/* AI feature without photo */}
        <div
          className="max-w-lg mx-auto text-center"
          style={{
            opacity:
              0.1 + Math.max(0, Math.min(1, (scrollY - 200 - 3 * 150) / 200)) * 0.9,
            transform: `translateY(${(1 - Math.max(0, Math.min(1, (scrollY - 200 - 3 * 150) / 200))) * 60}px)`,
            transition: "opacity 0.15s, transform 0.15s",
          }}
        >
          <span
            className="text-6xl block mb-6"
            style={{
              filter: `drop-shadow(0 0 25px rgba(120,120,255,0.5))`,
              transform: `translateY(${Math.sin(phase * 0.015 + 6) * 5}px)`,
            }}
          >
            🤖
          </span>
          <h2 className="text-3xl font-black mb-3">Apple Intelligence</h2>
          <p className="text-white/50 text-lg leading-relaxed">
            AI that understands you. Writing tools, image gen, and smarter Siri.
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="py-20 flex items-center justify-center relative">
        <div
          className="text-center px-12 py-10 rounded-3xl border border-white/10 backdrop-blur-sm"
          style={{
            background: "rgba(255,255,255,0.03)",
            transform: `perspective(800px) rotateX(${(mousePos.y - 0.5) * -8}deg) rotateY(${(mousePos.x - 0.5) * 8}deg)`,
            boxShadow: `0 20px 60px rgba(120,120,255,${0.05 + Math.sin(phase * 0.02) * 0.03})`,
            transition: "transform 0.1s ease",
          }}
        >
          <p className="text-sm text-white/40 uppercase tracking-widest mb-2">Starting at</p>
          <p className="text-5xl font-black mb-6">$1,199</p>
          <button
            className="px-8 py-3 rounded-full text-sm font-bold tracking-wide bg-white text-black hover:bg-white/90 transition-colors"
            style={{
              boxShadow: `0 0 40px rgba(255,255,255,${0.1 + Math.sin(phase * 0.025) * 0.05})`,
            }}
          >
            Learn More
          </button>
        </div>
      </section>

      <footer className="py-8 text-center border-t border-white/10">
        <p className="text-xs text-white/30">Apple Inc. - apple.com</p>
      </footer>
    </div>
  );
};

export default AppleWebsitePage;
