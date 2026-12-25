import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Lock,
  ArrowRight,
  ShieldCheck,
  Layers,
  Gavel,
  Scale,
  Database,
  FileText,
  Mail,
  Phone,
  Globe,
  Clock,
} from "lucide-react";
import { SpecularCard } from "@/components/SpecularCard";
import {
  AnimatedCounter,
  HeroEntrance,
  RevealSection,
  StaggerGrid,
  StaggerItem,
} from "@/components/MotionPrimitives";

interface PricingPageProps {
  onOpenUnlockModal: (tier?: string) => void;
  setActiveTab: (
    tab: "scanner" | "atlas" | "politech" | "coreintegra" | "adr" | "pricing" | "about",
  ) => void;
}

type PricingCategory = "all" | "privacy" | "coreintegra" | "adr" | "politech";

const CATEGORIES: readonly { id: PricingCategory; label: string }[] = [
  { id: "all", label: "All Offerings" },
  { id: "privacy", label: "Privacy & Scanner" },
  { id: "coreintegra", label: "CoreIntegra PRO" },
  { id: "adr", label: "ADR & MSME Desk" },
  { id: "politech", label: "PoliTech" },
];

const COMPARISON_ROWS: readonly {
  capability: string;
  suite: string;
  free: string;
  single: string;
  enterprise: string;
}[] = [
  {
    capability: "Live HTTP Header, TLS & DNS Telemetry Audit",
    suite: "ASJi One Scanner",
    free: "Unlimited",
    single: "Unlimited",
    enterprise: "Unlimited",
  },
  {
    capability: "Pre-Consent Script / Tracker Inspection (GA4, Meta, GTM)",
    suite: "ASJi One Scanner",
    free: "Included",
    single: "Included",
    enterprise: "Included",
  },
  {
    capability: "Client-Side ADR Suite (pdf-lib Bates CLM-001 & PII Redactor)",
    suite: "ASJi ADR Suite",
    free: "Open In-Browser",
    single: "Open In-Browser",
    enterprise: "Open In-Browser",
  },
  {
    capability: "Production Hardening Patches (Nginx, Cloudflare, Express)",
    suite: "Remediation",
    free: "—",
    single: "Included",
    enterprise: "Included",
  },
  {
    capability: "Zero-Cookie Consent Blocker & /.well-known/security.txt",
    suite: "Remediation",
    free: "—",
    single: "Included",
    enterprise: "Included",
  },
  {
    capability: "Statutory Privacy Notice & Grievance Charter (48h SLA)",
    suite: "Legal Pack",
    free: "Preview",
    single: "1 Domain",
    enterprise: "Multi-Domain",
  },
  {
    capability: "15 Global Data Protection Frameworks Coverage",
    suite: "CoreIntegra PRO",
    free: "Read-Only Atlas",
    single: "India DPDP / 1 Law",
    enterprise: "All 15 Laws",
  },
  {
    capability: "PoliTech Election Compliance & Multilingual Voter Notices",
    suite: "PoliTech",
    free: "Preview",
    single: "Add-On",
    enterprise: "Included",
  },
  {
    capability: "Managed CoreIntegra Sprint (7-Day Engineering Delivery)",
    suite: "CoreIntegra PRO",
    free: "—",
    single: "INR 14,999–32,000",
    enterprise: "Custom Scope",
  },
  {
    capability: "Managed ADR E-Bundling & MSME Recovery Audits",
    suite: "ADR Desk",
    free: "Self-Serve Tool",
    single: "Per Case / Contract",
    enterprise: "Retainer Desk",
  },
];

