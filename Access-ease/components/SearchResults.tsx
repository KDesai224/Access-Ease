"use client";

import { cn } from "@/lib/utils";
import { SearchResult } from "@/types/browser";

interface SearchResultsProps {
  results: SearchResult[];
  query: string;
  accessEaseOn: boolean;
  onResultClick: (result: SearchResult, index: number) => void;
}

const SearchResults = ({ results, query, accessEaseOn, onResultClick }: SearchResultsProps) => {
  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-2xl mx-auto">
        <p className="text-xs text-muted-foreground mb-4">
          About {Math.floor(Math.random() * 900000 + 100000).toLocaleString()} results
        </p>

        <div className="space-y-6">
          {results.map((result, index) => {
            const isDistraction = result.isDistraction;
            const shouldBlur = accessEaseOn && isDistraction;
            const isTopResult = accessEaseOn && index < 2 && !isDistraction;

            return (
              <div
                key={index}
                onClick={() => onResultClick(result, index)}
                className={cn(
                  "group cursor-pointer rounded-lg p-3 transition-all",
                  shouldBlur && "blur-[2px] opacity-40 hover:blur-none hover:opacity-100",
                  isTopResult && "bg-teal-600/5 border border-teal-600/20 shadow-sm"
                )}
              >
                <div className="flex items-start gap-3">
                  {isTopResult && (
                    <div className="mt-1 w-5 h-5 rounded-full bg-teal-600/20 flex items-center justify-center flex-shrink-0">
                      <span className="text-teal-600 text-xs font-bold">{index + 1}</span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground mb-0.5 truncate">{result.url}</p>
                    <h3 className="text-primary font-medium text-sm group-hover:underline mb-1">
                      {result.title}
                    </h3>
                    <p className="text-xs text-muted-foreground line-clamp-2">{result.description}</p>
                  </div>
                </div>
                {shouldBlur && (
                  <div className="mt-2 text-[10px] text-muted-foreground italic">
                    Potentially distracting content
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {accessEaseOn && (
          <div className="mt-8 p-4 bg-teal-600/5 border border-teal-600/20 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-4 h-4 rounded bg-teal-600 flex items-center justify-center">
                <span className="text-white text-[7px] font-black">AE</span>
              </div>
              <span className="text-xs font-semibold text-teal-600">Focus Mode Active</span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Top relevant results are highlighted. Potentially distracting content is blurred but
              still accessible.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default SearchResults;
