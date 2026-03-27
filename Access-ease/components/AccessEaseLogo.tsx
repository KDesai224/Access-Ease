"use client";

import { cn } from "@/lib/utils";

interface AccessEaseLogoProps {
  size?: "sm" | "md" | "lg";
  active?: boolean;
  className?: string;
}

const AccessEaseLogo = ({ size = "md", active = false, className }: AccessEaseLogoProps) => {
  const sizeClasses = {
    sm: "w-5 h-5 text-[6px]",
    md: "w-7 h-7 text-[8px]",
    lg: "w-10 h-10 text-[11px]",
  };

  return (
    <div
      className={cn(
        "rounded-lg flex items-center justify-center font-black transition-all",
        sizeClasses[size],
        active
          ? "bg-teal-600 text-white shadow-[0_0_10px_rgba(20,184,166,0.5)]"
          : "bg-muted text-muted-foreground",
        className
      )}
    >
      AE
    </div>
  );
};

export default AccessEaseLogo;
