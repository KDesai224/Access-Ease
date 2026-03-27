import BrowserMockup from "@/components/BrowserMockup";

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-900 py-8 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center shadow-lg">
              <span className="text-white text-sm font-black">AE</span>
            </div>
            <h1 className="text-3xl font-bold text-foreground">Access-Ease</h1>
          </div>
          <p className="text-muted-foreground max-w-xl mx-auto">
            A browser extension that transforms cluttered webpages into low-distraction experiences,
            designed for ADHD users who need help staying focused.
          </p>
        </div>

        {/* Browser Mockup */}
        <BrowserMockup />

        {/* Footer */}
        <div className="mt-8 text-center text-xs text-muted-foreground">
          <p>
            Try searching for "Tech article", "Videos on machine learning", or "Apple" to see
            different features in action.
          </p>
        </div>
      </div>
    </div>
  );
}
