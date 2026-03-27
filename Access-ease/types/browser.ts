export interface Tab {
  id: string;
  title: string;
  url: string;
  isActive: boolean;
  isHidden: boolean;
  contentType: "newtab" | "search" | "article" | "youtube" | "dynamic-site";
  contentId?: string;
}

export interface SearchResult {
  title: string;
  url: string;
  description: string;
  isDistraction?: boolean;
}

export interface Bookmark {
  title: string;
  url: string;
}

export const BOOKMARKS: Bookmark[] = [
  { title: "Gmail", url: "mail.google.com" },
  { title: "Calendar", url: "calendar.google.com" },
  { title: "Drive", url: "drive.google.com" },
  { title: "Docs", url: "docs.google.com" },
  { title: "GitHub", url: "github.com" },
  { title: "Notion", url: "notion.so" },
];

export const BLOCKED_KEYWORDS = [
  "twitter",
  "x.com",
  "facebook",
  "instagram",
  "tiktok",
  "reddit",
  "amazon",
  "ebay",
  "shopping",
  "social media",
];

export const SEARCH_RESULTS_MAP: Record<string, SearchResult[]> = {
  "tech article": [
    {
      title: "The State of AI in 2025: What's Changed and What's Next",
      url: "techcrunch.com/ai-landscape-2025",
      description: "A comprehensive look at how artificial intelligence has evolved over the past year...",
    },
    {
      title: "WebAssembly Beyond the Browser: A Deep Dive",
      url: "dev.to/wasm-deep-dive",
      description: "Exploring how WASM is revolutionizing server-side computing and edge deployments...",
    },
    {
      title: "10 Must-Have VS Code Extensions for 2025",
      url: "medium.com/vscode-extensions-2025",
      description: "Boost your productivity with these essential developer tools...",
      isDistraction: true,
    },
    {
      title: "Why Rust is Taking Over Systems Programming",
      url: "blog.rust-lang.org/adoption-2025",
      description: "Memory safety without garbage collection is winning hearts and codebases...",
      isDistraction: true,
    },
  ],
  "videos on machine learning": [
    {
      title: "But what is a neural network? | Deep learning chapter 1",
      url: "youtube.com/watch?v=aircAruvnKk",
      description: "3Blue1Brown • 14M views • An intuitive visual explanation of neural networks...",
    },
    {
      title: "Machine Learning for Everybody – Full Course",
      url: "youtube.com/watch?v=i_LwzRVP7bg",
      description: "freeCodeCamp • 2.1M views • Complete beginner-friendly course...",
    },
    {
      title: "TOP 10 AI Tools You NEED in 2025!!",
      url: "youtube.com/watch?v=clickbait123",
      description: "TechInfluencer • 5.2M views • THE ULTIMATE AI TOOLKIT REVEALED!!!",
      isDistraction: true,
    },
    {
      title: "I Tried Every AI Tool So You Don't Have To",
      url: "youtube.com/watch?v=clickbait456",
      description: "ProductivityGuru • 3.8M views • YOU WON'T BELIEVE #7!!!",
      isDistraction: true,
    },
  ],
  apple: [
    {
      title: "Apple - iPhone 16 Pro",
      url: "apple.com/iphone-16-pro",
      description: "The ultimate iPhone. Featuring the A18 Pro chip, 48MP camera system...",
    },
    {
      title: "iPhone 16 Pro Review: Is It Worth the Upgrade?",
      url: "theverge.com/iphone-16-pro-review",
      description: "Our comprehensive review of Apple's latest flagship smartphone...",
    },
    {
      title: "BEST iPhone Deals RIGHT NOW!! 🔥",
      url: "techdeals.com/iphone-deals",
      description: "SAVE $500 TODAY!! Limited time offer you can't miss!!",
      isDistraction: true,
    },
  ],
};

export const DEFAULT_RESULTS: SearchResult[] = [
  {
    title: "Wikipedia - The Free Encyclopedia",
    url: "wikipedia.org",
    description: "The free encyclopedia that anyone can edit...",
  },
  {
    title: "Google Scholar",
    url: "scholar.google.com",
    description: "Search across a wide variety of scholarly literature...",
  },
];

export function getFavicon(url: string, contentType: Tab["contentType"]): string {
  if (contentType === "youtube") return "▶️";
  if (contentType === "article") return "📄";
  if (contentType === "dynamic-site") return "🌐";
  if (contentType === "search") return "🔍";
  if (url.includes("google")) return "🔍";
  if (url.includes("youtube")) return "▶️";
  if (url.includes("apple")) return "🍎";
  return "📄";
}

export function getContentLabel(contentType: Tab["contentType"]): string {
  switch (contentType) {
    case "youtube":
      return "Video";
    case "article":
      return "Article";
    case "dynamic-site":
      return "Website";
    case "search":
      return "Search";
    default:
      return "New Tab";
  }
}
