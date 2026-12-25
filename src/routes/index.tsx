import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Award,
  Download,
  Globe,
  Loader2,
  ShieldCheck,
  Lock,
  ArrowRight,
  Scale,
  Layers,
  Gavel,
} from "lucide-react";
import { toast } from "sonner";
import { downloadReportAsPdf } from "@/lib/pdf-export";
import { SpecularCard } from "@/components/SpecularCard";
import {
  AnimatedCounter,
  HeroEntrance,
  RevealSection,
  StaggerGrid,
  StaggerItem,
} from "@/components/MotionPrimitives";
import { LegalModal } from "@/components/LegalModal";
import { ScanLoader } from "@/components/ScanLoader";
import { ScoreWheel } from "@/components/ScoreWheel";
import { LocalizationScannerCard } from "@/components/LocalizationScannerCard";
import { ASJiLetterheadReport } from "@/components/ASJiLetterheadReport";
import { RemediationBillingModal } from "@/components/RemediationBillingModal";
import { RemediationViewer } from "@/components/RemediationViewer";
import { IntermediaryShieldCard } from "@/components/IntermediaryShieldCard";
import { StatutoryLegalSolutionCard } from "@/components/StatutoryLegalSolutionCard";
import { Footer } from "@/components/Footer";
import { detectInput, sanitizeAuditInput, validateAuditInput } from "@/lib/audit-input";
import {
  ITEMIZED_DATA_PROCESSING_NOTICE_CONTENT,
  ITEMIZED_DATA_PROCESSING_NOTICE_TITLE,
} from "@/lib/legal";
import { auditCompliance, type AuditReport } from "@/lib/audit.functions";
import { useAuth } from "@/lib/auth-context";
import {
  checkDomainPaymentUnlock,
  lookupAuditScanByRefId,
  normalizeDomainName,
  saveAuditScan,
  saveConsentRecord,
  saveUserAudit,
  type AuditScanRecord,
} from "@/lib/firestore-service";
import { STATUTORY_FRAMEWORKS } from "@/lib/audit-statutes";

const SCAN_RATE_LIMIT_MAX = 6;
const SCAN_RATE_LIMIT_WINDOW_MS = 60_000;
const SCAN_TIMESTAMPS_KEY = "asji_scan_timestamps";

const LEGACY_HASH_ROUTES: Record<
  string,
  "/atlas" | "/politech" | "/coreintegra" | "/adr" | "/pricing" | "/about"
> = {
  atlas: "/atlas",
  politech: "/politech",
  coreintegra: "/coreintegra",
  adr: "/adr",
  pricing: "/pricing",
  about: "/about",
};

const PLATFORM_MODULES = [
  {
    to: "/atlas" as const,
    kicker: "01",
    title: "15-Law Privacy Atlas",
    summary: "Compare statutory fines, breach deadlines, and regulators across 15 jurisdictions.",
    icon: Globe,
  },
  {
    to: "/coreintegra" as const,
    kicker: "02",
    title: "CoreIntegra PRO",
    summary: "Operationalize RoPA registers, consent ledgers, DSR tickets, and breach SOPs.",
    icon: Layers,
  },
  {
    to: "/adr" as const,
    kicker: "03",
    title: "ADR Suite",
    summary: "Compile Bates-stamped e-bundles, scan dispute clauses, and redact ODR PII.",
    icon: Gavel,
  },
  {
    to: "/politech" as const,
    kicker: "04",
    title: "PoliTech Compliance",
    summary: "Generate multilingual voter data notices and political ad-disclosure packs.",
    icon: Scale,
  },
] as const;

const METRICS = [
  { value: 15, suffix: "", label: "Privacy Laws Indexed" },
  { value: 22, suffix: "", label: "Notice Languages" },
  { value: 6, suffix: "", label: "ADR Statutory Checks" },
  { value: 7, suffix: " Days", label: "CoreIntegra Sprint SLA" },
] as const;

const WORKFLOW_STEPS = [
  {
    number: "01",
    title: "Choose Jurisdiction",
    summary: "Enter a public domain and select the governing privacy statute.",
  },
  {
    number: "02",
    title: "Inspect Live Signals",
    summary: "Audit transport headers, pre-consent scripts, and disclosure gaps.",
  },
  {
    number: "03",
    title: "Remediate & Export",
    summary: "Download PDF reports, hardening configs, and statutory templates.",
  },
] as const;

