"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Progress } from "@/components/ui/progress";
import ReadingToolbar from "./ReadingToolbar";
import ReadingRuler from "./ReadingRuler";
import RewardPrompt from "./RewardPrompt";
import { Clock, User, Calendar, Sparkles, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const aiLandscape = "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=800&q=80";
const aiMedical = "https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=800&q=80";
const autonomousVehicle = "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=800&q=80";
const edgeVsCloud = "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&q=80";
const wasmPipelineGenerated = "https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&q=80";

interface ArticlePageProps {
  contentId: string;
  accessEaseOn: boolean;
  highlightStep?: number;
  simplifiedView?: boolean;
}

const BionicText = ({ text, enabled }: { text: string; enabled: boolean }) => {
  if (!enabled) return <>{text}</>;
  return (
    <>
      {text.split(" ").map((word, i) => (
        <span key={i}>
          {i > 0 && " "}
          <strong className="font-bold">{word.slice(0, 3)}</strong>
          {word.slice(3)}
        </span>
      ))}
    </>
  );
};

const ArticleImage = ({ src, caption }: { src: string; caption: string }) => (
  <div className="my-6 rounded-lg overflow-hidden shadow-sm border border-border">
    <img src={src} alt={caption} className="w-full h-48 object-cover" loading="lazy" />
    <div className="px-3 py-2 bg-secondary text-xs text-muted-foreground italic text-center">{caption}</div>
  </div>
);

const AIImageButton = ({ label, generatedSrc }: { label: string; generatedSrc?: string }) => {
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const handleClick = () => {
    if (state !== "idle") return;
    setState("loading");
    setTimeout(() => setState("done"), 1500);
  };
  if (state === "done" && generatedSrc) {
    return (
      <div className="my-4 rounded-lg overflow-hidden shadow-sm border border-[#0747a1]/30">
        <img src={generatedSrc} alt={`AI generated: ${label}`} className="w-full h-44 object-cover" />
        <div className="px-3 py-1.5 bg-[#0747a1]/10 text-[11px] text-[#0747a1] font-medium text-center flex items-center justify-center gap-1">
          <Sparkles className="w-3 h-3" /> AI-Generated Image
        </div>
      </div>
    );
  }
  return (
    <button
      onClick={handleClick}
      disabled={state === "loading"}
      className={cn(
        "flex items-center gap-2 my-3 px-4 py-2.5 rounded-lg border text-sm font-medium transition-all",
        state === "loading"
          ? "bg-[#0747a1]/10 border-[#0747a1]/30 text-[#0747a1] cursor-wait"
          : "bg-secondary border-border text-foreground hover:bg-[#0747a1]/10 hover:border-[#0747a1]/30 hover:text-[#0747a1]"
      )}
    >
      {state === "loading" ? (
        <><Loader2 className="w-4 h-4 animate-spin" /> Generating image...</>
      ) : (
        <><Sparkles className="w-4 h-4" /> Generate AI Image — {label}</>
      )}
    </button>
  );
};

const ARTICLES: Record<string, { title: string; author: string; date: string; readTime: string }> = {
  "ai-2025": { title: "The Future of AI in 2025 — A Comprehensive Guide", author: "Sarah Chen", date: "January 15, 2025", readTime: "12 min read" },
  "wasm": { title: "Understanding WebAssembly: The Next Frontier — A Research Paper", author: "Dr. James Park et al.", date: "December 8, 2024", readTime: "18 min read" },
};

const Section = ({ heading, children, bionic }: { heading: string; children: string; bionic: boolean }) => (
  <div className="mb-6">
    <h2 className="text-lg font-bold mb-3 text-foreground"><BionicText text={heading} enabled={bionic} /></h2>
    <p className="text-foreground/85"><BionicText text={children} enabled={bionic} /></p>
  </div>
);

const TechArticleContent = ({ bionic, accessEaseOn }: { bionic: boolean; accessEaseOn: boolean }) => (
  <>
    <Section heading="Introduction" bionic={bionic}>
      Artificial intelligence has undergone a dramatic transformation over the past decade, evolving from a niche research field into a technology that touches nearly every aspect of modern life. In 2025, we stand at a pivotal moment where AI systems are not just tools but collaborators, capable of understanding context, generating creative content, and making decisions that were once exclusively human domains. This comprehensive guide explores the current state of AI, its most promising applications, and the challenges that lie ahead.
    </Section>
    <ArticleImage src={aiLandscape} caption="Figure 1: The AI Technology Landscape in 2025" />
    {!accessEaseOn && <InlineAd variant="banner" />}
    <Section heading="The Current State of AI" bionic={bionic}>
      Large language models have become the backbone of modern AI applications. Companies like OpenAI, Google DeepMind, and Anthropic have pushed the boundaries of what these models can achieve. GPT-5 and its competitors can now engage in nuanced reasoning, write production-quality code, and even demonstrate forms of creative thinking that challenge our understanding of machine intelligence. The models are also becoming multimodal, seamlessly processing text, images, audio, and video in ways that feel increasingly natural.
    </Section>
    <Section heading="Healthcare Revolution" bionic={bionic}>
      Perhaps nowhere is AI making a more profound impact than in healthcare. Machine learning algorithms can now detect cancers in medical imaging with accuracy that matches or exceeds that of experienced radiologists. Drug discovery timelines have been compressed from years to months, thanks to AI systems that can simulate molecular interactions and predict drug efficacy. Personalized medicine is becoming a reality, with AI analyzing genetic profiles to tailor treatments to individual patients. Remote patient monitoring through wearable devices combined with AI analysis is enabling preventive healthcare at scale.
    </Section>
    <ArticleImage src={aiMedical} caption="Figure 2: AI-Assisted Medical Diagnosis Pipeline" />
    {!accessEaseOn && <InlineAd variant="sidebar" />}
    <Section heading="Autonomous Vehicles and Transportation" bionic={bionic}>
      Self-driving technology has matured significantly, with Level 4 autonomous vehicles now operating in select cities worldwide. Tesla, Waymo, and emerging Chinese competitors have deployed fleets of robotaxis that handle complex urban environments. The transportation sector is also seeing AI optimize logistics, reduce fuel consumption, and improve safety across commercial shipping and aviation. However, regulatory frameworks continue to evolve, and public trust remains a critical factor in widespread adoption.
    </Section>
    <ArticleImage src={autonomousVehicle} caption="Figure 3: Autonomous Vehicle Sensor Fusion Architecture" />
    <Section heading="The Ethics of AI" bionic={bionic}>
      As AI systems become more powerful, ethical considerations have moved to the forefront of the conversation. Issues of bias in training data, the environmental cost of training large models, and the potential displacement of human workers are being actively debated. Governments worldwide are implementing regulatory frameworks, with the EU's AI Act serving as a blueprint for responsible AI governance. The challenge lies in balancing innovation with protection, ensuring that the benefits of AI are distributed equitably across society.
    </Section>
    <Section heading="Edge Computing and AI" bionic={bionic}>
      The convergence of edge computing and AI is enabling real-time intelligence at the point of data generation. Instead of sending data to centralized cloud servers, AI models are running directly on devices — from smartphones to industrial sensors. This paradigm shift reduces latency, improves privacy, and enables AI applications in environments with limited connectivity. The implications for industrial automation, smart cities, and IoT are enormous.
    </Section>
    <ArticleImage src={edgeVsCloud} caption="Figure 4: Edge AI Processing vs Cloud Processing Comparison" />
    {!accessEaseOn && <InlineAd variant="banner" />}
    <Section heading="Future Predictions" bionic={bionic}>
      Looking ahead, the trajectory of AI development suggests several key trends. Artificial general intelligence, while still not achieved, is being pursued with renewed vigor. AI-human collaboration will deepen, with AI serving as an augmentation tool rather than a replacement. The democratization of AI through open-source models and accessible tools will continue to lower barriers to entry. Perhaps most importantly, the conversation around AI safety and alignment will intensify as these systems become more capable and autonomous.
    </Section>
    <Section heading="Conclusion" bionic={bionic}>
      The future of AI in 2025 and beyond is both exciting and uncertain. What is clear is that AI will continue to reshape industries, challenge our assumptions, and create new possibilities. The key to navigating this future lies in thoughtful development, inclusive governance, and a commitment to ensuring that AI serves the broad interests of humanity. As we stand at this crossroads, the decisions we make today will determine whether AI becomes our greatest tool or our biggest challenge.
    </Section>
  </>
);

const ResearchPaperContent = ({ bionic, accessEaseOn }: { bionic: boolean; accessEaseOn: boolean }) => (
  <>
    <div className="mb-6 p-4 bg-secondary rounded-lg border border-border">
      <h3 className="text-sm font-bold mb-2 text-foreground">Abstract</h3>
      <p className="text-sm text-foreground/80">
        <BionicText text="WebAssembly (WASM) has emerged as a portable compilation target that enables near-native performance in web browsers. This paper presents a comprehensive analysis of WebAssembly's architecture, performance characteristics, and potential applications beyond the browser. Through extensive benchmarking across multiple platforms, we demonstrate that WASM achieves within 10-15% of native execution speeds for compute-intensive tasks while maintaining strong security guarantees through its sandboxed execution model. We discuss implications for serverless computing, edge deployment, and cross-platform application development." enabled={bionic} />
      </p>
    </div>
    <Section heading="1. Introduction" bionic={bionic}>
      The web platform has evolved dramatically since its inception as a document sharing system. JavaScript, originally designed for simple page interactions, has been stretched far beyond its intended use cases. While JIT compilation and engine optimizations have significantly improved JavaScript performance, fundamental limitations in its dynamic type system and garbage collection overhead create a performance ceiling for computationally demanding applications. WebAssembly addresses these limitations by providing a low-level binary instruction format designed for efficient execution and compact representation.
    </Section>
    {accessEaseOn && <AIImageButton label="Web Platform Evolution" generatedSrc={wasmPipelineGenerated} />}
    <Section heading="2. Background and Related Work" bionic={bionic}>
      Prior attempts to bring near-native performance to the web include Google's Native Client (NaCl), Mozilla's asm.js, and various plugin-based approaches. NaCl provided native execution but was limited to Chrome and required platform-specific compilation. The asm.js subset of JavaScript demonstrated that a typed, ahead-of-time compilable subset could achieve impressive performance, serving as a direct precursor to WebAssembly. Our work builds on these foundations while addressing their limitations in portability, security, and toolchain integration.
    </Section>
    {accessEaseOn && <AIImageButton label="NaCl vs asm.js vs WASM Comparison" />}
    {!accessEaseOn && <InlineAd variant="banner" />}
    <Section heading="3. Methodology" bionic={bionic}>
      We evaluate WebAssembly performance across three dimensions: raw computation speed, memory access patterns, and inter-module communication overhead. Our benchmark suite includes computational kernels from scientific computing, image processing, and cryptographic operations. Each benchmark was implemented in C/C++ and compiled to both native code and WebAssembly using Emscripten 3.1. We measured execution time, memory usage, and startup latency across Chrome V8, Firefox SpiderMonkey, and Safari JavaScriptCore engines. All tests were conducted on standardized hardware with controlled thermal throttling conditions.
    </Section>
    {accessEaseOn && <AIImageButton label="Benchmark Methodology" />}
    <div className="my-6 border border-border rounded-lg overflow-hidden">
      <div className="bg-secondary px-4 py-2 text-xs font-bold text-foreground">Table 1: Performance Comparison (execution time in ms, lower is better)</div>
      <table className="w-full text-xs">
        <thead className="bg-muted">
          <tr>
            <th className="px-3 py-2 text-left text-foreground">Benchmark</th>
            <th className="px-3 py-2 text-right text-foreground">Native</th>
            <th className="px-3 py-2 text-right text-foreground">WASM</th>
            <th className="px-3 py-2 text-right text-foreground">JS</th>
            <th className="px-3 py-2 text-right text-foreground">Overhead</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Matrix Multiply", "45", "52", "180", "15.5%"],
            ["SHA-256 Hash", "12", "14", "89", "16.7%"],
            ["Image Blur", "78", "85", "312", "8.9%"],
            ["FFT (1024pt)", "23", "27", "145", "17.4%"],
            ["Ray Tracing", "890", "980", "4200", "10.1%"],
          ].map(([name, nat, wasm, js, overhead]) => (
            <tr key={name} className="border-t border-border">
              <td className="px-3 py-1.5 text-foreground">{name}</td>
              <td className="px-3 py-1.5 text-right text-foreground">{nat}</td>
              <td className="px-3 py-1.5 text-right font-bold text-[#0747a1]">{wasm}</td>
              <td className="px-3 py-1.5 text-right text-muted-foreground">{js}</td>
              <td className="px-3 py-1.5 text-right text-foreground">{overhead}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <Section heading="4. Results" bionic={bionic}>
      Our results demonstrate that WebAssembly consistently achieves execution speeds within 10-17% of native compiled code across all benchmark categories. The most significant performance gains over JavaScript were observed in memory-intensive operations such as matrix multiplication and image processing, where WASM's linear memory model and direct memory access provide substantial advantages. Startup latency for WASM modules averaged 2-5ms for modules under 1MB, making it suitable for latency-sensitive applications.
    </Section>
    {accessEaseOn && <AIImageButton label="Performance Results Chart" />}
    {!accessEaseOn && <InlineAd variant="sidebar" />}
    <Section heading="5. Discussion" bionic={bionic}>
      The implications of WebAssembly extend far beyond web browsers. WASM's portable, sandboxed execution model makes it an attractive target for serverless computing platforms, where cold start times and security isolation are critical concerns. Companies like Cloudflare and Fastly have already adopted WASM for edge computing workloads. The WebAssembly System Interface (WASI) specification further extends WASM's reach by providing standardized access to operating system facilities, enabling standalone applications that run across platforms without modification.
    </Section>
    {accessEaseOn && <AIImageButton label="WASM in Serverless Architecture" />}
    <Section heading="6. Limitations and Future Work" bionic={bionic}>
      Current limitations include the lack of direct DOM access from WebAssembly, requiring JavaScript interop for UI operations. The garbage collection proposal and exception handling specification are still being finalized. Thread support via SharedArrayBuffer enables parallelism but introduces complexity in memory management. Future work will focus on measuring WASM performance in production-scale applications and evaluating the impact of upcoming specification additions on developer productivity.
    </Section>
    <Section heading="7. Conclusion" bionic={bionic}>
      WebAssembly represents a significant advancement in web platform capabilities, delivering near-native performance with strong security guarantees. Our comprehensive benchmarking demonstrates consistent performance within 10-17% of native code, a dramatic improvement over JavaScript for compute-intensive tasks. As the specification matures and toolchain support expands, WebAssembly is positioned to become a foundational technology not just for the web, but for computing broadly.
    </Section>
    {accessEaseOn && <AIImageButton label="Future of WebAssembly" />}
    <div className="mt-8 pt-4 border-t border-border">
      <h3 className="text-sm font-bold mb-3 text-foreground">References</h3>
      <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
        <li>Haas, A. et al. "Bringing the Web up to Speed with WebAssembly." PLDI 2017.</li>
        <li>Jangda, A. et al. "Not So Fast: Analyzing the Performance of WebAssembly vs. Native Code." USENIX ATC 2019.</li>
        <li>Herrera, D. et al. "WebAssembly and JavaScript Challenge." IEEE Software, 2020.</li>
        <li>Clark, L. "A Cartoon Intro to WebAssembly." Mozilla Hacks, 2017.</li>
        <li>Zakai, A. "Emscripten: An LLVM-to-JavaScript Compiler." OOPSLA 2011.</li>
      </ol>
    </div>
  </>
);

const EmailSubscribePopup = () => {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <div
      className="absolute bottom-4 right-4 w-72 bg-card border border-border rounded-xl shadow-2xl z-30 overflow-hidden pointer-events-auto"
      style={{ animation: "fade-in 0.4s ease-out 1.5s both" }}
    >
      <div className="bg-primary px-4 py-3 flex items-center justify-between">
        <span className="text-primary-foreground text-sm font-semibold">Stay in the loop 📬</span>
        <button onClick={() => setDismissed(true)} className="text-primary-foreground/70 hover:text-primary-foreground text-lg leading-none">×</button>
      </div>
      <div className="p-4">
        <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
          Get the best tech articles delivered to your inbox every week. Join <strong>42,000+</strong> readers.
        </p>
        <input
          className="w-full text-xs border border-input rounded-md px-3 py-2 bg-background focus:outline-none focus:ring-1 focus:ring-ring mb-2"
          placeholder="Enter your email address"
        />
        <button className="w-full bg-primary text-primary-foreground text-xs font-medium py-2 rounded-md hover:bg-primary/90 transition-colors">
          Subscribe — it's free
        </button>
        <p className="text-[10px] text-muted-foreground/60 mt-2 text-center">No spam. Unsubscribe anytime.</p>
      </div>
    </div>
  );
};

const InlineAd = ({ variant }: { variant: "banner" | "sidebar" }) => {
  if (variant === "banner") {
    return (
      <div className="my-6 border border-border rounded-lg overflow-hidden bg-card shadow-sm">
        <div className="flex items-center justify-between px-3 py-1 bg-muted border-b border-border">
          <span className="text-[9px] text-muted-foreground uppercase tracking-wider">Sponsored</span>
          <span className="text-[9px] text-muted-foreground">Ad</span>
        </div>
        <div className="p-4 flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary/70 to-primary/40 flex items-center justify-center flex-shrink-0">
            <span className="text-primary-foreground font-black text-xl">G</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground">Gemini Advanced — Think Deeper</p>
            <p className="text-xs text-muted-foreground mt-0.5">Access Google's most capable AI model. 2M token context window. Try free for 3 months.</p>
            <a className="inline-block mt-2 text-xs text-primary font-medium underline underline-offset-2 cursor-pointer">gemini.google.com</a>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="my-6 border border-border rounded-lg overflow-hidden bg-card shadow-sm">
      <div className="flex items-center justify-between px-3 py-1 bg-muted border-b border-border">
        <span className="text-[9px] text-muted-foreground uppercase tracking-wider">Advertisement</span>
      </div>
      <div className="p-4">
        <div className="w-full h-24 rounded-lg bg-gradient-to-r from-[hsl(250,80%,60%)] to-[hsl(320,70%,55%)] flex items-center justify-center mb-3">
          <div className="text-center">
            <p className="text-white font-bold text-base">Notion AI</p>
            <p className="text-white/80 text-xs">Your second brain, powered by AI</p>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mb-2">Organise your work and life. Write, plan, and get answers 10x faster.</p>
        <button className="w-full text-xs border border-border rounded px-3 py-1.5 hover:bg-secondary transition-colors text-foreground font-medium">
          Try Notion AI free →
        </button>
      </div>
    </div>
  );
};

const MinimizedAdBlock = () => {
  const [expanded, setExpanded] = useState(false);
  return (
    <div className="absolute bottom-3 right-3 z-20 pointer-events-auto" style={{ animation: "fade-in 0.3s ease-out both" }}>
      {expanded ? (
        <div className="w-56 bg-card border border-border rounded-lg shadow-lg overflow-hidden">
          <div className="flex items-center justify-between px-2 py-1.5 bg-muted border-b border-border">
            <span className="text-[9px] text-muted-foreground uppercase tracking-wider">Blocked Ads (3)</span>
            <button onClick={() => setExpanded(false)} className="text-[10px] text-muted-foreground hover:text-foreground">▾ Hide</button>
          </div>
          <div className="p-2 space-y-1.5 max-h-32 overflow-y-auto">
            <div className="flex items-center gap-2 opacity-50">
              <div className="w-6 h-6 rounded bg-gradient-to-br from-primary/70 to-primary/40 flex items-center justify-center flex-shrink-0">
                <span className="text-primary-foreground font-black text-[8px]">G</span>
              </div>
              <span className="text-[10px] text-muted-foreground line-through">Gemini Advanced</span>
            </div>
            <div className="flex items-center gap-2 opacity-50">
              <div className="w-6 h-6 rounded bg-gradient-to-r from-[hsl(250,80%,60%)] to-[hsl(320,70%,55%)] flex items-center justify-center flex-shrink-0">
                <span className="text-white font-bold text-[8px]">N</span>
              </div>
              <span className="text-[10px] text-muted-foreground line-through">Notion AI</span>
            </div>
            <div className="flex items-center gap-2 opacity-50">
              <div className="w-6 h-6 rounded bg-primary/30 flex items-center justify-center flex-shrink-0">
                <span className="text-foreground text-[8px]">📬</span>
              </div>
              <span className="text-[10px] text-muted-foreground line-through">Email popup</span>
            </div>
          </div>
          <div className="px-2 py-1 border-t border-border">
            <p className="text-[9px] text-[#0747a1] font-medium">🛡 3 distractions blocked by Access-Ease</p>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setExpanded(true)}
          className="flex items-center gap-1.5 bg-card border border-border rounded-full px-2.5 py-1 shadow-md hover:shadow-lg transition-shadow"
        >
          <span className="text-[10px] text-[#0747a1] font-medium">🛡 3 blocked</span>
          <span className="text-[10px] text-muted-foreground">▸</span>
        </button>
      )}
    </div>
  );
};

const ArticlePage = ({ contentId, accessEaseOn, highlightStep = 0, simplifiedView = false }: ArticlePageProps) => {
  const effectiveAccessEaseOn = accessEaseOn || simplifiedView;

  const [readProgress, setReadProgress] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [showRewardPrompt, setShowRewardPrompt] = useState(false);
  const [rewardShown, setRewardShown] = useState(false);
  const [bionicReading, setBionicReading] = useState(false);
  const [rulerEnabled, setRulerEnabled] = useState(false);
  const [rulerWidth, setRulerWidth] = useState(60);
  const [rulerColor, setRulerColor] = useState("hsl(145, 63%, 42%)");
  const [fontSize, setFontSize] = useState(16);
  const [lineHeight, setLineHeight] = useState(1.8);
  const [highlighterActive, setHighlighterActive] = useState(false);
  const [annotationMode, setAnnotationMode] = useState(false);
  const [annotations, setAnnotations] = useState<{ id: string; quote: string; note: string; anchorId?: string }[]>([]);
  const [pendingSelection, setPendingSelection] = useState<{ text: string; top: number; left: number; anchorId?: string } | null>(null);
  const [annotationNote, setAnnotationNote] = useState("");
  const [showAnnotationPanel, setShowAnnotationPanel] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);

  const meta = ARTICLES[contentId] || ARTICLES["ai-2025"];

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const progress = (el.scrollTop / (el.scrollHeight - el.clientHeight)) * 100;
    setReadProgress(Math.min(100, progress));
    if (progress > 95 && !completed && !rewardShown) {
      setCompleted(true);
      setShowRewardPrompt(true);
      setRewardShown(true);
    }
  }, [completed, rewardShown]);

  const handleMouseUp = useCallback(() => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.toString().trim()) return;
    const text = selection.toString().trim();
    const range = selection.getRangeAt(0);
    const containerRect = scrollRef.current?.getBoundingClientRect();

    if (highlighterActive) {
      const mark = document.createElement("mark");
      mark.style.backgroundColor = "#fef08a";
      mark.style.borderRadius = "2px";
      mark.style.padding = "0 1px";
      try {
        range.surroundContents(mark);
      } catch {
        const contents = range.extractContents();
        mark.appendChild(contents);
        range.insertNode(mark);
      }
      selection.removeAllRanges();
    } else if (annotationMode && containerRect) {
      const rect = range.getBoundingClientRect();
      const top = Math.min(
        rect.bottom - containerRect.top + 8,
        (scrollRef.current?.clientHeight ?? 400) - 220
      );
      const left = Math.max(8, Math.min(rect.left - containerRect.left, (scrollRef.current?.clientWidth ?? 600) - 290));
      // Wrap selected text in an anchor span so we can scroll to it later
      const anchorId = `ae-annotation-${Date.now()}`;
      const anchor = document.createElement("span");
      anchor.id = anchorId;
      anchor.style.background = "#fef08a";
      anchor.style.borderRadius = "2px";
      anchor.style.padding = "0 1px";
      anchor.style.cursor = "pointer";
      try {
        range.surroundContents(anchor);
      } catch {
        const contents = range.extractContents();
        anchor.appendChild(contents);
        range.insertNode(anchor);
      }
      selection.removeAllRanges();
      setPendingSelection({ text, top, left, anchorId });
      setAnnotationNote("");
    }
  }, [highlighterActive, annotationMode]);

  const isResearchPaper = contentId === "wasm";

  return (
    <div className="h-full flex flex-col relative">
      {effectiveAccessEaseOn && (
        <div className="sticky top-0 z-30">
          <Progress value={readProgress} className="h-1 rounded-none" />
        </div>
      )}

      {accessEaseOn && (
        <div className={cn("sticky top-1 z-20 px-4 pt-2 relative")}>
          <div className={cn(highlightStep === 3 ? "onboarding-highlight" : "")}>
            <ReadingToolbar
              bionicReading={bionicReading} onToggleBionic={() => setBionicReading(!bionicReading)}
              rulerEnabled={rulerEnabled} onToggleRuler={() => setRulerEnabled(!rulerEnabled)}
              highlighterActive={highlighterActive} onToggleHighlighter={() => setHighlighterActive(p => !p)}
              annotationMode={annotationMode} onToggleAnnotation={() => { setAnnotationMode(p => !p); setShowAnnotationPanel(p => !p); }}
              rulerWidth={rulerWidth} onRulerWidthChange={setRulerWidth}
              rulerColor={rulerColor} onRulerColorChange={setRulerColor}
              fontSize={fontSize} onFontSizeChange={setFontSize}
              lineHeight={lineHeight} onLineHeightChange={setLineHeight}
              highlightStep={highlightStep}
            />
          </div>
        </div>
      )}

      {simplifiedView && !accessEaseOn && (
        <div className="bg-[#0747a1]/10 border-b border-[#0747a1]/20 px-4 py-1.5 flex items-center gap-2 text-xs text-[#0747a1] font-medium">
          🎭 Simplified view — ads and clutter removed
        </div>
      )}

      <div ref={scrollRef} onScroll={handleScroll} onMouseUp={handleMouseUp} className="flex-1 overflow-y-auto">
        <article className="max-w-[700px] mx-auto px-6 py-8" style={{ fontSize: `${fontSize}px`, lineHeight }}>
          <h1 className="text-2xl font-bold mb-4 text-foreground leading-tight">
            <BionicText text={meta.title} enabled={bionicReading} />
          </h1>
          <div className="flex items-center gap-4 text-xs text-muted-foreground mb-8 pb-4 border-b border-border">
            <span className="flex items-center gap-1"><User className="w-3 h-3" /> {meta.author}</span>
            <span className="flex items-center gap-1"><Calendar className="w-3 h-3" /> {meta.date}</span>
            <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {meta.readTime}</span>
          </div>

          {isResearchPaper
            ? <ResearchPaperContent bionic={bionicReading} accessEaseOn={effectiveAccessEaseOn} />
            : <TechArticleContent bionic={bionicReading} accessEaseOn={effectiveAccessEaseOn} />
          }

          <div className="mt-12 pt-6 border-t border-border text-center text-xs text-muted-foreground">
            End of article • {Math.round(readProgress)}% read
          </div>
          <div className="h-20" />
        </article>
      </div>

      {/* Reading ruler with dim overlays */}
      <ReadingRuler
        enabled={rulerEnabled && effectiveAccessEaseOn}
        width={rulerWidth}
        color={rulerColor}
        containerRef={scrollRef}
      />

      <RewardPrompt show={showRewardPrompt && effectiveAccessEaseOn} onClose={() => setShowRewardPrompt(false)} />

      {/* Annotation composer popup */}
      {pendingSelection && annotationMode && (
        <div
          className="absolute z-50 bg-card border border-border rounded-xl shadow-xl p-4 w-72"
          style={{ top: pendingSelection.top, left: Math.max(8, pendingSelection.left) }}
        >
          <p className="text-xs font-semibold text-foreground mb-1">Add note</p>
          <p className="text-[10px] text-muted-foreground italic mb-2 line-clamp-2">
            "{pendingSelection.text.slice(0, 80)}{pendingSelection.text.length > 80 ? "…" : ""}"
          </p>
          <textarea
            className="w-full text-xs border border-border rounded-lg px-2 py-1.5 resize-none focus:outline-none focus:ring-1 focus:ring-[#0747a1] mb-2 bg-background"
            rows={3}
            placeholder="What did you want to remember?"
            value={annotationNote}
            onChange={e => setAnnotationNote(e.target.value)}
            autoFocus
          />
          <div className="flex gap-2">
            <button
              onClick={() => setPendingSelection(null)}
              className="flex-1 py-1.5 rounded-lg border border-border text-xs text-muted-foreground hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (!annotationNote.trim()) return;
                setAnnotations(prev => [...prev, {
                  id: Date.now().toString(),
                  quote: pendingSelection.text,
                  note: annotationNote.trim(),
                  anchorId: pendingSelection.anchorId,
                }]);
                setPendingSelection(null);
                setAnnotationNote("");
              }}
              className="flex-1 py-1.5 rounded-lg bg-[#0747a1] text-white text-xs font-medium hover:bg-[#90cbf9] hover:text-[#0747a1] transition-colors"
            >
              Save note
            </button>
          </div>
        </div>
      )}

      {/* Annotations panel */}
      {showAnnotationPanel && (
        <div className="absolute right-3 top-16 z-40 w-64 bg-card border border-border rounded-xl shadow-xl overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-border">
            <p className="text-xs font-semibold text-foreground">Notes ({annotations.length})</p>
            <button onClick={() => setShowAnnotationPanel(false)} className="text-muted-foreground hover:text-foreground text-xs">✕</button>
          </div>
          {annotations.length === 0 ? (
            <p className="text-xs text-muted-foreground p-3 leading-relaxed">
              Select text in the article then click Annotate to add a note.
            </p>
          ) : (
            <div className="max-h-64 overflow-y-auto divide-y divide-border">
              {annotations.map(a => (
                <div key={a.id} className="p-3">
                  <button
                    onClick={() => {
                      if (!a.anchorId) return;
                      const el = document.getElementById(a.anchorId);
                      if (!el || !scrollRef.current) return;
                      const containerRect = scrollRef.current.getBoundingClientRect();
                      const elRect = el.getBoundingClientRect();
                      // elRect.top is relative to viewport, containerRect.top is also relative to viewport
                      // so the difference gives position relative to the visible part of the container
                      // add current scrollTop to get the absolute scroll target
                      const targetScroll = scrollRef.current.scrollTop + (elRect.top - containerRect.top) - 120;
                      scrollRef.current.scrollTo({ top: targetScroll, behavior: "smooth" });
                      el.style.outline = "2px solid #0747a1";
                      el.style.borderRadius = "2px";
                      setTimeout(() => {
                        el.style.outline = "";
                        el.style.borderRadius = "";
                      }, 1500);
                    }}
                    className="text-[10px] text-[#0747a1] italic mb-1 line-clamp-2 text-left hover:underline w-full"
                  >
                    "{a.quote.slice(0, 60)}{a.quote.length > 60 ? "…" : ""}"
                  </button>
                  <p className="text-xs text-foreground mb-1.5">{a.note}</p>
                  <button
                    onClick={() => {
                      if (a.anchorId) {
                        const el = document.getElementById(a.anchorId);
                        if (el) {
                          el.replaceWith(document.createTextNode(el.textContent ?? ""));
                        }
                      }
                      setAnnotations(prev => prev.filter(x => x.id !== a.id));
                    }}
                    className="text-[10px] text-red-400 hover:text-red-600 transition-colors"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!effectiveAccessEaseOn && <EmailSubscribePopup />}
      {effectiveAccessEaseOn && <MinimizedAdBlock />}
    </div>
  );
};

export default ArticlePage;