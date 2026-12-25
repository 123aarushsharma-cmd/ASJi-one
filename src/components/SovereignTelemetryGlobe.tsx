import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ASJiVectorLogo } from "./ASJiVectorLogo";

const JURISDICTION_NODES = [
  { code: "IN", label: "India DPDP 2023", angle: 0, ring: "outer" },
  { code: "EU", label: "EU GDPR", angle: 24, ring: "inner" },
  { code: "UK", label: "UK DUAA 2026", angle: 48, ring: "outer" },
  { code: "US", label: "USA CPRA", angle: 72, ring: "inner" },
  { code: "AE", label: "UAE PDPL", angle: 96, ring: "outer" },
  { code: "SA", label: "KSA PDPL", angle: 120, ring: "inner" },
  { code: "SG", label: "Singapore PDPA", angle: 144, ring: "outer" },
  { code: "BR", label: "Brazil LGPD", angle: 168, ring: "inner" },
  { code: "CA", label: "Canada PIPEDA", angle: 192, ring: "outer" },
  { code: "AU", label: "Australia Privacy Act", angle: 216, ring: "inner" },
  { code: "JP", label: "Japan APPI", angle: 240, ring: "outer" },
  { code: "KR", label: "South Korea PIPA", angle: 264, ring: "inner" },
  { code: "CH", label: "Switzerland FADP", angle: 288, ring: "outer" },
  { code: "ZA", label: "South Africa POPIA", angle: 312, ring: "inner" },
  { code: "NG", label: "Nigeria NDPA 2023", angle: 336, ring: "outer" },
] as const;

