"use client";

import { useEffect } from "react";
import { Award } from "lucide-react";

interface ConfettiRewardProps {
  show: boolean;
  onClose: () => void;
}

const COLORS = [
  "hsl(145, 63%, 42%)",
  "hsl(217, 89%, 51%)",
  "hsl(45, 90%, 50%)",
  "hsl(0, 84%, 60%)",
  "hsl(280, 70%, 55%)",
  "hsl(170, 60%, 45%)",
];

const ConfettiReward = ({ show, onClose }: ConfettiRewardProps) => {
  useEffect(() => {
    if (show) {
      const timer = setTimeout(onClose, 3000);
      return () => clearTimeout(timer);
    }
  }, [show, onClose]);

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      {/* Confetti particles */}
      {Array.from({ length: 60 }).map((_, i) => (
        <div
          key={i}
          className="absolute rounded-sm"
          style={{
            left: `${Math.random() * 100}%`,
            top: `-5%`,
            width: `${4 + Math.random() * 8}px`,
            height: `${4 + Math.random() * 8}px`,
            backgroundColor: COLORS[i % COLORS.length],
            animation: `confetti-fall ${1.5 + Math.random() * 2}s ease-in ${Math.random() * 0.8}s forwards`,
            transform: `rotate(${Math.random() * 360}deg)`,
          }}
        />
      ))}
      {/* Badge */}
      <div
        className="bg-card border-2 border-teal-600 rounded-2xl p-8 shadow-2xl z-10"
        style={{ animation: "scale-in 0.3s ease-out" }}
      >
        <div className="flex flex-col items-center gap-3">
          <div className="w-16 h-16 rounded-full bg-teal-600/20 flex items-center justify-center">
            <Award className="w-8 h-8 text-teal-600" />
          </div>
          <h3 className="text-xl font-bold text-foreground">Reading Complete!</h3>
          <p className="text-sm text-muted-foreground">Great focus! You finished the article.</p>
        </div>
      </div>
    </div>
  );
};

export default ConfettiReward;
