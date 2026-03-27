"use client";

import { useEffect, useState } from "react";

interface ReadingRulerProps {
  enabled: boolean;
  width: number;
  color: string;
}

export default function ReadingRuler({
  enabled,
  width,
  color,
}: ReadingRulerProps) {
  const [mouseY, setMouseY] = useState(0);

  useEffect(() => {
    if (!enabled) return;

    const handleMouseMove = (e: MouseEvent) => {
      setMouseY(e.clientY);
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [enabled]);

  if (!enabled) return null;

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 h-8 pointer-events-none z-40 transition-all duration-75 ease-out"
      style={{
        top: mouseY - 16,
        width: `${width}%`,
        background: `linear-gradient(to bottom, transparent, ${color}20, transparent)`,
        borderTop: `2px solid ${color}50`,
        borderBottom: `2px solid ${color}50`,
      }}
    />
  );
}