export function SovereignTelemetryGlobe() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    const stage = stageRef.current;
    if (!container || !stage) return;

    const clientX = e.clientX;
    const clientY = e.clientY;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }

    rafRef.current = requestAnimationFrame(() => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (clientX - rect.left) / rect.width - 0.5;
      const ny = (clientY - rect.top) / rect.height - 0.5;
      stage.style.setProperty("--globe-rx", `${(-ny * 14).toFixed(2)}deg`);
      stage.style.setProperty("--globe-ry", `${(nx * 14).toFixed(2)}deg`);
      rafRef.current = null;
    });
  };

  const handleMouseLeave = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (stageRef.current) {
      stageRef.current.style.setProperty("--globe-rx", "0deg");
      stageRef.current.style.setProperty("--globe-ry", "0deg");
    }
    setHoveredNode(null);
  };

  const activeNode = JURISDICTION_NODES.find((n) => n.code === hoveredNode);

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative mx-auto flex h-44 w-44 sm:h-52 sm:w-52 items-center justify-center select-none mb-4"
      style={{ perspective: "900px" }}
    >
      {/* 3D Tilted Orbital Stage (GPU-composited via CSS vars, 0 React re-renders on pointer move) */}
      <div
        ref={stageRef}
        className="relative h-full w-full flex items-center justify-center transition-transform duration-200 ease-out will-change-transform"
        style={{
          transformStyle: "preserve-3d",
          transform: "rotateX(var(--globe-rx, 0deg)) rotateY(var(--globe-ry, 0deg)) translateZ(0)",
        }}
      >
        {/* Ambient Golden Core Glow Behind Crest */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 rounded-full bg-radial from-[#C9A227]/20 via-[#C9A227]/5 to-transparent blur-xl"
        />

        {/* Layer 1: Slowly Precessing Tilted Elliptical Meridian Orbits */}
        <svg
          viewBox="0 0 260 260"
          className="absolute inset-0 h-full w-full pointer-events-none will-change-transform"
          style={{ animation: "spin-slow 32s linear infinite", backfaceVisibility: "hidden" }}
          aria-hidden="true"
        >
          <ellipse
            cx="130"
            cy="130"
            rx="112"
            ry="44"
            fill="none"
            stroke="#475569"
            strokeWidth="1"
            strokeDasharray="3 4"
            transform="rotate(-24 130 130)"
            opacity="0.72"
          />
          <ellipse
            cx="130"
            cy="130"
            rx="112"
            ry="44"
            fill="none"
            stroke="#C9A227"
            strokeWidth="0.9"
            strokeDasharray="2 5"
            transform="rotate(26 130 130)"
            opacity="0.55"
          />
          <ellipse
            cx="130"
            cy="130"
            rx="48"
            ry="112"
            fill="none"
            stroke="#334155"
            strokeWidth="1"
            opacity="0.85"
          />
        </svg>

        {/* Layer 2: Briskly Rotating Outer Gold Ring with Glowing Jurisdiction Nodes */}
        <svg
          viewBox="0 0 260 260"
          className="absolute inset-0 h-full w-full will-change-transform"
          style={{ animation: "spin-slow 18s linear infinite", backfaceVisibility: "hidden" }}
        >
          <circle
            cx="130"
            cy="130"
            r="116"
            fill="none"
            stroke="#C9A227"
            strokeWidth="1.15"
            strokeDasharray="4 6"
            opacity="0.62"
          />
          {JURISDICTION_NODES.filter((n) => n.ring === "outer").map((node) => {
            const rad = (node.angle * Math.PI) / 180;
            const cx = Number((130 + 116 * Math.cos(rad)).toFixed(2));
            const cy = Number((130 + 116 * Math.sin(rad)).toFixed(2));
            const isHovered = hoveredNode === node.code;
            return (
              <g
                key={node.code}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredNode(node.code)}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 8 : 5.5}
                  fill="#DFB842"
                  opacity={isHovered ? 0.45 : 0.25}
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 3.8 : 2.8}
                  fill={isHovered ? "#FAF8F5" : "#DFB842"}
                />
              </g>
            );
          })}
        </svg>

        {/* Layer 3: Counter-Rotating Inner Slate/Emerald Telemetry Ring */}
        <svg
          viewBox="0 0 260 260"
          className="absolute inset-0 h-full w-full will-change-transform"
          style={{ animation: "spin-reverse 13s linear infinite", backfaceVisibility: "hidden" }}
        >
          <circle
            cx="130"
            cy="130"
            r="84"
            fill="none"
            stroke="#64748B"
            strokeWidth="1.1"
            strokeDasharray="10 6"
            opacity="0.65"
          />
          {JURISDICTION_NODES.filter((n) => n.ring === "inner").map((node) => {
            const rad = (node.angle * Math.PI) / 180;
            const cx = Number((130 + 84 * Math.cos(rad)).toFixed(2));
            const cy = Number((130 + 84 * Math.sin(rad)).toFixed(2));
            const isHovered = hoveredNode === node.code;
            return (
              <g
                key={node.code}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredNode(node.code)}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 6.5 : 4.5}
                  fill="#10B981"
                  opacity={isHovered ? 0.45 : 0.26}
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 3.2 : 2.2}
                  fill={isHovered ? "#34D399" : "#A7F3D0"}
                />
              </g>
            );
          })}
        </svg>

        {/* Centered Enhanced ASJi Monogram Crest Emblem */}
        <div
          className="relative z-10 h-24 w-24 sm:h-28 sm:w-28 flex items-center justify-center rounded-2xl bg-[#0D0E11] p-1 border border-[#C9A227]/65 shadow-[0_0_32px_-8px_rgba(201,162,39,0.5)] overflow-hidden"
          style={{ transform: "translateZ(20px)" }}
        >
          <ASJiVectorLogo idSuffix="hero_emblem" className="h-full w-full" />
        </div>
      </div>

      {/* Smooth Hover Readout for Jurisdiction Nodes */}
      <AnimatePresence>
        {activeNode && (
          <motion.div
            key={activeNode.code}
            initial={{ opacity: 0, y: 4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
            className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded border border-[#C9A227]/40 bg-[#0D0E11]/95 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#C9A227] z-20 will-change-transform"
          >
            [{activeNode.code}] {activeNode.label}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
