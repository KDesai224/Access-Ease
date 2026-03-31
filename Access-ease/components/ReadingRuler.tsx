"use client";

import { useEffect, useState } from "react";

interface ReadingRulerProps {
  enabled: boolean;
  width: number;
  color: string;
  containerRef?: React.RefObject<HTMLDivElement | null>;
}

export default function ReadingRuler({ enabled, width, color, containerRef }: ReadingRulerProps) {
  const [mouseY, setMouseY] = useState<number | null>(null);

  useEffect(() => {
    if (!enabled) { setMouseY(null); return; }
    const container = containerRef?.current;
    if (!container) return;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const y = e.clientY - rect.top;
      if (y >= 0 && y <= rect.height) setMouseY(y);
    };

    container.addEventListener("mousemove", handleMouseMove);
    return () => container.removeEventListener("mousemove", handleMouseMove);
  }, [enabled, containerRef]);

  if (!enabled || mouseY === null) return null;

  const rulerHeight = Math.max(24, width * 0.4);
  const rulerTop = mouseY - rulerHeight / 2;

  return (
    <>
      {/* Dim above */}
      <div
        className="absolute inset-x-0 top-0 bg-black/20 pointer-events-none"
        style={{ height: Math.max(0, rulerTop), zIndex: 35 }}
      />
      {/* Ruler */}
      <div
        className="absolute inset-x-0 pointer-events-none"
        style={{
          top: rulerTop,
          height: rulerHeight,
          background: color,
          opacity: 0.2,
          borderTop: `3px solid ${color}`,
          borderBottom: `3px solid ${color}`,
          zIndex: 36,
        }}
      />
      {/* Dim below */}
      <div
        className="absolute inset-x-0 bg-black/20 pointer-events-none"
        style={{ top: rulerTop + rulerHeight, bottom: 0, zIndex: 35 }}
      />
    </>
  );
}