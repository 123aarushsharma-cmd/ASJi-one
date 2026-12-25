import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { motion } from "motion/react";
import { ShieldCheck } from "lucide-react";
import { ASJiBrandLockup } from "./ASJiBrandLockup";
import { ScrollProgressHairline } from "./MotionPrimitives";

interface NavItem {
  to: "/" | "/atlas" | "/politech" | "/coreintegra" | "/adr" | "/pricing";
  label: string;
}

const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { to: "/", label: "Scanner" },
  { to: "/atlas", label: "Laws Atlas" },
  { to: "/politech", label: "PoliTech" },
  { to: "/coreintegra", label: "CoreIntegra" },
  { to: "/adr", label: "ADR Suite" },
  { to: "/pricing", label: "Pricing" },
];

function isRouteActive(pathname: string, to: string): boolean {
  if (to === "/") return pathname === "/";
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function TopNavbar() {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const aboutActive = isRouteActive(location.pathname, "/about");

  return (
    <header
      className={`asji-top-navbar fixed top-0 inset-x-0 z-50 w-full transition-all duration-300 print:hidden ${
        scrolled
          ? "bg-[#080B13]/68 border-b border-[#C59B27]/32 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_32px_-14px_rgba(0,0,0,0.88)]"
          : "bg-[#080B13]/42 border-b border-white/[0.09] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
      }`}
      style={{
        backdropFilter: "blur(24px) saturate(180%)",
        WebkitBackdropFilter: "blur(24px) saturate(180%)",
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"
      />

      <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-6 lg:px-10">
        {/* Brand + Live Shield Indicator */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link
            to="/"
            className="flex shrink-0 items-center whitespace-nowrap rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB842]"
            aria-label="ASJi One — Home"
          >
            <ASJiBrandLockup size="navbar" idSuffix="navbar_logo" />
          </Link>

          <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[10px] font-medium text-[#34D399] whitespace-nowrap">
            <ShieldCheck className="h-3 w-3 shrink-0" />
            <span>Live Shield</span>
          </span>
        </div>

        {/* Tablet & Desktop Primary Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-0.5 lg:gap-1.5 xl:gap-2"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const active = isRouteActive(location.pathname, item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative inline-flex min-h-[36px] items-center rounded-md px-2 lg:px-2.5 text-[12px] lg:text-[13px] font-sans font-medium whitespace-nowrap transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB842] ${
                  active
                    ? "text-[#FAF8F5] bg-white/[0.06]"
                    : "text-zinc-300 hover:text-[#FAF8F5] hover:bg-white/[0.04]"
                }`}
              >
                <span>{item.label}</span>
                {active && (
                  <motion.span
                    layoutId="topNavUnderline"
                    transition={{ type: "spring", stiffness: 500, damping: 38 }}
                    className="absolute inset-x-2 bottom-0.5 h-[2px] rounded-full bg-gradient-to-r from-[#C59B27] via-[#DFB842] to-[#C59B27]"
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Control (About link across all viewports; no three-lines hamburger menu) */}
        <div className="flex shrink-0 items-center">
          <Link
            to="/about"
            className={`inline-flex h-8 items-center rounded-lg border px-3 text-[12px] font-sans font-medium whitespace-nowrap transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFB842] ${
              aboutActive
                ? "border-[#DFB842]/70 bg-[#C59B27]/18 text-[#FAF8F5]"
                : "border-[#C59B27]/26 bg-white/[0.04] text-zinc-200 hover:border-[#DFB842]/55 hover:text-[#DFB842]"
            }`}
          >
            <span>About</span>
          </Link>
        </div>
      </div>

      {/* Scroll-linked razor-thin gold progress hairline */}
      <ScrollProgressHairline />
    </header>
  );
}
