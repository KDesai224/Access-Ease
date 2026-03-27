"use client";

import { useState, useEffect } from "react";

interface DynamicWebsitePageProps {
  accessEaseOn: boolean;
}

const DynamicWebsitePage = ({ accessEaseOn }: DynamicWebsitePageProps) => {
  const [scrollY, setScrollY] = useState(0);
  const [heroPhase, setHeroPhase] = useState(0);

  useEffect(() => {
    if (accessEaseOn) return;
    const interval = setInterval(() => {
      setHeroPhase((p) => (p + 1) % 360);
    }, 50);
    return () => clearInterval(interval);
  }, [accessEaseOn]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollY(e.currentTarget.scrollTop);
  };

  // SIMPLIFIED VERSION (extension ON)
  if (accessEaseOn) {
    return (
      <div className="h-full overflow-y-auto bg-black text-white" onScroll={handleScroll}>
        <div className="max-w-2xl mx-auto px-6 py-8 space-y-8">
          <header className="border-b border-white/10 pb-4">
            <h1 className="text-xl font-bold text-white">Stanford CS229 - Machine Learning</h1>
            <p className="text-sm text-white/50 mt-1">Full Course - Andrew Ng - 2024</p>
          </header>

          <section>
            <h2 className="text-base font-semibold text-white mb-3">Course Introduction</h2>
            <div className="rounded-lg overflow-hidden border border-white/10 bg-black aspect-video">
              <iframe
                src="https://www.youtube.com/embed/jGwO_UgTS7I?rel=0&modestbranding=1"
                title="Stanford CS229 Lecture"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
              />
            </div>
            <p className="text-xs text-white/40 mt-2">Lecture 1: Introduction to Machine Learning</p>
          </section>

          <section className="space-y-4">
            <h2 className="text-base font-semibold text-white">Course Overview</h2>
            <p className="text-sm text-white/60 leading-relaxed">
              This course provides a broad introduction to machine learning and statistical pattern
              recognition. Topics include supervised learning, unsupervised learning, learning
              theory, reinforcement learning, and adaptive control.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-white">Topics Covered</h2>
            <ul className="text-sm text-white/60 space-y-2 list-disc list-inside">
              <li>Supervised learning - linear regression, logistic regression, neural networks</li>
              <li>Unsupervised learning - clustering, dimensionality reduction, anomaly detection</li>
              <li>Deep learning - CNNs, RNNs, transformers, attention mechanisms</li>
              <li>Reinforcement learning - MDPs, Q-learning, policy gradients</li>
              <li>Practical advice - bias/variance, regularization, evaluation metrics</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-base font-semibold text-white">Prerequisites</h2>
            <p className="text-sm text-white/60 leading-relaxed">
              Students should have knowledge of basic computer science principles, probability,
              statistics, and linear algebra. Programming experience in Python is recommended.
            </p>
          </section>

          <section className="border-t border-white/10 pt-4">
            <p className="text-xs text-white/30">
              Stanford University - Computer Science Department - Free Online Course
            </p>
          </section>

          <div className="bg-white/5 rounded-lg border border-white/10 p-3">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-4 h-4 rounded bg-teal-600 flex items-center justify-center">
                <span className="text-white text-[8px] font-black">AE</span>
              </div>
              <span className="text-xs font-semibold text-teal-400">Simplified View Active</span>
            </div>
            <p className="text-[11px] text-white/40">
              Animations, gradients, and dynamic elements have been converted to static content for
              reduced distraction.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // DYNAMIC VERSION (extension OFF)
  const gradient1 = `hsl(${heroPhase}, 80%, 60%)`;
  const gradient2 = `hsl(${(heroPhase + 120) % 360}, 70%, 50%)`;
  const gradient3 = `hsl(${(heroPhase + 240) % 360}, 90%, 55%)`;
  const parallaxOffset = scrollY * 0.3;

  return (
    <div className="h-full overflow-y-auto bg-black text-white" onScroll={handleScroll}>
      {/* Animated hero */}
      <section
        className="relative min-h-[400px] flex items-center justify-center overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${gradient1}, ${gradient2}, ${gradient3})`,
        }}
      >
        <div
          className="absolute w-72 h-72 rounded-full opacity-40 blur-3xl"
          style={{
            background: gradient1,
            top: `${20 + Math.sin(heroPhase * 0.02) * 10}%`,
            left: `${10 + Math.cos(heroPhase * 0.015) * 15}%`,
            transform: `translateY(-${parallaxOffset}px)`,
          }}
        />
        <div
          className="absolute w-96 h-96 rounded-full opacity-30 blur-3xl"
          style={{
            background: gradient3,
            bottom: `${10 + Math.cos(heroPhase * 0.025) * 8}%`,
            right: `${5 + Math.sin(heroPhase * 0.02) * 12}%`,
            transform: `translateY(-${parallaxOffset * 0.5}px)`,
          }}
        />

        <div className="relative z-10 text-center px-6">
          <h1
            className="text-5xl font-black tracking-tight mb-4"
            style={{
              background: `linear-gradient(to right, white, ${gradient2})`,
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            CS229
          </h1>
          <p
            className="text-2xl font-light opacity-90 mb-2"
            style={{
              transform: `translateX(${Math.sin(heroPhase * 0.01) * 5}px)`,
            }}
          >
            Machine Learning
          </p>
          <p className="text-sm opacity-60 tracking-widest uppercase">Stanford University - 2024</p>

          <button
            className="mt-8 px-8 py-3 rounded-full text-sm font-bold tracking-wide transition-all"
            style={{
              background: `linear-gradient(90deg, ${gradient1}, ${gradient2})`,
              boxShadow: `0 0 30px ${gradient1}80, 0 0 60px ${gradient2}40`,
              animation: "pulse 2s ease-in-out infinite",
            }}
          >
            Start Learning Now
          </button>
        </div>
      </section>

      {/* Animated stats bar */}
      <section
        className="py-6 px-8 flex justify-around border-b border-white/10"
        style={{ background: `linear-gradient(90deg, ${gradient1}15, ${gradient2}15)` }}
      >
        {[
          { num: "18M+", label: "Views" },
          { num: "4.9", label: "Rating" },
          { num: "20", label: "Lectures" },
          { num: "Free", label: "Access" },
        ].map((s, i) => (
          <div
            key={i}
            className="text-center"
            style={{
              transform: `translateY(${Math.sin((heroPhase + i * 40) * 0.03) * 3}px)`,
              transition: "transform 0.3s ease",
            }}
          >
            <p className="text-2xl font-black" style={{ color: gradient1 }}>
              {s.num}
            </p>
            <p className="text-xs text-white/50 uppercase tracking-wider">{s.label}</p>
          </div>
        ))}
      </section>

      {/* Video section with colorful frame */}
      <section className="py-10 px-8">
        <h2
          className="text-3xl font-black text-center mb-6"
          style={{
            background: `linear-gradient(to right, ${gradient1}, ${gradient3})`,
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          Watch the Course
        </h2>
        <div
          className="max-w-2xl mx-auto rounded-2xl overflow-hidden p-1"
          style={{
            background: `linear-gradient(135deg, ${gradient1}, ${gradient2}, ${gradient3})`,
            boxShadow: `0 0 40px ${gradient1}40, 0 20px 60px ${gradient2}30`,
          }}
        >
          <div className="rounded-xl overflow-hidden bg-black aspect-video">
            <iframe
              src="https://www.youtube.com/embed/jGwO_UgTS7I?rel=0&modestbranding=1"
              title="Stanford CS229 Lecture"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full"
            />
          </div>
        </div>
      </section>

      {/* Animated topic cards */}
      <section className="py-10 px-6">
        <h2 className="text-2xl font-bold text-center mb-8 text-white/90">{"What You'll Learn"}</h2>
        <div className="grid grid-cols-2 gap-4 max-w-xl mx-auto">
          {[
            { icon: "brain", title: "Neural Networks", desc: "Deep architectures & backprop", color: "hsl(280, 80%, 60%)" },
            { icon: "chart", title: "Data Science", desc: "Statistical learning theory", color: "hsl(200, 80%, 55%)" },
            { icon: "robot", title: "Transformers", desc: "Attention & self-supervision", color: "hsl(140, 70%, 50%)" },
            { icon: "game", title: "Reinforcement", desc: "Reward-based learning", color: "hsl(30, 90%, 55%)" },
          ].map((topic, i) => (
            <div
              key={i}
              className="rounded-xl p-4 border border-white/10 backdrop-blur-sm transition-transform hover:scale-105 cursor-pointer"
              style={{
                background: `linear-gradient(135deg, ${topic.color}20, transparent)`,
                boxShadow: `0 4px 20px ${topic.color}15`,
                transform: `translateY(${Math.sin((heroPhase + i * 50) * 0.02) * 4}px)`,
              }}
            >
              <span className="text-3xl mb-2 block">
                {topic.icon === "brain" && "🧠"}
                {topic.icon === "chart" && "📊"}
                {topic.icon === "robot" && "🤖"}
                {topic.icon === "game" && "🎮"}
              </span>
              <h3 className="font-bold text-sm" style={{ color: topic.color }}>
                {topic.title}
              </h3>
              <p className="text-xs text-white/50 mt-1">{topic.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Colorful testimonial section */}
      <section
        className="py-10 px-8"
        style={{
          background: `linear-gradient(180deg, transparent, ${gradient2}15, transparent)`,
        }}
      >
        <h2 className="text-xl font-bold text-center mb-6 text-white/80">Student Reviews</h2>
        <div className="max-w-md mx-auto space-y-3">
          {[
            {
              text: "The best ML course I've ever taken. Andrew Ng explains complex topics with incredible clarity.",
              name: "Sarah K.",
              color: gradient1,
            },
            {
              text: "Changed my career trajectory. Went from web dev to ML engineer after this course.",
              name: "James R.",
              color: gradient2,
            },
          ].map((review, i) => (
            <div
              key={i}
              className="rounded-xl p-4 border"
              style={{ borderColor: `${review.color}30`, background: `${review.color}08` }}
            >
              <p className="text-sm text-white/70 italic">{`"${review.text}"`}</p>
              <p className="text-xs mt-2 font-semibold" style={{ color: review.color }}>
                - {review.name}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer with animated gradient */}
      <footer
        className="py-8 text-center border-t border-white/10"
        style={{ background: `linear-gradient(90deg, ${gradient1}10, ${gradient3}10)` }}
      >
        <p className="text-xs text-white/40">Stanford University - Free & Open Access - cs229.stanford.edu</p>
      </footer>

      <style>{`
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.05); }
        }
      `}</style>
    </div>
  );
};

export default DynamicWebsitePage;
