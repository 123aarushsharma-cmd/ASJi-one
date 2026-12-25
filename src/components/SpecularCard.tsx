import React, { useEffect, useRef } from "react";

interface SpecularCardProps {
  as?: "div" | "button";
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  style?: React.CSSProperties;
  ariaPressed?: boolean;
}

/**
 * Tactile 3D Specular Gold Card
 * Batches cursor coordinate writes inside requestAnimationFrame so pointer
 * movement updates CSS variables cleanly at display refresh rate with zero layout thrashing.
 */
export function SpecularCard({
  as = "div",
  children,
  className = "",
  onClick,
  type = "button",
  style,
  ariaPressed,
}: SpecularCardProps) {
  const ref = useRef<HTMLElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${(clientX - rect.left).toFixed(1)}px`);
      el.style.setProperty("--my", `${(clientY - rect.top).toFixed(1)}px`);
      el.style.setProperty("--spotlight-opacity", "1");
      rafRef.current = null;
    });
  };

  const handleMouseLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--spotlight-opacity", "0");
  };

  if (as === "button") {
    return (
      <button
        ref={(node) => {
          ref.current = node;
        }}
        type={type}
        onClick={onClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        aria-pressed={ariaPressed}
        style={style}
        className={`specular-card ${className}`}
      >
        {children}
      </button>
    );
  }

  return (
    <div
      ref={(node) => {
        ref.current = node;
      }}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={style}
      className={`specular-card ${className}`}
    >
      {children}
    </div>
  );
}
