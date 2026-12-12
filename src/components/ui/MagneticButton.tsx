"use client";

import Link from "next/link";
import { ReactNode, useRef, useState } from "react";
import { useReducedMotion } from "@/lib/useReducedMotion";

interface MagneticButtonProps {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost";
  className?: string;
  ariaLabel?: string;
  type?: "button" | "submit" | "reset";
}

export function MagneticButton({
  children,
  href,
  onClick,
  variant = "primary",
  className = "",
  ariaLabel,
  type = "button",
}: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const reducedMotion = useReducedMotion();

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const relX = e.clientX - (rect.left + rect.width / 2);
    const relY = e.clientY - (rect.top + rect.height / 2);
    setOffset({ x: relX * 0.14, y: relY * 0.18 });
  };

  const handleMouseLeave = () => {
    setOffset({ x: 0, y: 0 });
  };

  const baseStyles =
    "relative inline-flex items-center justify-center gap-2.5 px-6 py-3.5 font-mono text-xs font-medium uppercase tracking-[0.12em] transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]";

  const variants = {
    primary:
      "bg-[#22D3EE] text-[#070B14] border border-[#22D3EE] hover:bg-[#38E1FA]",
    secondary:
      "bg-[#101827] text-[#F1F5F9] border border-[#F1F5F9]/20 hover:border-[#22D3EE] hover:text-[#22D3EE]",
    ghost:
      "bg-transparent text-[#94A3B8] hover:text-[#F1F5F9] border border-transparent hover:border-[#F1F5F9]/15",
  };

  const style = reducedMotion
    ? undefined
    : {
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition:
          offset.x === 0 && offset.y === 0
            ? "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)"
            : "transform 0.12s ease-out",
      };

  const content = (
    <span className={`${baseStyles} ${variants[variant]} ${className}`}>
      {children}
    </span>
  );

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={style}
      className="inline-block"
    >
      {href ? (
        <Link href={href} aria-label={ariaLabel} className="inline-block">
          {content}
        </Link>
      ) : (
        <button
          type={type}
          onClick={onClick}
          aria-label={ariaLabel}
          className="inline-block cursor-pointer"
        >
          {content}
        </button>
      )}
    </div>
  );
}
