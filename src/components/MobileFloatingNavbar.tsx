import { Link, useLocation } from "@tanstack/react-router";
import { motion } from "motion/react";
import { Radar, Globe, Scale, Layers, Gavel, Crown } from "lucide-react";

const DOCK_ITEMS: readonly {
  to: "/" | "/atlas" | "/politech" | "/coreintegra" | "/adr" | "/pricing";
  label: string;
  icon: typeof Radar;
}[] = [
  { to: "/", label: "Scan", icon: Radar },
  { to: "/atlas", label: "Atlas", icon: Globe },
  { to: "/politech", label: "PoliTech", icon: Scale },
  { to: "/coreintegra", label: "Core", icon: Layers },
  { to: "/adr", label: "ADR", icon: Gavel },
  { to: "/pricing", label: "Pricing", icon: Crown },
];

export function MobileFloatingNavbar() {
  const location = useLocation();

  if (location.pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <div
      style={{
        bottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
      }}
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-3 md:hidden print:hidden"
    >
      <motion.nav
        aria-label="Mobile quick navigation"
        initial={{ opacity: 0, y: 26, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 360, damping: 28, mass: 0.85 }}
        style={{
          background:
            "linear-gradient(155deg, rgba(30, 39, 60, 0.50) 0%, rgba(12, 16, 28, 0.42) 55%, rgba(22, 29, 46, 0.48) 100%)",
          backdropFilter: "blur(28px) saturate(190%)",
          WebkitBackdropFilter: "blur(28px) saturate(190%)",
          boxShadow:
            "inset 0 1px 0 0 rgba(255, 255, 255, 0.2), inset 0 -1px 0 0 rgba(223, 184, 66, 0.14), 0 14px 36px -6px rgba(0, 0, 0, 0.88), 0 0 24px -8px rgba(197, 155, 39, 0.28)",
        }}
        className="pointer-events-auto relative inline-flex w-fit max-w-full items-center gap-0.5 overflow-hidden rounded-[22px] border border-white/[0.15] p-1"
      >
        {/* Top optical glass highlight hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-[#DFB842]/65 to-transparent"
        />

        {/* Subtle ambient sheen sweep on mount */}
        <motion.div
          aria-hidden="true"
          initial={{ x: "-120%", opacity: 0.55 }}
          animate={{ x: "220%", opacity: 0 }}
          transition={{ duration: 1.4, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/15 to-transparent"
        />

        {DOCK_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.to === "/"
              ? location.pathname === "/"
              : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);

          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={isActive ? "page" : undefined}
              className="relative flex min-h-[44px] min-w-[44px] flex-col items-center justify-center rounded-[16px] px-2 sm:px-2.5 py-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#DFB842]"
            >
              {isActive && (
                <motion.span
                  layoutId="mobileDockActivePill"
                  transition={{ type: "spring", stiffness: 520, damping: 34, mass: 0.7 }}
                  className="absolute inset-0 rounded-[16px] border border-[#DFB842]/50 bg-gradient-to-b from-[#DFB842]/24 via-[#C59B27]/14 to-[#C59B27]/08 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_14px_-2px_rgba(223,184,66,0.3)]"
                />
              )}

              {isActive && (
                <motion.span
                  layoutId="mobileDockActiveBar"
                  transition={{ type: "spring", stiffness: 540, damping: 35 }}
                  className="absolute top-0.5 h-[2px] w-4 rounded-full bg-[#DFB842] shadow-[0_0_8px_rgba(223,184,66,0.85)]"
                />
              )}

              <motion.span
                whileTap={{ scale: 0.86 }}
                whileHover={{ y: -1 }}
                animate={{
                  y: isActive ? -1 : 0,
                  scale: isActive ? 1.08 : 0.96,
                }}
                transition={{ type: "spring", stiffness: 460, damping: 26 }}
                className="relative z-10 flex flex-col items-center justify-center gap-0.5"
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 transition-colors duration-200 ${
                    isActive ? "text-[#DFB842]" : "text-zinc-300"
                  }`}
                />
                <span
                  className={`text-[9px] font-sans font-medium leading-none tracking-tight transition-colors duration-200 ${
                    isActive ? "text-[#FAF8F5] font-semibold" : "text-zinc-400"
                  }`}
                >
                  {item.label}
                </span>
              </motion.span>
            </Link>
          );
        })}
      </motion.nav>
    </div>
  );
}