function getRecentScanTimestamps(now: number): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SCAN_TIMESTAMPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((ts): ts is number => typeof ts === "number" && Number.isFinite(ts))
      .filter((ts) => now - ts < SCAN_RATE_LIMIT_WINDOW_MS)
      .sort((a, b) => a - b);
  } catch {
    return [];
  }
}

function recordScanTimestamp(now: number): void {
  if (typeof window === "undefined") return;
  try {
    const recent = getRecentScanTimestamps(now);
    recent.push(now);
    localStorage.setItem(SCAN_TIMESTAMPS_KEY, JSON.stringify(recent.slice(-SCAN_RATE_LIMIT_MAX)));
  } catch {
    // ignore storage errors
  }
}

export const Route = createFileRoute("/")({
  head: () => ({}),
  component: Index,
});

type Phase = "idle" | "scanning" | "result";

function Index() {
  const navigate = useNavigate();
  const { user, recordUserConsent } = useAuth();
  const [input, setInput] = useState("");
  const [selectedFramework, setSelectedFramework] = useState<string>("ind-dpdp");
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [report, setReport] = useState<AuditReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanned, setScanned] = useState("");
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [initialBillingTier, setInitialBillingTier] = useState<
    "patch-code" | "dpdp-india" | "gdpr-global" | "full-bundle"
  >("full-bundle");
  const [unlockedTiers, setUnlockedTiers] = useState<string[]>([]);
  const [agreed, setAgreed] = useState(false);
  const [politechMode, setPolitechMode] = useState(false);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const [scanMode] = useState<"deep-grounded" | "fast-lite">("deep-grounded");
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Certificate Lookup State
  const [showCertLookup, setShowCertLookup] = useState(false);
  const [certLookupInput, setCertLookupInput] = useState("");
  const [certLookupLoading, setCertLookupLoading] = useState(false);
  const [certLookupResult, setCertLookupResult] = useState<AuditScanRecord | null>(null);
  const [certLookupError, setCertLookupError] = useState<string | null>(null);

  // Legal Modal State
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalModalTitle, setLegalModalTitle] = useState("");
  const [legalModalContent, setLegalModalContent] = useState("");

  const scanRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const runAudit = useServerFn(auditCompliance);

  // Preserve legacy #hash links by routing them cleanly to dedicated pages
  useEffect(() => {
    if (typeof window === "undefined") return;
    const redirectLegacyHash = () => {
      const hash = window.location.hash.replace("#", "").toLowerCase();
      const target = LEGACY_HASH_ROUTES[hash];
      if (target) {
        navigate({ to: target, replace: true });
      }
    };
    redirectLegacyHash();
    window.addEventListener("hashchange", redirectLegacyHash);
    return () => window.removeEventListener("hashchange", redirectLegacyHash);
  }, [navigate]);

  const handleDownloadReportPdf = async () => {
    const paperElement = document.getElementById("asji-letterhead-report-paper");
    if (!paperElement) {
      window.print();
      return;
    }
    setIsDownloadingPdf(true);
    try {
      const success = await downloadReportAsPdf(
        paperElement,
        report?.target || scanned || "audit-report",
      );
      if (success) {
        toast.success("Audit Report Downloaded", {
          description: `Technical compliance report saved for ${report?.target || scanned}`,
        });
      }
    } catch (e) {
      console.error("PDF download failed", e);
      window.print();
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handlePurge = () => {
    setReport(null);
    setInput("");
    setScanned("");
    setPhase("idle");
    setError(null);
    try {
      sessionStorage.clear();
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    setUnlockedTiers([]);
    if (!report?.target) return;

    const domain = normalizeDomainName(report.target);
    if (!domain) return;

    let cancelled = false;
    checkDomainPaymentUnlock(domain)
      .then((res) => {
        if (cancelled) return;
        if (res.unlocked && res.tiers.length > 0) {
          setUnlockedTiers(res.tiers);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [report]);

  const isCodePatchesUnlocked =
    unlockedTiers.includes("patch-code") || unlockedTiers.includes("full-bundle");

  const isLegalUnlocked =
    unlockedTiers.includes("full-bundle") ||
    unlockedTiers.includes("gdpr-global") ||
    (unlockedTiers.includes("dpdp-india") && selectedFramework === "ind-dpdp");

  const handleOpenUnlockModal = (
    tier: "patch-code" | "dpdp-india" | "gdpr-global" | "full-bundle" = "full-bundle",
  ) => {
    setInitialBillingTier(tier);
    setUnlockOpen(true);
  };

  const handleUnlockSuccess = (
    tierId: "patch-code" | "dpdp-india" | "gdpr-global" | "full-bundle",
  ) => {
    setUnlockedTiers((prev) => (prev.includes(tierId) ? prev : [...prev, tierId]));
  };

  useEffect(() => {
    if (phase !== "scanning") return;
    setProgress(0);
    const id = setInterval(() => {
      setProgress((p) => (p >= 94 ? p : Math.min(94, p + 3.5)));
    }, 220);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase === "scanning") {
      const t = setTimeout(() => {
        scanRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 60);
      return () => clearTimeout(t);
    } else if (phase === "result") {
      const t = setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
      return () => clearTimeout(t);
    }
  }, [phase]);

  useEffect(() => {
    const syncRateLimit = () => {
      const now = Date.now();
      const recent = getRecentScanTimestamps(now);
      if (recent.length >= SCAN_RATE_LIMIT_MAX) {
        const secs = Math.max(1, Math.ceil((recent[0] + SCAN_RATE_LIMIT_WINDOW_MS - now) / 1000));
        setCooldownRemaining(secs);
      } else {
        setCooldownRemaining(0);
      }
    };
    syncRateLimit();
    if (cooldownRemaining <= 0) return;
    const timer = setInterval(syncRateLimit, 1000);
    return () => clearInterval(timer);
  }, [cooldownRemaining]);

  const trimmed = sanitizeAuditInput(input);
  void (trimmed.length >= 3 ? detectInput(trimmed) : null);

  const startScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phase === "scanning") return;

    const now = Date.now();
    const recentScans = getRecentScanTimestamps(now);
    if (recentScans.length >= SCAN_RATE_LIMIT_MAX) {
      const waitSeconds = Math.max(
        1,
        Math.ceil((recentScans[0] + SCAN_RATE_LIMIT_WINDOW_MS - now) / 1000),
      );
      setCooldownRemaining(waitSeconds);
      setError(
        `Rate limit active (max ${SCAN_RATE_LIMIT_MAX} scans per minute). Please wait ${waitSeconds}s.`,
      );
      return;
    }

    if (!agreed) {
      setError(
        "Authorization required: confirm inspection authority and review the Data Processing Notice.",
      );
      return;
    }

    const validation = validateAuditInput(input);
    if (!validation.ok) {
      setError(validation.error);
      return;
    }

    const cleanValue = validation.detected.value;
    setInput(cleanValue);
    setError(null);
    recordScanTimestamp(now);
    const updatedScans = getRecentScanTimestamps(now);
    if (updatedScans.length >= SCAN_RATE_LIMIT_MAX) {
      setCooldownRemaining(
        Math.max(1, Math.ceil((updatedScans[0] + SCAN_RATE_LIMIT_WINDOW_MS - now) / 1000)),
      );
    }

    await recordUserConsent("2025.1", "website_scan_consent");
    saveConsentRecord("ScanAuthorized", undefined, "2025.1", cleanValue).catch(() => {});

    const label =
      validation.detected.kind === "url" ? validation.detected.host! : "infrastructure summary";
    setScanned(label.slice(0, 60));
    setPhase("scanning");
    try {
      const result = await runAudit({
        data: { input: cleanValue, scanMode, politechMode },
      });
      setProgress(100);
      setReport(result);
      setPhase("result");

      saveAuditScan(result, selectedFramework, politechMode).catch(() => {});

      if (user?.uid) {
        const computedVerdict =
          result.score >= 80
            ? "COMPLIANT"
            : result.score >= 50
              ? "MODERATE RISK"
              : "CRITICAL NON-COMPLIANT";
        saveUserAudit(user.uid, {
          id: result.auditRefId || result.dbRecordId || `audit_${Date.now()}`,
          domain: result.target,
          score: result.score,
          verdict: computedVerdict,
          criticalFindingsCount: result.criticalLeaks?.length || 0,
          statutoryExceptionsCount: 0,
          reportSummary: result.summary,
          createdAt: new Date().toISOString(),
          reportData: result,
        }).catch(() => {});
      }
    } catch (err) {
      let msg = "Domain analysis failed. Please verify the URL and try again.";
      if (err instanceof Error) {
        msg = err.message;
      }
      setError(msg);
      setPhase("idle");
    }
  };

  const handleCertLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = certLookupInput.trim().toUpperCase();
    if (!/^ASJI-2026-[A-Z0-9]{4,12}$/.test(cleaned)) {
      setCertLookupResult(null);
      setCertLookupError("Enter a valid Audit Reference ID (e.g., ASJI-2026-A1B2C3).");
      return;
    }
    setCertLookupLoading(true);
    setCertLookupError(null);
    setCertLookupResult(null);
    try {
      const found = await lookupAuditScanByRefId(cleaned);
      if (!found) {
        setCertLookupError(`No archived audit record found for ${cleaned}.`);
      } else {
        setCertLookupResult(found);
      }
    } catch {
      setCertLookupError("Certificate lookup unavailable. Please retry.");
    } finally {
      setCertLookupLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-3rem)] bg-transparent text-[#FAF8F5] flex flex-col selection:bg-[#C59B27]/30 selection:text-[#FAF8F5]">
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-6 sm:pt-8 pb-24 md:pb-12 space-y-14 sm:space-y-18">
        {/* Focused Executive Hero & Live Scanner */}
        <HeroEntrance>
          <section className="glass-surface relative flex flex-col items-center justify-center text-center py-9 sm:py-13 px-4 sm:px-8 overflow-hidden shadow-2xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
            />
            <div className="relative z-10 w-full flex flex-col items-center">
              <p className="font-mono text-[11px] font-medium tracking-[0.18em] text-[#C59B27] mb-3">
                IN · EU · UK · US · AE · 15 Privacy Frameworks
              </p>

              <h1 className="font-display font-bold tracking-tight text-[#FAF8F5] max-w-4xl mx-auto">
                Privacy Compliance, Audited.
              </h1>

              <p className="mt-4 max-w-xl mx-auto font-sans text-sm sm:text-base text-zinc-300 leading-relaxed">
                Inspect any public domain for third-party tracking scripts, transport security
                headers, and statutory disclosure gaps in seconds.
              </p>

              {/* Scanner Bar */}
              <div className="mt-8 w-full max-w-3xl mx-auto space-y-4">
                <form onSubmit={startScan} className="space-y-3.5">
                  <div className="glass-inset flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 p-2 shadow-2xl transition-all duration-200 focus-within:border-[#C59B27]/80">
                    <div className="flex flex-col sm:flex-row lg:flex-1 items-stretch sm:items-center gap-2 min-w-0">
                      <div className="flex items-center gap-2 pl-2.5 pr-2 sm:border-r border-[#C59B27]/20 shrink-0">
                        <Globe className="h-4 w-4 text-[#C59B27] shrink-0" />
                        <select
                          aria-label="Select governing privacy jurisdiction"
                          value={selectedFramework}
                          onChange={(e) => setSelectedFramework(e.target.value)}
                          className="w-full sm:w-auto max-w-[220px] bg-transparent font-mono text-xs font-semibold text-[#FAF8F5] outline-none cursor-pointer py-2"
                        >
                          {STATUTORY_FRAMEWORKS.map((fw) => (
                            <option
                              key={fw.id}
                              value={fw.id}
                              className="bg-[#10141E] text-[#FAF8F5]"
                            >
                              {fw.country} ({fw.id.toUpperCase()})
                            </option>
                          ))}
                        </select>
                      </div>

                      <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Enter public domain (e.g., example.com)"
                        aria-label="Target domain URL"
                        className="w-full min-w-0 flex-1 bg-transparent px-3 py-2.5 font-mono text-base sm:text-sm text-[#FAF8F5] placeholder:text-zinc-500 outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={phase === "scanning" || cooldownRemaining > 0}
                      className="btn-gold w-full lg:w-auto min-h-[44px] rounded-lg px-6 py-2.5 font-sans text-sm font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2 shrink-0 whitespace-nowrap"
                    >
                      {phase === "scanning" ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Scanning...</span>
                        </>
                      ) : cooldownRemaining > 0 ? (
                        <>
                          <Lock className="h-4 w-4" />
                          <span>Wait ({cooldownRemaining}s)</span>
                        </>
                      ) : (
                        <>
                          <span>Run Audit</span>
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>
                  </div>

                  {/* Compact Authorization & PoliTech Toggle */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-1 text-left">
                    <div className="flex items-start gap-2.5">
                      <input
                        id="dpdp-scan-authorization"
                        type="checkbox"
                        checked={agreed}
                        onChange={(e) => {
                          setAgreed(e.target.checked);
                          if (e.target.checked && error?.toLowerCase().includes("authorization")) {
                            setError(null);
                          }
                        }}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border border-[#C9A227]/60 bg-[#0D0E11] accent-[#C9A227] cursor-pointer"
                      />
                      <label
                        htmlFor="dpdp-scan-authorization"
                        className="font-sans text-xs text-zinc-400 leading-relaxed cursor-pointer select-none"
                      >
                        I confirm authorization to inspect this public domain under the{" "}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setLegalModalTitle(ITEMIZED_DATA_PROCESSING_NOTICE_TITLE);
                            setLegalModalContent(ITEMIZED_DATA_PROCESSING_NOTICE_CONTENT);
                            setLegalModalOpen(true);
                          }}
                          className="text-[#C9A227] underline underline-offset-2 hover:text-[#DFB842] cursor-pointer"
                        >
                          Data Processing Notice
                        </button>
                        .
                      </label>
                    </div>

                    <label
                      htmlFor="politech-mode-toggle"
                      className="inline-flex items-center gap-2 text-xs font-sans font-medium text-zinc-300 shrink-0 cursor-pointer select-none hover:text-[#DFB842]"
                    >
                      <input
                        id="politech-mode-toggle"
                        type="checkbox"
                        checked={politechMode}
                        onChange={(e) => setPolitechMode(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#C9A227] cursor-pointer"
                      />
                      <span>PoliTech Mode</span>
                    </label>
                  </div>

                  {error && (
                    <div className="flex items-center gap-2 text-xs font-sans text-[#EF4444] bg-[#EF4444]/10 border border-[#EF4444]/30 p-3 rounded-lg text-left">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-zinc-400 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowCertLookup((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-[#C9A227] hover:text-[#DFB842] cursor-pointer transition-colors"
                    >
                      <Award className="h-3.5 w-3.5" />
                      <span>
                        {showCertLookup ? "Hide Certificate Lookup" : "Verify Certificate ID"}
                      </span>
                    </button>
                    <span aria-hidden="true" className="text-zinc-600">
                      ·
                    </span>
                    <span>Zero-retention inspection</span>
                    <span aria-hidden="true" className="text-zinc-600">
                      ·
                    </span>
                    <span>6 scans / min</span>
                  </div>
                </form>

                {showCertLookup && (
                  <div className="glass-inset rounded-xl p-4 text-left space-y-3">
                    <form
                      onSubmit={handleCertLookup}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                    >
                      <input
                        type="text"
                        value={certLookupInput}
                        onChange={(e) => setCertLookupInput(e.target.value)}
                        placeholder="Enter Certificate Ref ID (e.g., ASJI-2026-A1B2C3)"
                        className="flex-1 rounded-md border border-[#C59B27]/25 bg-[#0A0E17]/70 px-3 py-2 font-mono text-xs text-[#FAF8F5] placeholder:text-zinc-500 focus:border-[#C9A227] outline-none uppercase"
                      />
                      <button
                        type="submit"
                        disabled={certLookupLoading}
                        className="min-h-[40px] rounded-md border border-[#C9A227]/60 bg-[#0A0E17]/75 px-4 py-2 font-sans text-xs font-semibold text-[#C9A227] hover:bg-[#C9A227]/10 cursor-pointer disabled:opacity-50"
                      >
                        {certLookupLoading ? "Verifying..." : "Verify"}
                      </button>
                    </form>
                    {certLookupError && <p className="text-xs text-[#EF4444]">{certLookupError}</p>}
                    {certLookupResult && (
                      <div className="rounded-lg border border-[#10B981]/40 bg-[#0A0E17]/80 p-3.5 text-xs space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#FAF8F5]">
                            {certLookupResult.audit_ref_id} · {certLookupResult.domain}
                          </span>
                          <span className="font-mono font-semibold text-[#10B981]">
                            {certLookupResult.compliance_score}/100 ({certLookupResult.verdict})
                          </span>
                        </div>
                        <p className="text-zinc-400">
                          Framework: {certLookupResult.framework.toUpperCase()} · Findings:{" "}
                          {certLookupResult.findings?.length || 0}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        </HeroEntrance>

        {/* Active Scan Loader */}
        {phase === "scanning" && (
          <div ref={scanRef} className="py-10">
            <ScanLoader progress={progress} url={scanned || input} />
          </div>
        )}

        {/* Active Scan Results */}
        {phase === "result" && report && (
          <div ref={resultRef} className="space-y-12 animate-in fade-in duration-500">
            <div className="glass-surface p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row items-center justify-between gap-6 lg:gap-8">
              <div className="space-y-2.5 text-center lg:text-left min-w-0">
                <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold text-[#C9A227]">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Technical Assessment Report</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#FAF8F5] break-words [text-wrap:balance]">
                  Target: <span className="text-[#C9A227]">{report.target}</span>
                </h2>
                <p className="text-xs sm:text-sm font-mono text-zinc-400">
                  Ref ID: <strong className="text-[#C9A227]">{report.auditRefId || "LIVE"}</strong>{" "}
                  · Framework: <strong className="text-[#FAF8F5]">{report.frameworkName}</strong>
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-5 shrink-0">
                <ScoreWheel score={report.score} />
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleDownloadReportPdf}
                    disabled={isDownloadingPdf}
                    className="btn-gold min-h-[42px] rounded-lg px-5 py-2.5 text-xs font-sans font-semibold cursor-pointer flex items-center gap-2"
                  >
                    {isDownloadingPdf ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    <span>Download PDF Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePurge}
                    className="glass-inset w-full min-h-[40px] rounded-lg px-4 py-2 text-xs font-sans text-zinc-300 hover:text-[#FAF8F5] transition-colors cursor-pointer"
                  >
                    New Scan
                  </button>
                </div>
              </div>
            </div>

            <ASJiLetterheadReport
              report={report}
              frameworkId={selectedFramework}
              isPaid={isCodePatchesUnlocked || isLegalUnlocked}
              onOpenUnlockModal={() => handleOpenUnlockModal("full-bundle")}
            />

            <div className="grid gap-8 lg:grid-cols-2">
              <IntermediaryShieldCard report={report} />
              <LocalizationScannerCard
                report={report}
                onOpenRemediationModal={() => handleOpenUnlockModal("full-bundle")}
              />
            </div>

            <RemediationViewer
              report={report}
              isUnlocked={isCodePatchesUnlocked}
              unlockedTier={unlockedTiers[0] || null}
              onOpenUnlockModal={handleOpenUnlockModal}
            />

            <StatutoryLegalSolutionCard
              report={report}
              frameworkId={selectedFramework}
              isUnlocked={isLegalUnlocked}
              unlockedTier={unlockedTiers[0] || null}
              onOpenUnlockModal={handleOpenUnlockModal}
            />
          </div>
        )}

        {/* Concise, Airy Home Showcase (Deep content lives on dedicated pages) */}
        {!report && (
          <div className="space-y-14 sm:space-y-18">
            {/* Key Numbers Strip */}
            <RevealSection>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                {METRICS.map((m) => (
                  <div key={m.label} className="glass-surface px-5 py-6 text-center">
                    <div className="font-display text-3xl sm:text-4xl font-bold text-[#DFB842] tabular-nums">
                      <AnimatedCounter value={m.value} suffix={m.suffix} />
                    </div>
                    <p className="mt-1.5 text-xs sm:text-sm font-sans text-zinc-300">{m.label}</p>
                  </div>
                ))}
              </div>
            </RevealSection>

            {/* Explore Platform Pages */}
            <RevealSection>
              <section className="space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-2">
                    <p className="font-mono text-xs font-medium tracking-[0.14em] text-[#C59B27]">
                      Platform Suite
                    </p>
                    <h2 className="font-display font-bold text-[#FAF8F5]">
                      Explore Dedicated Workspaces
                    </h2>
                  </div>
                  <Link
                    to="/pricing"
                    className="inline-flex items-center gap-1.5 text-sm font-sans font-medium text-[#C59B27] hover:text-[#DFB842] transition-colors shrink-0"
                  >
                    <span>Compare Plans</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>

                <StaggerGrid className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                  {PLATFORM_MODULES.map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <StaggerItem key={mod.to}>
                        <Link to={mod.to} className="block h-full group">
                          <SpecularCard className="glass-surface h-full p-6 flex flex-col justify-between gap-6 transition-colors group-hover:border-[#C59B27]/55">
                            <div className="space-y-4">
                              <div className="flex items-center justify-between">
                                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C59B27]/35 bg-[#07090E]/80 text-[#DFB842]">
                                  <Icon className="h-5 w-5" />
                                </span>
                                <span className="font-mono text-xs text-zinc-500">
                                  {mod.kicker}
                                </span>
                              </div>
                              <div className="space-y-1.5">
                                <h3 className="font-display text-lg font-bold text-[#FAF8F5] group-hover:text-[#DFB842] transition-colors">
                                  {mod.title}
                                </h3>
                                <p className="text-sm text-zinc-300 leading-relaxed">
                                  {mod.summary}
                                </p>
                              </div>
                            </div>
                            <span className="inline-flex items-center gap-1.5 text-xs font-sans font-semibold text-[#C59B27]">
                              <span>Open page</span>
                              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                            </span>
                          </SpecularCard>
                        </Link>
                      </StaggerItem>
                    );
                  })}
                </StaggerGrid>
              </section>
            </RevealSection>

            {/* Concise 3-Step Flow */}
            <RevealSection>
              <section className="glass-surface p-6 sm:p-10 space-y-8">
                <div className="max-w-xl space-y-2">
                  <p className="font-mono text-xs font-medium tracking-[0.14em] text-[#C59B27]">
                    How It Works
                  </p>
                  <h2 className="font-display font-bold text-[#FAF8F5]">
                    Three Steps to Audit Readiness
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                  {WORKFLOW_STEPS.map((step) => (
                    <div
                      key={step.number}
                      className="space-y-2.5 border-t border-[#C59B27]/20 pt-5"
                    >
                      <span className="font-mono text-xs font-semibold text-[#C59B27]">
                        {step.number}
                      </span>
                      <h3 className="font-display text-lg font-bold text-[#FAF8F5]">
                        {step.title}
                      </h3>
                      <p className="text-sm text-zinc-300 leading-relaxed">{step.summary}</p>
                    </div>
                  ))}
                </div>
              </section>
            </RevealSection>

            {/* Quiet Closing CTA */}
            <RevealSection>
              <section className="glass-surface flex flex-col md:flex-row md:items-center justify-between gap-6 px-6 sm:px-8 py-8 sm:py-10">
                <div className="space-y-1.5 max-w-xl">
                  <h2 className="font-display font-bold text-[#FAF8F5]">
                    Need compliance engineering support?
                  </h2>
                  <p className="text-sm text-zinc-300">
                    Review transparent retainer options or reach our Jaipur desk directly.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-center shrink-0">
                  <Link
                    to="/pricing"
                    className="btn-gold inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-6 py-2.5 text-sm font-sans font-semibold"
                  >
                    <span>View Pricing</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/about"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#C59B27]/28 bg-[#07090E]/80 px-6 py-2.5 text-sm font-sans font-medium text-[#FAF8F5] hover:border-[#C59B27]/60 transition-colors"
                  >
                    About the Firm
                  </Link>
                </div>
              </section>
            </RevealSection>
          </div>
        )}
      </main>

      <Footer
        onOpenLegalModal={(title, content) => {
          setLegalModalTitle(title);
          setLegalModalContent(content);
          setLegalModalOpen(true);
        }}
      />

      <LegalModal
        isOpen={legalModalOpen}
        onClose={() => setLegalModalOpen(false)}
        title={legalModalTitle}
        content={legalModalContent}
      />

      <RemediationBillingModal
        isOpen={unlockOpen}
        onClose={() => setUnlockOpen(false)}
        onUnlockSuccess={handleUnlockSuccess}
        report={report}
        frameworkId={selectedFramework}
        initialTier={initialBillingTier}
      />
    </div>
  );
}