export function PricingPage({ onOpenUnlockModal, setActiveTab }: PricingPageProps) {
  const [category, setCategory] = useState<PricingCategory>("all");

  const showPrivacy = category === "all" || category === "privacy";
  const showCoreIntegra = category === "all" || category === "coreintegra";
  const showAdr = category === "all" || category === "adr";
  const showPoliTech = category === "all" || category === "politech";

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 pt-8 pb-24 md:pb-16 space-y-14">
      {/* Executive Header */}
      <HeroEntrance className="text-center max-w-4xl mx-auto space-y-4">
        <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.22em] text-[#C59B27]">
          Advisory Schedule · Software Licensing · Managed Execution
        </div>
        <h1 className="font-display font-bold tracking-tight text-[#FAF8F5]">
          Software Licensing &amp; Privacy Advisory Schedules
        </h1>
        <p className="text-sm sm:text-base text-zinc-300 font-sans leading-relaxed max-w-3xl mx-auto">
          Unified commercial schedule spanning ASJi One domain diagnostics, CoreIntegra PRO privacy
          engineering, ASJi ADR Suite document tooling, and PoliTech campaign notice workflows by
          ASJi Web and Legal Solution, Jaipur.
        </p>

        {/* Big-4 Metric Strip */}
        <div className="pt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 max-w-4xl mx-auto">
          {[
            { value: 15, suffix: "", label: "Privacy Frameworks" },
            { value: 22, suffix: "", label: "Eighth-Schedule Languages" },
            { value: 6, suffix: "", label: "ADR Statutory Checks" },
            { value: 7, suffix: " Days", label: "Readiness Sprint" },
          ].map((stat) => (
            <div key={stat.label} className="glass-surface px-4 py-4 text-center">
              <div className="font-display text-2xl sm:text-3xl font-bold text-[#DFB842]">
                <AnimatedCounter value={stat.value} suffix={stat.suffix} />
              </div>
              <div className="mt-1 text-[11px] font-mono text-zinc-300">{stat.label}</div>
            </div>
          ))}
        </div>

        {/* Glassy Interactive Category Filter */}
        <div className="pt-4 flex justify-center">
          <div
            role="tablist"
            aria-label="Filter pricing offerings"
            className="inline-flex flex-wrap justify-center items-center gap-1 rounded-full border border-white/[0.1] bg-[#15171C]/85 p-1 backdrop-blur-xl shadow-lg"
          >
            {CATEGORIES.map((tab) => {
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(tab.id)}
                  className={`relative rounded-full px-3.5 py-1.5 text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active ? "text-[#0D0E11] font-semibold" : "text-zinc-400 hover:text-[#FAF8F5]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="pricingFilterPill"
                      transition={{ type: "spring", stiffness: 500, damping: 36, mass: 0.6 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-b from-[#E9C963] to-[#C9A227]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </HeroEntrance>

      <AnimatePresence mode="wait">
        <motion.div
          key={category}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-14"
        >
          {/* 1. CORE PLATFORM LICENSING SUITES */}
          {(showPrivacy || showPoliTech) && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-white/[0.08] pb-4">
                <div>
                  <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-[#C9A227]">
                    01. Platform Licensing Suites
                  </div>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#FAF8F5]">
                    Self-Serve Audits &amp; Turnkey Domain Remediation
                  </h2>
                </div>
                <p className="text-xs font-mono text-zinc-400">
                  Direct UPI / IMPS / NEFT · Institutional GST Invoice
                </p>
              </div>

              <StaggerGrid className="grid gap-6 lg:gap-7 grid-cols-1 md:grid-cols-2 lg:grid-cols-3 items-stretch">
                {/* Tier 1: Free Diagnostic & Open ADR Suite */}
                <StaggerItem className="flex">
                  <SpecularCard className="glass-surface w-full p-7 flex flex-col justify-between hover:border-[#C59B27]/55 shadow-xl">
                    <div className="space-y-5">
                      <div>
                        <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                          Tier 01 · Open Access
                        </span>
                        <h3 className="font-display text-2xl font-bold text-[#FAF8F5] mt-1">
                          Free Diagnostic &amp; Local ADR
                        </h3>
                        <p className="text-xs text-zinc-400 mt-2 font-sans leading-relaxed">
                          For engineering leads, advocates, and MSMEs running live diagnostics and
                          client-side arbitration document tooling.
                        </p>
                      </div>

                      <div className="flex items-baseline gap-1.5 tabular-nums">
                        <span className="font-display text-4xl font-bold text-[#FAF8F5]">₹0</span>
                        <span className="font-mono text-xs text-zinc-400">/ unlimited access</span>
                      </div>

                      <div className="space-y-2.5 pt-4 border-t border-[#262932] font-sans text-xs text-zinc-200">
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                          <span>Live HTTP Header, TLS &amp; DNS Forensics</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                          <span>Third-Party Tracker Detection (GA4 / Meta / GTM)</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                          <span>15-Framework Statutory Exposure Calculator</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                          <span>
                            Full In-Browser ADR Suite (pdf-lib Bates CLM-001, 6-statute checks,
                            MSMED Sec. 16 &amp; DPDP PII Redactor)
                          </span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                          <span>CoreIntegra PRO Interactive Architecture Preview</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-8 pt-5 border-t border-[#262932] flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab("scanner")}
                        className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] py-2.5 text-xs font-mono font-bold uppercase tracking-wider text-[#FAF8F5] hover:border-[#C9A227]/60 transition-colors cursor-pointer"
                      >
                        Launch Free Scanner
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("adr")}
                        className="w-full rounded-lg py-2 text-[11px] font-mono text-[#DFB842] hover:bg-white/[0.03] transition-colors cursor-pointer"
                      >
                        Open Client-Side ADR Suite &rarr;
                      </button>
                    </div>
                  </SpecularCard>
                </StaggerItem>

                {/* Tier 2: Single-Domain Remediation Suite */}
                <StaggerItem className="flex">
                  <SpecularCard className="glass-surface w-full border-[#DFB842]/70 p-7 flex flex-col justify-between relative shadow-[0_24px_60px_-24px_rgba(201,162,39,0.28)]">
                    <div className="space-y-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] uppercase tracking-wider text-[#DFB842]">
                          Tier 02 · Recommended
                        </span>
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#DFB842]">
                          One-Time Unlock
                        </span>
                      </div>

                      <div>
                        <h3 className="font-display text-2xl font-bold text-[#FAF8F5]">
                          Single-Domain Remediation
                        </h3>
                        <p className="text-xs text-zinc-300 mt-2 font-sans leading-relaxed">
                          Server security header configs, consent-gating scripts, and baseline
                          statutory document templates for one domain.
                        </p>
                      </div>

                      <div className="flex items-baseline gap-1.5 tabular-nums">
                        <span className="font-display text-4xl font-bold text-[#FAF8F5]">
                          ₹37,500
                        </span>
                        <span className="font-mono text-xs text-zinc-400">/ single domain</span>
                      </div>

                      <div className="space-y-2.5 pt-4 border-t border-[#262932] font-sans text-xs text-[#FAF8F5]">
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#DFB842] shrink-0 mt-0.5" />
                          <span>Server Security Patches (Nginx, Cloudflare Workers, Express)</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#DFB842] shrink-0 mt-0.5" />
                          <span>Zero-Cookie Consent Blocker &amp; Withdrawal Script</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#DFB842] shrink-0 mt-0.5" />
                          <span>Tailored Statutory Privacy Notice Draft (DPDP Sec. 5)</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#DFB842] shrink-0 mt-0.5" />
                          <span>Designated Grievance Officer Charter (48h SLA)</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#DFB842] shrink-0 mt-0.5" />
                          <span>Branded PDF Audit Dossier &amp; Compliance Certificate</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#DFB842] shrink-0 mt-0.5" />
                          <span>RFC 9116 /.well-known/security.txt Configuration</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-8 pt-5 border-t border-[#262932]">
                      <button
                        type="button"
                        onClick={() => onOpenUnlockModal("dpdp-india")}
                        className="btn-gold w-full rounded-lg py-3 text-xs font-mono font-bold uppercase tracking-wider cursor-pointer flex items-center justify-center gap-2 shadow-xl"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        <span>Unlock Single-Domain (₹37,500)</span>
                      </button>
                    </div>
                  </SpecularCard>
                </StaggerItem>

                {/* Tier 3: Enterprise & PoliTech Full Bundle */}
                <StaggerItem className="flex md:col-span-2 lg:col-span-1">
                  <SpecularCard className="glass-surface w-full p-7 flex flex-col justify-between hover:border-[#C59B27]/55 shadow-xl">
                    <div className="space-y-5">
                      <div>
                        <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                          Tier 03 · All-Access
                        </span>
                        <h3 className="font-display text-2xl font-bold text-[#FAF8F5] mt-1">
                          Enterprise &amp; PoliTech Bundle
                        </h3>
                        <p className="text-xs text-zinc-400 mt-2 font-sans leading-relaxed">
                          For multi-region organizations and political campaign committees requiring
                          all 15 sovereign frameworks plus electoral compliance tooling.
                        </p>
                      </div>

                      <div className="flex items-baseline gap-1.5 tabular-nums">
                        <span className="font-display text-4xl font-bold text-[#FAF8F5]">
                          ₹59,999
                        </span>
                        <span className="font-mono text-xs text-zinc-400">/ full bundle</span>
                      </div>

                      <div className="space-y-2.5 pt-4 border-t border-[#262932] font-sans text-xs text-zinc-200">
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                          <span>All 15 Global Privacy &amp; Data Protection Frameworks</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                          <span>
                            PoliTech Election Compliance &amp; Voter Notice Pack (6 Languages)
                          </span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                          <span>
                            &ldquo;Paid For By&rdquo; Ad Disclosures &amp; Campaign Vendor NDAs
                          </span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                          <span>CoreIntegra PRO DPIA &amp; DPBI Breach Dossier Exports</span>
                        </div>
                        <div className="flex items-start gap-2.5">
                          <Check className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                          <span>Dedicated Legal-Engineering Desk &amp; Tax-Deductible Invoice</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-8 pt-5 border-t border-[#262932] flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenUnlockModal("full-bundle")}
                        className="w-full rounded-lg border border-[#C9A227]/55 bg-[#0D0E11] py-2.5 text-xs font-mono font-bold uppercase tracking-wider text-[#DFB842] hover:bg-[#C9A227]/12 transition-colors cursor-pointer flex items-center justify-center gap-2"
                      >
                        <span>Unlock Enterprise Bundle</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("politech")}
                        className="w-full rounded-lg py-2 text-[11px] font-mono text-zinc-400 hover:text-[#DFB842] transition-colors cursor-pointer"
                      >
                        Explore PoliTech Suite &rarr;
                      </button>
                    </div>
                  </SpecularCard>
                </StaggerItem>
              </StaggerGrid>
            </section>
          )}

          {/* 2. COREINTEGRA PRO — MANAGED COMPLIANCE & ENGINEERING */}
          {showCoreIntegra && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-white/[0.08] pb-4">
                <div>
                  <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-[#C9A227]">
                    02. CoreIntegra PRO · Managed Implementation
                  </div>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#FAF8F5]">
                    DPDP Act 2023 &amp; 14 Global Frameworks Engineering Scope
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("coreintegra")}
                  className="text-xs font-mono font-semibold text-[#DFB842] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Open CoreIntegra PRO Workbench &rarr;
                </button>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 items-stretch">
                <SpecularCard className="glass-surface p-7 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-2 font-mono text-xs font-bold text-[#DFB842]">
                        <Clock className="h-4 w-4" />
                        <span>7-Day Readiness Sprint</span>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#FAF8F5] tabular-nums">
                        INR 14,999 – 32,000
                      </span>
                    </div>
                    <p className="text-xs font-sans text-zinc-400 leading-relaxed">
                      Rapid engineering hardening and foundational documentation delivery across
                      India DPDP Act, 2023 &amp; DPDP Rules, 2025 plus EU/UK GDPR &amp; DUAA, US
                      CPRA, UAE PDPL, Singapore PDPA, Brazil LGPD, Saudi PDPL, Canada PIPEDA,
                      Australia Privacy Act, Japan APPI, South Korea PIPA, Switzerland FADP, South
                      Africa POPIA, and Nigeria NDPA.
                    </p>
                    <div className="grid sm:grid-cols-2 gap-3 pt-2 text-xs font-sans text-zinc-300">
                      <div className="flex items-start gap-2">
                        <ShieldCheck className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                        <span>HSTS, CSP, X-Frame-Options, Referrer-Policy &amp; security.txt</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <Database className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                        <span>Append-only consent ledger schema &amp; pre-consent gating</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <Layers className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                        <span>RoPA mapping (Web, Mobile, CRM, Voice AI, HRMS, Cloud)</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <FileText className="h-4 w-4 text-[#10B981] shrink-0 mt-0.5" />
                        <span>
                          Sec. 5 &amp; Rule 3 notices (English + Eighth-Schedule languages)
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="pt-4 border-t border-[#262932] flex flex-wrap gap-3">
                    <a
                      href="mailto:hello@asjione.com?subject=7-Day%20CoreIntegra%20Readiness%20Sprint%20Inquiry"
                      className="btn-gold rounded-lg px-4 py-2.5 text-xs font-mono font-bold uppercase tracking-wider inline-flex items-center gap-2"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>Book 7-Day Sprint</span>
                    </a>
                  </div>
                </SpecularCard>

                <SpecularCard className="glass-surface p-7 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-2 font-mono text-xs font-bold text-[#DFB842]">
                        <Globe className="h-4 w-4" />
                        <span>Ongoing Governance Retainer</span>
                      </div>
                      <span className="font-mono text-sm font-bold text-[#FAF8F5] tabular-nums">
                        INR 3,500 – 45,000+/mo
                      </span>
                    </div>
                    <p className="text-xs font-sans text-zinc-400 leading-relaxed">
                      Monthly and multi-month privacy operations, continuous consent withdrawal
                      webhooks, vendor DPA maintenance, and incident response readiness for scaling
                      teams and regulated enterprises.
                    </p>
                    <div className="grid sm:grid-cols-2 gap-3 pt-2 text-xs font-sans text-zinc-300">
                      <div className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-[#DFB842] shrink-0 mt-0.5" />
                        <span>Sec. 6(4) withdrawal suppression webhooks</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-[#DFB842] shrink-0 mt-0.5" />
                        <span>Child (Rule 10) &amp; Guardian (Rule 11) verification flows</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-[#DFB842] shrink-0 mt-0.5" />
                        <span>Processor DPAs (Rule 6(1)(f)) &amp; Sec. 13 grievance SLAs</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-[#DFB842] shrink-0 mt-0.5" />
                        <span>6-Hr CERT-In &amp; 72-Hr DPBI breach response playbooks</span>
                      </div>
                    </div>
                  </div>
                  <div className="pt-4 border-t border-[#262932] flex flex-wrap gap-3">
                    <a
                      href="mailto:hello@asjione.com?subject=Ongoing%20Governance%20Retainer%20Inquiry"
                      className="rounded-lg border border-[#C9A227]/50 bg-[#0D0E11] px-4 py-2.5 text-xs font-mono font-bold uppercase tracking-wider text-[#DFB842] hover:bg-[#C9A227]/12 transition-colors inline-flex items-center gap-2"
                    >
                      <span>Request Retainer Scope</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </SpecularCard>
              </div>
            </section>
          )}

          {/* 3. ASJI ADR SUITE — MANAGED ARBITRATION & MSME DESK */}
          {showAdr && (
            <section className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-white/[0.08] pb-4">
                <div>
                  <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-[#C9A227]">
                    03. ASJi ADR Suite · Managed Desk
                  </div>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#FAF8F5]">
                    Arbitration E-Bundling, MSME Recovery &amp; ODR Retainers
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("adr")}
                  className="text-xs font-mono font-semibold text-[#DFB842] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Open Free Client-Side ADR Workbench &rarr;
                </button>
              </div>

              <StaggerGrid className="grid gap-5 lg:grid-cols-3 items-stretch">
                {[
                  {
                    label: "Arbitration Desk",
                    price: "INR 2,500",
                    unit: "/ case",
                    title: "E-Bundling & Chronology Indexing",
                    desc: "Multi-PDF merging, hyperlinked Master Index, Bates pagination (CLM-001), chronological List of Dates, and Sec. 23(4) / 29A / 34 statutory timeline schedules.",
                    subject: "Arbitration E-Bundling Desk (INR 2,500/case)",
                  },
                  {
                    label: "MSME & Contracts",
                    price: "INR 1,499",
                    unit: "/ contract",
                    title: "Dispute-Clause & MSME Audits",
                    desc: "Statutory review under Arbitration Act Sec. 12(5) & Seventh Schedule, Seat/Venue clarity, Mediation Act 2023 steps, and MSMED Sec. 15/16/18/19 (45-day cap, 3x RBI rate, 75% pre-deposit) structuring.",
                    subject: "Dispute-Clause & MSME Recovery Audit (INR 1,499/contract)",
                  },
                  {
                    label: "Institutional ODR",
                    price: "INR 15,000",
                    unit: "/ month",
                    title: "ODR Intake & PII Redaction Retainer",
                    desc: "Automated DPDP Sec. 8(5) identifier masking (Aadhaar, PAN, IFSC, bank accounts) and Sec. 19 Mediated Settlement Agreement drafting for institutional desks.",
                    subject: "ODR Intake & DPDP Redaction Retainer (INR 15,000/month)",
                  },
                ].map((item) => (
                  <StaggerItem key={item.title} className="flex">
                    <SpecularCard className="glass-surface w-full p-6 flex flex-col justify-between space-y-5 hover:border-[#C59B27]/55">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#DFB842]">
                            <Gavel className="h-3.5 w-3.5" />
                            <span>{item.label}</span>
                          </span>
                          <span className="font-mono text-xs text-zinc-400 tabular-nums">
                            <strong className="text-[#FAF8F5]">{item.price}</strong> {item.unit}
                          </span>
                        </div>
                        <h3 className="font-display text-xl font-bold text-[#FAF8F5]">
                          {item.title}
                        </h3>
                        <p className="text-xs font-sans text-zinc-400 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                      <a
                        href={`mailto:hello@asjione.com?subject=${encodeURIComponent(item.subject)}`}
                        className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#DFB842] hover:text-[#FAF8F5] transition-colors"
                      >
                        <span>Engage Managed Desk</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </a>
                    </SpecularCard>
                  </StaggerItem>
                ))}
              </StaggerGrid>
            </section>
          )}

          {/* 4. POLITECH ELECTION COMPLIANCE */}
          {showPoliTech && (
            <section className="glass-surface p-7 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2.5 max-w-3xl">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[#DFB842]">
                  <Scale className="h-4 w-4" />
                  <span>04. PoliTech Election Compliance Suite</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FAF8F5]">
                  Political Campaigns, Electoral Disclosures &amp; Ad-Tracker Forensics
                </h2>
                <p className="text-xs sm:text-sm font-sans text-zinc-400 leading-relaxed">
                  Included inside the Enterprise &amp; PoliTech Full Bundle (₹59,999). Covers
                  multilingual voter notices (English, Hindi, Tamil, Bengali, Marathi, Spanish),
                  &ldquo;Paid For By&rdquo; HTML disclosure snippets, Meta/Google/TikTok pixel
                  audits, and campaign vendor NDAs.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab("politech")}
                  className="rounded-lg border border-[#C9A227]/50 bg-[#0D0E11] px-4 py-2.5 text-xs font-mono font-bold text-[#DFB842] hover:bg-[#C9A227]/12 transition-colors cursor-pointer"
                >
                  Open PoliTech
                </button>
                <button
                  type="button"
                  onClick={() => onOpenUnlockModal("full-bundle")}
                  className="btn-gold rounded-lg px-4 py-2.5 text-xs font-mono font-bold uppercase tracking-wider cursor-pointer"
                >
                  Unlock Bundle (₹59,999)
                </button>
              </div>
            </section>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Executive Comparison Matrix */}
      <RevealSection className="space-y-5">
        <div className="border-b border-white/[0.08] pb-4">
          <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.18em] text-[#C9A227]">
            Deliverable Comparison Matrix
          </div>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#FAF8F5]">
            Side-by-Side Platform &amp; Advisory Coverage
          </h2>
        </div>

        <div className="glass-surface overflow-x-auto">
          <table className="w-full min-w-[700px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#C59B27]/22 bg-[#07090E]/85 font-mono text-[11px] uppercase tracking-wider text-zinc-400">
                <th className="py-3.5 px-5 font-semibold">Capability / Deliverable</th>
                <th className="py-3.5 px-4 font-semibold">Module</th>
                <th className="py-3.5 px-4 font-semibold text-center">Free (₹0)</th>
                <th className="py-3.5 px-4 font-semibold text-center text-[#DFB842]">
                  Single-Domain (₹37.5k)
                </th>
                <th className="py-3.5 px-4 font-semibold text-center">Enterprise (₹60k)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs font-sans">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.capability} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-3.5 px-5 font-medium text-[#FAF8F5]">{row.capability}</td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-zinc-400">{row.suite}</td>
                  <td className="py-3.5 px-4 text-center font-mono text-[11px] text-zinc-300 tabular-nums">
                    {row.free}
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-[11px] text-[#DFB842] font-semibold tabular-nums">
                    {row.single}
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-[11px] text-[#10B981] font-semibold tabular-nums">
                    {row.enterprise}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </RevealSection>

      {/* Direct Advisory & Engagement Desk */}
      <RevealSection>
        <div className="glass-surface p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <div className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#DFB842]">
              Institutional Procurement &amp; Custom Retainers
            </div>
            <h3 className="font-display text-2xl font-bold text-[#FAF8F5]">
              Speak Directly With the ASJi Compliance &amp; ADR Desk
            </h3>
            <p className="text-xs sm:text-sm font-sans text-zinc-400">
              Request GST tax invoices, custom multi-entity DPDP retainers, or dedicated
              institutional arbitration desk onboarding.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="mailto:hello@asjione.com?subject=ASJi%20Enterprise%20Pricing%20%26%20Invoice%20Inquiry"
              className="btn-gold inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-mono font-bold whitespace-nowrap"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>hello@asjione.com</span>
            </a>
            <a
              href="tel:+918290841179"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#C9A227]/45 bg-[#15171C] px-5 py-2.5 text-xs font-mono font-semibold text-[#DFB842] hover:bg-[#C9A227]/12 transition-colors whitespace-nowrap tabular-nums"
            >
              <Phone className="h-3.5 w-3.5" />
              <span>+91 82908 41179</span>
            </a>
          </div>
        </div>
      </RevealSection>
    </div>
  );
}
