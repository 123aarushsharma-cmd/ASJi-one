import React, { useEffect, useMemo, useState } from "react";
import {
  Layers,
  Database,
  Languages,
  Clock,
  ShieldAlert,
  Lock,
  FileDown,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Play,
  Pause,
  RotateCcw,
  Globe,
  Building2,
  UserCheck,
  ShieldCheck,
  Crown,
  Mail,
  Phone,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  COREINTEGRA_INDUSTRIES,
  EIGHTH_SCHEDULE_LANGUAGES,
  CONSENT_LEDGER_SCHEMA_SQL,
  getIndustryRopaRows,
  getConsentLedgerEntries,
  getDsrTickets,
  getDpiaChecklist,
  getBreachSopPhases,
  type CoreIntegraIndustry,
  type ConsentLedgerEntry,
  type DsrTicketRecord,
} from "@/lib/coreintegra-data";
import { CoreIntegraLicenseModal } from "@/components/CoreIntegraLicenseModal";
import {
  HeroEntrance,
  RevealSection,
  StaggerGrid,
  StaggerItem,
} from "@/components/MotionPrimitives";
import { toast } from "sonner";

type CoreIntegraSubTab = "ropa" | "consent" | "dsr" | "breach";

interface CoreIntegraPageProps {
  onOpenUnlockModal?: () => void;
}

function formatCountdownSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function CoreIntegraPage({ onOpenUnlockModal }: CoreIntegraPageProps) {
  const [subTab, setSubTab] = useState<CoreIntegraSubTab>("ropa");
  const [industry, setIndustry] = useState<CoreIntegraIndustry>("fintech");
  const [previewDomain, setPreviewDomain] = useState<string>("enterprise-client.in");
  const [selectedLangCode, setSelectedLangCode] = useState<string>("hi");
  const [dsrFilter, setDsrFilter] = useState<
    "ALL" | "Sec. 11 Access" | "Sec. 12 Correction" | "Sec. 12 Erasure" | "Sec. 13 Grievance"
  >("ALL");

  const [licenseModalOpen, setLicenseModalOpen] = useState(false);
  const [requestedAction, setRequestedAction] = useState(
    "Export Governance Pack & Executive Dossier",
  );

  const [ledgerRows, setLedgerRows] = useState<ConsentLedgerEntry[]>(() =>
    getConsentLedgerEntries("enterprise-client.in"),
  );

  useEffect(() => {
    setLedgerRows(getConsentLedgerEntries(previewDomain));
  }, [previewDomain]);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [breachDrillRunning, setBreachDrillRunning] = useState(true);
  const [breachRemainingSeconds, setBreachRemainingSeconds] = useState(72 * 3600 - 1945);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
      if (breachDrillRunning) {
        setBreachRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [breachDrillRunning]);

  const baseDpia = useMemo(() => getDpiaChecklist(industry), [industry]);
  const [dpiaCheckedMap, setDpiaCheckedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const next: Record<string, boolean> = {};
    for (const item of baseDpia) {
      next[item.id] = item.defaultCompleted;
    }
    setDpiaCheckedMap(next);
  }, [baseDpia]);

  const activeIndustryProfile = useMemo(
    () => COREINTEGRA_INDUSTRIES.find((i) => i.id === industry) || COREINTEGRA_INDUSTRIES[0],
    [industry],
  );

  const ropaRows = useMemo(
    () => getIndustryRopaRows(industry, previewDomain),
    [industry, previewDomain],
  );

  const dsrTickets = useMemo(() => {
    const all = getDsrTickets(previewDomain, industry);
    if (dsrFilter === "ALL") return all;
    return all.filter((t) => t.sectionRef === dsrFilter);
  }, [previewDomain, industry, dsrFilter]);

  const breachPhases = useMemo(
    () => getBreachSopPhases(previewDomain, industry),
    [previewDomain, industry],
  );

  const selectedLanguage = useMemo(
    () =>
      EIGHTH_SCHEDULE_LANGUAGES.find((l) => l.code === selectedLangCode) ||
      EIGHTH_SCHEDULE_LANGUAGES[0],
    [selectedLangCode],
  );

  const openLicenseGate = (actionLabel: string) => {
    setRequestedAction(actionLabel);
    setLicenseModalOpen(true);
  };

  const handleToggleConsentWithdrawal = (recordId: string) => {
    const nowUtc = new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC";
    setLedgerRows((prev) =>
      prev.map((row) => {
        if (row.recordId !== recordId) return row;
        const nextStatus = row.status === "GRANTED" ? "WITHDRAWN" : "GRANTED";
        toast.info(
          nextStatus === "WITHDRAWN"
            ? `Sec. 6(4) Consent Withdrawn for ${row.userId}`
            : `Sec. 6(1) Affirmative Consent Restored for ${row.userId}`,
          {
            description: `Purpose ${row.purposeCode} synced in preview ledger (${nowUtc})`,
          },
        );
        return {
          ...row,
          status: nextStatus,
          withdrawnAtUtc: nextStatus === "WITHDRAWN" ? nowUtc : undefined,
        };
      }),
    );
  };

  const dpiaCompletedCount = Object.values(dpiaCheckedMap).filter(Boolean).length;

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 pt-8 pb-24 space-y-8">
      <HeroEntrance>
        <section className="glass-surface relative p-6 sm:p-8 shadow-2xl overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
          />
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded border border-[#DFB842]/50 bg-[#DFB842]/15 px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-[0.2em] text-[#DFB842]">
                  <Crown className="h-3 w-3" />
                  <span>CoreIntegra PRO</span>
                </span>
                <span className="inline-flex items-center gap-1.5 rounded border border-[#10B981]/40 bg-[#10B981]/10 px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.16em] text-[#10B981]">
                  <Lock className="h-3 w-3" />
                  <span>Interactive Preview · Enterprise Export Locked</span>
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-[#FAF8F5]">
                CoreIntegra Governance &amp; Privacy Operations Preview
              </h1>
              <p className="font-sans text-sm text-zinc-300 leading-relaxed">
                Coordinate India DPDP Act 2023 &amp; EU GDPR readiness across RoPA data flows,
                Eighth-Schedule consent ledgers, Section 11–13 DSR SLAs, and 72-hour DPBI breach
                escalation workflows. Inspect the interactive modules below or request an ASJi
                Enterprise License for unredacted pack and PDF exports.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => openLicenseGate("Export Governance Pack (JSON / CSV)")}
                className="glass-inset inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-mono font-semibold text-[#DFB842] hover:bg-[#DFB842]/12 transition-colors cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Export Governance Pack</span>
              </button>
              <button
                type="button"
                onClick={() => openLicenseGate("Generate Full CoreIntegra Dossier")}
                className="glass-inset inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-mono font-semibold text-[#FAF8F5] hover:border-[#DFB842] transition-colors cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5 text-[#DFB842]" />
                <span>Generate Full Dossier</span>
              </button>
              <button
                type="button"
                onClick={() => openLicenseGate("Download Official Executive PDF Dossier")}
                className="btn-gold inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-mono font-bold cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>Download PDF</span>
              </button>
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-7 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-400">
                Select Enterprise Industry Vertical
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {COREINTEGRA_INDUSTRIES.map((item) => {
                  const active = industry === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setIndustry(item.id);
                        setPreviewDomain(item.defaultDomain);
                      }}
                      className={`rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? "border-[#DFB842] bg-[#DFB842]/15 text-[#FAF8F5]"
                          : "glass-inset text-zinc-300 hover:text-[#FAF8F5] hover:border-[#DFB842]/45"
                      }`}
                    >
                      <div className="text-xs font-mono font-bold flex items-center justify-between">
                        <span>{item.shortLabel}</span>
                        {active && <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-2">
              <label
                htmlFor="coreintegra-preview-domain"
                className="block text-[10px] font-mono uppercase tracking-[0.18em] text-zinc-400"
              >
                Simulated Fiduciary Domain Context
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Globe className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#DFB842]" />
                  <input
                    id="coreintegra-preview-domain"
                    type="text"
                    value={previewDomain}
                    onChange={(e) => setPreviewDomain(e.target.value.replace(/[<>"'`]/g, ""))}
                    placeholder="enterprise-client.in"
                    className="glass-inset w-full rounded-xl pl-9 pr-3 py-2 text-xs font-mono text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-[#DFB842]" />
              <span>{activeIndustryProfile.regulatorContext}</span>
            </span>
            <span className="text-[#10B981]">{activeIndustryProfile.sdfRiskLevel}</span>
          </div>
        </section>
      </HeroEntrance>

      <div
        role="tablist"
        aria-label="CoreIntegra governance modules"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {[
          {
            id: "ropa" as const,
            title: "RoPA & Data-Flow Mapper",
            sub: "DPDP Sec. 6/7 · Retention & Purge",
            icon: Layers,
          },
          {
            id: "consent" as const,
            title: "Consent & Preference Ledger",
            sub: "Eighth-Schedule · Sec. 6(4) Withdrawal",
            icon: Languages,
          },
          {
            id: "dsr" as const,
            title: "DSR & Grievance SLA Tracker",
            sub: "Sec. 11–13 · Live SLA Timers",
            icon: Clock,
          },
          {
            id: "breach" as const,
            title: "72-Hour Breach & DPIA Engine",
            sub: "Sec. 8(6) DPBI · CERT-In 6h SOP",
            icon: ShieldAlert,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`relative rounded-xl border p-4 text-left transition-colors cursor-pointer flex items-start gap-3 overflow-hidden ${
                active
                  ? "glass-surface border-[#DFB842] shadow-[0_0_24px_-8px_rgba(223,184,66,0.35)]"
                  : "glass-inset hover:border-[#DFB842]/50"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="coreIntegraSubTabHighlight"
                  transition={{ type: "spring", stiffness: 520, damping: 36, mass: 0.65 }}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-r from-[#DFB842]/10 via-transparent to-transparent"
                />
              )}
              <div
                className={`relative z-10 h-9 w-9 shrink-0 rounded-lg border flex items-center justify-center ${
                  active
                    ? "border-[#DFB842]/60 bg-[#DFB842]/15 text-[#DFB842]"
                    : "border-white/10 bg-[#0A0E17]/60 text-zinc-400"
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="relative z-10 min-w-0">
                <div className="text-xs font-mono font-bold text-[#FAF8F5]">{tab.title}</div>
                <div className="mt-0.5 text-[11px] font-mono text-zinc-400">{tab.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={subTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="will-change-transform"
        >
          {subTab === "ropa" && (
            <section className="glass-surface p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#FAF8F5]">
                    Record of Processing Activities (RoPA) — {activeIndustryProfile.label}
                  </h2>
                  <p className="mt-1 text-xs font-sans text-zinc-400">
                    Mapped processing verticals, sensitive data categories, statutory DPDP Sec. 6/7
                    lawful bases, cross-border residency rules, and purge triggers for{" "}
                    <span className="font-mono text-[#DFB842]">{previewDomain}</span>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openLicenseGate("Export Industry RoPA Registry (CSV & Full Dossier)")
                  }
                  className="glass-inset inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-mono font-semibold text-[#DFB842] hover:bg-[#DFB842]/12 transition-colors cursor-pointer shrink-0"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Export RoPA Pack</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs font-mono">
                  <thead>
                    <tr className="border-b border-white/10 bg-[#0A0E17]/55 text-[10px] uppercase tracking-wider text-[#DFB842]">
                      <th className="p-3">Business Vertical</th>
                      <th className="p-3">Data Categories</th>
                      <th className="p-3">DPDP / GDPR Lawful Basis</th>
                      <th className="p-3">Retention</th>
                      <th className="p-3">Cross-Border &amp; Auto-Purge</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#262932]">
                    {ropaRows.map((row) => (
                      <tr key={row.id} className="hover:bg-[#14171D]/60 transition-colors">
                        <td className="p-3 align-top">
                          <div className="font-bold text-[#FAF8F5]">{row.businessVertical}</div>
                          <div className="mt-1 text-[11px] font-sans text-zinc-400">
                            {row.processingPurpose}
                          </div>
                        </td>
                        <td className="p-3 align-top text-zinc-300 font-sans">
                          {row.dataCategories}
                        </td>
                        <td className="p-3 align-top text-[#10B981] font-sans">
                          {row.lawfulBasis}
                        </td>
                        <td className="p-3 align-top text-[#FAF8F5]">{row.retentionPeriod}</td>
                        <td className="p-3 align-top space-y-1">
                          <div className="text-[#DFB842]">{row.crossBorderZone}</div>
                          <div className="text-[11px] font-sans text-zinc-400">
                            {row.autoPurgeRule}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {subTab === "consent" && (
            <section className="space-y-6">
              <div className="glass-surface p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#FAF8F5]">
                      Eighth-Schedule Multilingual Section 5 Notice Simulator
                    </h2>
                    <p className="mt-1 text-xs font-sans text-zinc-400">
                      DPDP Act Section 5(3) requires Data Principals receive itemized notices in
                      English or any Eighth-Schedule Indian language. Preview localization below.
                    </p>
                  </div>
                  <select
                    aria-label="Select Eighth Schedule Language"
                    value={selectedLangCode}
                    onChange={(e) => setSelectedLangCode(e.target.value)}
                    className="glass-inset rounded-lg px-3 py-2 text-xs font-mono text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
                  >
                    {EIGHTH_SCHEDULE_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code} className="bg-[#10141E]">
                        {lang.name} ({lang.nativeName})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="glass-inset rounded-xl p-5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-[#DFB842]">
                    <span>
                      {selectedLanguage.name} · {selectedLanguage.nativeName}
                    </span>
                    <span className="text-[#10B981]">NOTICE VERSION: v2026.4-DPDP-S5</span>
                  </div>
                  <h3 className="text-base font-bold text-[#FAF8F5]">
                    {selectedLanguage.sec5Header}
                  </h3>
                  <p className="text-xs font-sans text-zinc-300 leading-relaxed">
                    {selectedLanguage.sec5Summary}
                  </p>
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 px-3 py-1.5 text-[11px] font-mono text-[#10B981]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Equal-Ease Withdrawal Enabled</span>
                    </span>
                    <span className="text-[11px] font-mono text-zinc-400">
                      CTA Label:{" "}
                      <strong className="text-[#DFB842]">{selectedLanguage.withdrawLabel}</strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="glass-surface p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#FAF8F5]">
                      Consent &amp; Preference Artifact Ledger (Sec. 6(4) Interactive Withdrawal)
                    </h3>
                    <p className="text-xs font-sans text-zinc-400">
                      Toggle any withdrawal button to preview a DPDP Section 6(4) consent revocation
                      with UTC audit timestamp.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openLicenseGate("Export Immutable Consent Ledger SQL & JSON Pack")
                    }
                    className="glass-inset inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-mono font-semibold text-[#DFB842] hover:bg-[#DFB842]/12 transition-colors cursor-pointer shrink-0"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Export Consent Schema</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs font-mono">
                    <thead>
                      <tr className="border-b border-white/10 bg-[#0A0E17]/55 text-[10px] uppercase tracking-wider text-[#DFB842]">
                        <th className="p-3">User_ID</th>
                        <th className="p-3">Purpose_Code</th>
                        <th className="p-3">Notice_Version</th>
                        <th className="p-3">Eighth-Schedule Lang</th>
                        <th className="p-3">Timestamp (UTC)</th>
                        <th className="p-3">Status &amp; Sec. 6(4) Control</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#262932]">
                      {ledgerRows.map((row) => (
                        <tr key={row.recordId} className="hover:bg-[#14171D]/60">
                          <td className="p-3 font-bold text-[#FAF8F5]">{row.userId}</td>
                          <td className="p-3">
                            <div className="text-[#DFB842]">{row.purposeCode}</div>
                            <div className="text-[11px] font-sans text-zinc-400">
                              {row.purposeLabel}
                            </div>
                          </td>
                          <td className="p-3 text-zinc-300">{row.noticeVersion}</td>
                          <td className="p-3 text-zinc-300">{row.languageName}</td>
                          <td className="p-3 text-zinc-400 tabular-nums">
                            <div>{row.timestampUtc}</div>
                            {row.withdrawnAtUtc && (
                              <div className="text-[10px] text-[#EF4444]">
                                Revoked: {row.withdrawnAtUtc}
                              </div>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                  row.status === "GRANTED"
                                    ? "bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/40"
                                    : "bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/40"
                                }`}
                              >
                                {row.status}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleToggleConsentWithdrawal(row.recordId)}
                                className="rounded border border-[#DFB842]/45 bg-[#15171C] px-2.5 py-1 text-[10px] text-[#DFB842] hover:bg-[#DFB842]/15 transition-colors cursor-pointer"
                              >
                                {row.status === "GRANTED"
                                  ? "Withdraw Sec. 6(4)"
                                  : "Simulate Opt-In"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="glass-inset rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#DFB842] flex items-center gap-1.5">
                      <Database className="h-3.5 w-3.5" />
                      <span>PostgreSQL Immutable Consent Ledger Schema (Preview)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        openLicenseGate("Download Production Consent Ledger DDL Schema")
                      }
                      className="text-[10px] font-mono text-[#DFB842] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Lock className="h-3 w-3" />
                      <span>Unlock Full DDL</span>
                    </button>
                  </div>
                  <pre className="overflow-x-auto text-[11px] font-mono text-zinc-400 leading-relaxed select-none">
                    {CONSENT_LEDGER_SCHEMA_SQL}
                  </pre>
                </div>
              </div>
            </section>
          )}

          {subTab === "dsr" && (
            <section className="glass-surface p-6 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#FAF8F5]">
                    DSR &amp; Grievance Redressal SLA Tracker (DPDP Sec. 11–13)
                  </h2>
                  <p className="mt-1 text-xs font-sans text-zinc-400">
                    Countdown SLAs for Data Principal Access (Sec. 11), Correction &amp; Erasure
                    (Sec. 12), and Grievance Officer Escalation (Sec. 13).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openLicenseGate("Export Sec. 11–13 DSR & Grievance Audit Dossier")}
                  className="glass-inset inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-mono font-semibold text-[#DFB842] hover:bg-[#DFB842]/12 transition-colors cursor-pointer shrink-0"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>Export DSR SLA Dossier</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    "ALL",
                    "Sec. 11 Access",
                    "Sec. 12 Correction",
                    "Sec. 12 Erasure",
                    "Sec. 13 Grievance",
                  ] as const
                ).map((filterVal) => (
                  <button
                    key={filterVal}
                    type="button"
                    onClick={() => setDsrFilter(filterVal)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-mono transition-colors cursor-pointer ${
                      dsrFilter === filterVal
                        ? "border-[#DFB842] bg-[#DFB842]/15 text-[#FAF8F5] font-bold"
                        : "glass-inset text-zinc-400 hover:text-[#FAF8F5]"
                    }`}
                  >
                    {filterVal}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dsrTickets.map((ticket: DsrTicketRecord) => {
                  const remainingSeconds = Math.max(
                    0,
                    (ticket.slaHoursTotal - ticket.createdOffsetHours) * 3600 - elapsedSeconds,
                  );
                  return (
                    <div key={ticket.ticketId} className="glass-inset rounded-xl p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-mono font-bold text-[#DFB842]">
                            {ticket.ticketId}
                          </div>
                          <div className="mt-0.5 text-xs font-mono text-[#FAF8F5]">
                            {ticket.sectionRef}
                          </div>
                        </div>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-mono font-bold ${
                            ticket.status === "VERIFIED_READY"
                              ? "bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/40"
                              : ticket.status === "ESCALATED"
                                ? "bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/40"
                                : "bg-[#DFB842]/15 text-[#DFB842] border border-[#DFB842]/40"
                          }`}
                        >
                          {ticket.status.replace("_", " ")}
                        </span>
                      </div>

                      <p className="text-xs font-sans text-zinc-300 leading-relaxed">
                        {ticket.summary}
                      </p>

                      <div className="pt-2 border-t border-[#262932] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                        <div className="flex items-center gap-1.5 text-zinc-400">
                          <UserCheck className="h-3.5 w-3.5 text-[#DFB842]" />
                          <span>{ticket.assignedOfficer}</span>
                        </div>
                        <div className="rounded border border-[#10B981]/35 bg-[#090B0E] px-2.5 py-1 text-[#10B981] tabular-nums">
                          SLA Left: {formatCountdownSeconds(remainingSeconds)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {subTab === "breach" && (
            <section className="space-y-6">
              <div className="glass-surface p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#FAF8F5]">
                      72-Hour DPBI Breach Escalation &amp; High-Risk DPIA Engine
                    </h2>
                    <p className="mt-1 text-xs font-sans text-zinc-400">
                      Preview Section 8(6) Data Protection Board of India breach escalation windows
                      and CERT-In 6-hour cyber incident reporting workflows.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="rounded-xl border border-[#EF4444]/45 bg-[#EF4444]/10 px-4 py-2 text-sm font-mono font-bold text-[#FAF8F5] tabular-nums">
                      DPBI 72H WINDOW: {formatCountdownSeconds(breachRemainingSeconds)}
                    </div>
                    <button
                      type="button"
                      onClick={() => setBreachDrillRunning((r) => !r)}
                      className="glass-inset inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-mono text-[#FAF8F5] hover:border-[#DFB842]/50 cursor-pointer"
                    >
                      {breachDrillRunning ? (
                        <>
                          <Pause className="h-3.5 w-3.5 text-[#DFB842]" />
                          <span>Pause Drill</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 text-[#10B981]" />
                          <span>Resume Drill</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBreachRemainingSeconds(72 * 3600);
                        setBreachDrillRunning(true);
                      }}
                      className="glass-inset inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-mono text-zinc-300 hover:border-[#DFB842]/50 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset 72h</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {breachPhases.map((phase) => (
                    <div key={phase.window} className="glass-inset rounded-xl p-4 space-y-2">
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#DFB842]">
                        {phase.window}
                      </div>
                      <div className="text-xs font-mono font-bold text-[#FAF8F5]">
                        {phase.title}
                      </div>
                      <div className="text-[10px] font-mono text-[#10B981]">{phase.authority}</div>
                      <p className="text-[11px] font-sans text-zinc-400 leading-relaxed">
                        {phase.mandatoryAction}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="glass-surface lg:col-span-7 p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#FAF8F5]">
                        High-Risk DPIA Control Checklist ({dpiaCompletedCount}/{baseDpia.length})
                      </h3>
                      <p className="text-xs font-sans text-zinc-400">
                        Toggle controls to preview Section 10 Significant Data Fiduciary DPIA
                        readiness.
                      </p>
                    </div>
                    <span className="rounded border border-[#10B981]/40 bg-[#10B981]/10 px-2.5 py-1 text-[11px] font-mono text-[#10B981] tabular-nums">
                      {Math.round((dpiaCompletedCount / Math.max(1, baseDpia.length)) * 100)}% Ready
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {baseDpia.map((item) => {
                      const checked = Boolean(dpiaCheckedMap[item.id]);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            setDpiaCheckedMap((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                          }
                          className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer flex items-start gap-3 ${
                            checked
                              ? "border-[#10B981]/45 bg-[#10B981]/5"
                              : "border-[#262932] bg-[#14171D] hover:border-[#DFB842]/45"
                          }`}
                        >
                          <div
                            className={`mt-0.5 h-4 w-4 rounded border flex items-center justify-center shrink-0 ${
                              checked
                                ? "border-[#10B981] bg-[#10B981] text-[#090B0E]"
                                : "border-zinc-500 bg-[#090B0E]"
                            }`}
                          >
                            {checked && <CheckCircle2 className="h-3 w-3" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-mono font-bold text-[#FAF8F5]">
                                {item.controlTitle}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[9px] font-mono font-bold ${
                                  item.riskTier === "CRITICAL"
                                    ? "bg-[#EF4444]/15 text-[#EF4444]"
                                    : "bg-[#DFB842]/15 text-[#DFB842]"
                                }`}
                              >
                                {item.riskTier}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10px] font-mono text-[#DFB842]">
                              {item.statutoryRef}
                            </div>
                            <p className="mt-1 text-[11px] font-sans text-zinc-400">
                              {item.remediationNote}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="glass-surface lg:col-span-5 p-6 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-1.5 rounded border border-[#DFB842]/40 bg-[#DFB842]/10 px-2.5 py-1 text-[10px] font-mono text-[#DFB842]">
                      <Sparkles className="h-3 w-3" />
                      <span>DPBI Notification Builder (Preview)</span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#FAF8F5]">
                      Sec. 8(6) Statutory Breach Dossier Draft
                    </h3>
                    <div className="glass-inset rounded-xl p-4 space-y-2 text-[11px] font-mono text-zinc-300">
                      <div>
                        <span className="text-zinc-500">Fiduciary Host:</span>{" "}
                        <span className="text-[#FAF8F5]">{previewDomain}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500">Vertical:</span>{" "}
                        <span className="text-[#DFB842]">{activeIndustryProfile.shortLabel}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500">Supervisory Body:</span>{" "}
                        <span>DPBI &amp; CERT-In</span>
                      </div>
                      <div>
                        <span className="text-zinc-500">Grievance / DPO Desk:</span>{" "}
                        <span>hello@asjione.com</span>
                      </div>
                      <div className="pt-2 border-t border-white/10 text-zinc-400 font-sans">
                        Includes structured UTC timestamps, impacted data category inventory, and
                        affected principal intimation templates.
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-2">
                    <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] font-sans text-amber-200">
                      <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>
                        Public dossier PDF export &amp; signed incident filing packs are restricted
                        to verified ASJi Enterprise licensees.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openLicenseGate("Download Signed DPBI Breach & DPIA Readiness PDF Dossier")
                      }
                      className="btn-gold w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-mono font-bold cursor-pointer"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      <span>Download Breach &amp; DPIA Dossier PDF</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Managed End-to-End Compliance & Engineering Scope */}
      <RevealSection>
        <section
          aria-label="Managed End-to-End Compliance and Engineering Scope"
          className="glass-surface p-6 sm:p-8 space-y-6 shadow-2xl"
        >
          <div className="border-b border-white/10 pb-5 space-y-2">
            <div className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#DFB842]">
              ASJi Web and Legal Solution (asjione.com) · Managed Delivery Scope
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FAF8F5]">
              Managed Compliance &amp; Engineering Scope
            </h2>
            <p className="text-xs sm:text-sm font-sans text-zinc-300 leading-relaxed max-w-4xl">
              Structured engineering and compliance implementation across India&apos;s{" "}
              <strong className="text-[#FAF8F5]">DPDP Act, 2023 &amp; DPDP Rules, 2025</strong> and{" "}
              <strong className="text-[#FAF8F5]">14 Global Data Protection Frameworks</strong>{" "}
              (EU/UK GDPR &amp; DUAA, US CPRA, UAE PDPL, Singapore PDPA, Brazil LGPD, Saudi PDPL,
              Canada PIPEDA, Australia Privacy Act, Japan APPI, South Korea PIPA, Switzerland FADP,
              South Africa POPIA, and Nigeria NDPA).
            </p>
          </div>

          <StaggerGrid className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <StaggerItem>
              <div className="glass-inset h-full rounded-xl p-5 space-y-2">
                <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#DFB842]">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Web &amp; App Security Configuration</span>
                </div>
                <p className="text-xs font-sans text-zinc-300 leading-relaxed">
                  HTTP security header setup (HSTS, CSP, X-Frame-Options, Referrer-Policy),
                  pre-consent cookie and tracker gating, and{" "}
                  <code className="text-[#DFB842]">/.well-known/security.txt</code> implementation
                  across web properties.
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="glass-inset h-full rounded-xl p-5 space-y-2">
                <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#DFB842]">
                  <Database className="h-4 w-4 shrink-0" />
                  <span>Consent Ledger &amp; Withdrawal Architecture</span>
                </div>
                <p className="text-xs font-sans text-zinc-300 leading-relaxed">
                  Append-only consent database schemas, Section 6(4) withdrawal suppression
                  webhooks, and Child (Rule 10) / Lawful Guardian (Rule 11) verification workflows.
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="glass-inset h-full rounded-xl p-5 space-y-2">
                <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#DFB842]">
                  <Layers className="h-4 w-4 shrink-0" />
                  <span>RoPA &amp; Data-Flow Mapping</span>
                </div>
                <p className="text-xs font-sans text-zinc-300 leading-relaxed">
                  Structured Records of Processing Activities and personal data inventory across web
                  portals, mobile apps, CRM platforms, Voice AI, HRMS, and cloud infrastructure.
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="glass-inset h-full rounded-xl p-5 space-y-2">
                <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#DFB842]">
                  <FileText className="h-4 w-4 shrink-0" />
                  <span>Statutory Documentation &amp; Vendor DPAs</span>
                </div>
                <p className="text-xs font-sans text-zinc-300 leading-relaxed">
                  Standalone Section 5 &amp; Rule 3 privacy notices (English + Eighth-Schedule
                  Indian languages), processor contract clauses (Rule 6(1)(f)), Section 13 grievance
                  workflows, and 6-Hr CERT-In / 72-Hr DPBI breach response playbooks.
                </p>
              </div>
            </StaggerItem>
          </StaggerGrid>

          {/* Engagement Options */}
          <div className="glass-inset rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#DFB842]">
                Engagement Options
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                <div className="rounded-lg border border-white/10 bg-[#0A0E17]/60 px-4 py-3">
                  <div className="font-bold text-[#FAF8F5]">7-Day Readiness Sprint</div>
                  <div className="mt-0.5 text-[#DFB842] font-bold">INR 14,999 – INR 32,000</div>
                </div>
                <div className="rounded-lg border border-white/10 bg-[#0A0E17]/60 px-4 py-3">
                  <div className="font-bold text-[#FAF8F5]">
                    Ongoing Monthly &amp; Multi-Month Governance Retainer
                  </div>
                  <div className="mt-0.5 text-[#DFB842] font-bold">INR 3,500 – INR 45,000+</div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <a
                href="mailto:hello@asjione.com?subject=CoreIntegra%20PRO%20Compliance%20Engagement%20Inquiry"
                className="btn-gold inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-mono font-bold whitespace-nowrap"
              >
                <Mail className="h-3.5 w-3.5" />
                <span>hello@asjione.com</span>
              </a>
              <a
                href="tel:+918290841179"
                className="glass-inset inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-mono font-semibold text-[#DFB842] hover:bg-[#C9A227]/12 transition-colors whitespace-nowrap"
              >
                <Phone className="h-3.5 w-3.5" />
                <span>+91 82908 41179</span>
              </a>
            </div>
          </div>
        </section>
      </RevealSection>

      <CoreIntegraLicenseModal
        isOpen={licenseModalOpen}
        onClose={() => setLicenseModalOpen(false)}
        requestedAction={requestedAction}
        onOpenUnlockModal={onOpenUnlockModal}
      />
    </div>
  );
}
