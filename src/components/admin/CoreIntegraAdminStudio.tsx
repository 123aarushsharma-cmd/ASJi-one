import React, { useMemo, useRef, useState } from "react";
import type { User as FirebaseUser } from "firebase/auth";
import {
  Crown,
  Play,
  Loader2,
  FileDown,
  Printer,
  Copy,
  Check,
  Database,
  Code2,
  Scale,
  Layers,
  Plus,
  RotateCcw,
  Trash2,
  Eye,
  EyeOff,
  FileJson,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import type { AuditReport } from "@/lib/audit-types";
import { STATUTORY_FRAMEWORKS } from "@/lib/audit-statutes";
import { generateAutomatedPatches } from "@/lib/remediation-patches";
import {
  FRAMEWORK_TO_STATUTORY_RULE_ID,
  generateStatutoryLegalSolution,
} from "@/lib/statutory-legal-solutions";
import {
  saveAuditScan,
  normalizeDomainName,
  type AuditScanRecord,
  type BulkScanBatch,
  type StatutoryRuleDoc,
} from "@/lib/firestore-service";
import {
  COREINTEGRA_INDUSTRIES,
  CONSENT_LEDGER_SCHEMA_SQL,
  getIndustryRopaRows,
  type CoreIntegraIndustry,
  type RopaFlowRecord,
} from "@/lib/coreintegra-data";
import {
  exportCoreIntegraWhiteLetterheadPdf,
  printCoreIntegraWhiteLetterhead,
} from "@/lib/coreintegra-dossier-export";
import { CoreIntegraSampleDossier } from "@/components/admin/CoreIntegraSampleDossier";

interface CoreIntegraAdminStudioProps {
  runAudit: (args: {
    data: {
      input: string;
      scanMode?: "deep-grounded" | "fast-lite";
      politechMode?: boolean;
      adminIdToken?: string;
    };
  }) => Promise<AuditReport>;
  fbUser: FirebaseUser | null;
  adminEmail: string | null | undefined;
  auditScans: AuditScanRecord[];
  pastBatches: BulkScanBatch[];
  laws: StatutoryRuleDoc[];
  onAuditSaved?: () => void;
}

function synthesizeReportFromLedgerRecord(record: AuditScanRecord): AuditReport {
  return {
    target: record.domain || record.target || "enterprise-client.in",
    originCountry: "India",
    score: typeof record.compliance_score === "number" ? record.compliance_score : 62,
    auditRefId: record.audit_ref_id,
    politechMode: Boolean(record.politech_mode),
    scoreBreakdown: record.score_breakdown,
    summary: `Loaded from Sovereign Audit Ledger (${record.audit_ref_id}) with ${record.findings?.length || 0} recorded findings. Run Live Deep Audit to refresh real-time HTTP headers, TLS, and DNS signals.`,
    inputKind: "url",
    evidence: (record.findings || []).map((f) => `${f.title}: ${f.detail}`),
    scannedAtUtc: record.created_at || new Date().toISOString(),
    provenance: {
      scannedAt: record.created_at || new Date().toISOString(),
      durationMs: 0,
      model: "firestore-audit-ledger",
      method: "live-http-scan",
      confidence: "high",
      confidenceReason: "Loaded from authenticated Firestore audit_scans record.",
      checks: [],
      sources: [],
      limitations: [],
    },
    frameworks: [],
    criticalLeaks: (record.findings || []).map((f) => ({
      title: f.title,
      severity: f.severity,
      detail: f.detail,
    })),
    fineRisk: {
      estimate: record.compliance_score < 60 ? "Up to ₹250 Crore" : "Moderate Statutory Exposure",
      currency: "INR",
      rationale: "Evaluated against DPDP Act 2023 & cross-border privacy statutes.",
    },
    remediation: [],
  };
}

function buildBaselineSampleReport(domain: string, industry: CoreIntegraIndustry): AuditReport {
  const cleanHost = normalizeDomainName(domain) || "fintech-gateway.in";
  return {
    target: cleanHost,
    originCountry: "India",
    score: 58,
    auditRefId: `ASJI-CORE-2026-${industry.slice(0, 3).toUpperCase()}01`,
    politechMode: false,
    summary: `Initial CoreIntegra readiness blueprint for ${cleanHost} (${industry.toUpperCase()}). Run a Live Deep Audit above to inspect real-time HTTP headers, third-party trackers, SSL/TLS, and DNS records.`,
    inputKind: "url",
    evidence: [
      "Missing Content-Security-Policy header on root HTTP response",
      "Missing Strict-Transport-Security preload header",
      "Pre-consent analytics/telemetry scripts evaluated prior to opt-in",
      "Grievance Redressal Officer designation requires Sec. 13 footer charter",
    ],
    limitedScanDetails: {
      httpsWorks: true,
      securityHeaders: {
        "Content-Security-Policy": null,
        "Strict-Transport-Security": null,
        "Referrer-Policy": null,
        "X-Frame-Options": null,
        "X-Content-Type-Options": "nosniff",
      },
      dnsRecords: {
        spf: "v=spf1 ~all",
        dmarc: null,
      },
    },
    provenance: {
      scannedAt: new Date().toISOString(),
      durationMs: 0,
      model: "coreintegra-blueprint",
      method: "live-http-scan",
      confidence: "medium",
      confidenceReason: "Baseline blueprint pending fresh live scan.",
      checks: [],
      sources: [],
      limitations: [],
    },
    frameworks: [],
    criticalLeaks: [
      {
        title: "Missing Content-Security-Policy & HSTS Enforcement",
        severity: "high",
        detail: "Security hardening headers must be applied at server/edge gateway.",
      },
      {
        title: "Unconsented Pre-Load Analytics Telemetry",
        severity: "critical",
        detail: "Non-essential tracking scripts must wait for DPDP Sec. 6 affirmative consent.",
      },
    ],
    fineRisk: {
      estimate: "Up to ₹250 Crore",
      currency: "INR",
      rationale: "India DPDP Act 2023 Sec. 6 & Sec. 8(5) statutory exposure.",
    },
    remediation: [],
  };
}

export function CoreIntegraAdminStudio({
  runAudit,
  fbUser,
  auditScans,
  pastBatches,
  laws,
  onAuditSaved,
}: CoreIntegraAdminStudioProps) {
  const [targetInput, setTargetInput] = useState("fintech-gateway.in");
  const [industry, setIndustry] = useState<CoreIntegraIndustry>("fintech");
  const [frameworkId, setFrameworkId] = useState("ind-dpdp");
  const [clientOrgName, setClientOrgName] = useState("Sovereign Enterprise Client Ltd.");
  const [showSampleWatermark, setShowSampleWatermark] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const [activeReport, setActiveReport] = useState<AuditReport>(() =>
    buildBaselineSampleReport("fintech-gateway.in", "fintech"),
  );

  const [ropaRows, setRopaRows] = useState<RopaFlowRecord[]>(() =>
    getIndustryRopaRows("fintech", "fintech-gateway.in"),
  );

  const [customSec5Notice, setCustomSec5Notice] = useState("");
  const [customSec13Notice, setCustomSec13Notice] = useState("");

  const [studioTab, setStudioTab] = useState<"ropa" | "notices" | "patches" | "letterhead">(
    "letterhead",
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const dossierHostRef = useRef<HTMLDivElement>(null);

  const liveRule = useMemo(() => {
    const mappedId = FRAMEWORK_TO_STATUTORY_RULE_ID[frameworkId] || frameworkId;
    return laws.find((l) => l.id === mappedId || l.id === frameworkId) || null;
  }, [laws, frameworkId]);

  const legalSuite = useMemo(
    () => generateStatutoryLegalSolution(activeReport, frameworkId, liveRule),
    [activeReport, frameworkId, liveRule],
  );

  const patches = useMemo(() => generateAutomatedPatches(activeReport), [activeReport]);

  const batchItemsWithReports = useMemo(() => {
    const collected: { label: string; domain: string; report: AuditReport }[] = [];
    for (const batch of pastBatches) {
      for (const item of batch.items || []) {
        if (item.reportData) {
          collected.push({
            label: `${item.domain} (${item.score}/100 · ${batch.title})`,
            domain: item.domain,
            report: item.reportData,
          });
        }
      }
    }
    return collected;
  }, [pastBatches]);

  const handleIndustrySwitch = (nextIndustry: CoreIntegraIndustry) => {
    setIndustry(nextIndustry);
    setRopaRows(getIndustryRopaRows(nextIndustry, activeReport.target || targetInput));
  };

  const handleRunLiveScan = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = normalizeDomainName(targetInput);
    if (!cleaned || !cleaned.includes(".")) {
      toast.error("Enter a valid domain (e.g. client-domain.com)");
      return;
    }

    setIsScanning(true);
    try {
      const adminIdToken = fbUser ? await fbUser.getIdToken().catch(() => undefined) : undefined;
      const report = await runAudit({
        data: { input: cleaned, scanMode: "deep-grounded", adminIdToken },
      });
      setActiveReport(report);
      setTargetInput(cleaned);
      setRopaRows(getIndustryRopaRows(industry, cleaned));
      saveAuditScan(report, frameworkId, false)
        .then(() => {
          if (onAuditSaved) onAuditSaved();
        })
        .catch(() => {});
      toast.success(`Live CoreIntegra scan completed for ${cleaned}`, {
        description: `Compliance Score: ${report.score}/100 · Ready for unlocked Dossier export`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Live domain scan failed";
      toast.error(msg);
    } finally {
      setIsScanning(false);
    }
  };

  const handleLoadFromScanRecord = (auditRefId: string) => {
    const match = auditScans.find((s) => s.audit_ref_id === auditRefId);
    if (!match) return;
    const synthesized = synthesizeReportFromLedgerRecord(match);
    setActiveReport(synthesized);
    setTargetInput(match.domain);
    setRopaRows(getIndustryRopaRows(industry, match.domain));
    toast.success(`Loaded ${match.domain} (${match.audit_ref_id}) into CoreIntegra Studio`);
  };

  const handleLoadFromBatchReport = (indexStr: string) => {
    const idx = Number(indexStr);
    const entry = batchItemsWithReports[idx];
    if (!entry) return;
    setActiveReport(entry.report);
    setTargetInput(entry.domain);
    setRopaRows(getIndustryRopaRows(industry, entry.domain));
    toast.success(`Loaded full telemetry for ${entry.domain} from Bulk Reconnaissance`);
  };

  const handleCopyText = (id: string, text: string, label: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success(`Copied ${label}`);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const handleExportPdfDossier = async () => {
    const targetEl =
      document.getElementById("coreintegra-white-letterhead-dossier") || dossierHostRef.current;
    if (!targetEl) {
      toast.error("Switch to Letterhead Dossier tab or wait for preview to mount.");
      return;
    }
    setIsExportingPdf(true);
    try {
      const ok = await exportCoreIntegraWhiteLetterheadPdf(
        targetEl,
        activeReport.target || targetInput,
      );
      if (ok) {
        toast.success("Official White-Body CoreIntegra PDF Dossier Exported");
      }
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintDossier = () => {
    const targetEl =
      document.getElementById("coreintegra-white-letterhead-dossier") || dossierHostRef.current;
    if (!targetEl) return;
    printCoreIntegraWhiteLetterhead(targetEl, activeReport.target || targetInput);
  };

  const handleExportGovernanceJson = () => {
    const payload = {
      exportedAtUtc: new Date().toISOString(),
      product: "ASJi One — CoreIntegra Governance Pack",
      clientOrganization: clientOrgName,
      targetDomain: activeReport.target,
      industry,
      frameworkId,
      auditReport: activeReport,
      ropaMatrix: ropaRows,
      consentLedgerSql: CONSENT_LEDGER_SCHEMA_SQL,
      tailoredLegalNotices: {
        sec5PrivacyNotice: customSec5Notice || legalSuite.samplePrivacyPolicy,
        sec13GrievanceCharter: customSec13Notice || legalSuite.sampleGrievanceCharter,
      },
      remediationPatches: patches,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ASJi_CoreIntegra_Governance_Pack_${normalizeDomainName(activeReport.target || "export")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Unredacted CoreIntegra Governance Pack JSON exported");
  };

  const handleUpdateRopaRow = (id: string, field: keyof RopaFlowRecord, value: string) => {
    setRopaRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const handleAddRopaRow = () => {
    setRopaRows((prev) => [
      ...prev,
      {
        id: `ropa-custom-${Date.now().toString().slice(-5)}`,
        businessVertical: "Custom Enterprise Workflow",
        processingPurpose: "Specified User Processing Purpose",
        dataCategories: "Email, Identifier, Audit Telemetry",
        lawfulBasis: "DPDP Sec. 6(1) Explicit Consent",
        retentionPeriod: "3 Years or Sec. 6(4) Withdrawal",
        crossBorderZone: "India Sovereign Cloud",
        autoPurgeRule: "Automated lifecycle purge on retention expiry",
      },
    ]);
  };

  return (
    <div className="space-y-6 font-mono text-xs">
      <div className="rounded-xl border border-[#DFB842]/45 bg-[#090B0E] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#262932] pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded border border-[#10B981]/45 bg-[#10B981]/12 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#10B981]">
              <Crown className="h-3.5 w-3.5" />
              <span>Admin Citadel Exclusive · 100% Unlocked Governance &amp; Dossier Export</span>
            </div>
            <h3 className="mt-2 font-display text-xl sm:text-2xl font-bold text-[#FAF8F5]">
              CoreIntegra Enterprise Suite &amp; White-Body Letterhead Dossier Generator
            </h3>
            <p className="mt-1 font-sans text-xs text-[#9CA3AF]">
              Run real-time deep inspections or load saved audits to generate customized, unredacted
              CoreIntegra Governance Packs, Code Patches, DPDP Sec. 5/13 Notices, and 4-page
              official white-body A4 Print/PDF dossiers for free.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportGovernanceJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#262932] bg-[#15171C] px-3.5 py-2.5 text-[#FAF8F5] hover:border-[#DFB842] transition-colors cursor-pointer"
            >
              <FileJson className="h-4 w-4 text-[#DFB842]" />
              <span>Export Pack JSON</span>
            </button>
            <button
              type="button"
              onClick={handlePrintDossier}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFB842]/50 bg-[#15171C] px-3.5 py-2.5 text-[#DFB842] hover:bg-[#DFB842]/15 transition-colors cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Print Letterhead</span>
            </button>
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={handleExportPdfDossier}
              className="btn-gold inline-flex items-center gap-2 rounded-lg px-4 py-2.5 font-bold cursor-pointer disabled:opacity-50"
            >
              {isExportingPdf ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Rendering 4 A4 Pages...</span>
                </>
              ) : (
                <>
                  <FileDown className="h-4 w-4" />
                  <span>Export White-Body PDF</span>
                </>
              )}
            </button>
          </div>
        </div>

        <form
          onSubmit={handleRunLiveScan}
          className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end"
        >
          <div className="lg:col-span-4 space-y-1">
            <label className="block text-[10px] uppercase tracking-wider text-[#9CA3AF]">
              Target Domain (Live Real-Time Scan)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                placeholder="e.g. client-domain.com"
                className="flex-1 rounded-lg border border-[#262932] bg-[#15171C] px-3 py-2 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
              />
              <button
                type="submit"
                disabled={isScanning}
                className="btn-gold inline-flex items-center gap-1.5 rounded-lg px-4 py-2 font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isScanning ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Scanning...</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>Run Live Audit</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-1">
            <label className="block text-[10px] uppercase tracking-wider text-[#9CA3AF]">
              Or Load From Firestore Audit Ledger ({auditScans.length})
            </label>
            <select
              defaultValue=""
              onChange={(e) => handleLoadFromScanRecord(e.target.value)}
              className="w-full rounded-lg border border-[#262932] bg-[#15171C] px-3 py-2 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
            >
              <option value="" disabled>
                Select recorded audit_scans entry...
              </option>
              {auditScans.slice(0, 40).map((s) => (
                <option key={s.audit_ref_id} value={s.audit_ref_id}>
                  {s.domain} · {s.compliance_score}/100 ({s.audit_ref_id})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4 space-y-1">
            <label className="block text-[10px] uppercase tracking-wider text-[#9CA3AF]">
              Or Load From Bulk Recon Batches ({batchItemsWithReports.length})
            </label>
            <select
              defaultValue=""
              onChange={(e) => handleLoadFromBatchReport(e.target.value)}
              className="w-full rounded-lg border border-[#262932] bg-[#15171C] px-3 py-2 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
            >
              <option value="" disabled>
                Select full telemetry bulk scan item...
              </option>
              {batchItemsWithReports.slice(0, 40).map((item, idx) => (
                <option key={`${item.domain}-${idx}`} value={idx}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="space-y-1">
            <label className="block text-[10px] uppercase tracking-wider text-[#9CA3AF]">
              Industry Vertical (Maps RoPA &amp; DPIA)
            </label>
            <select
              value={industry}
              onChange={(e) => handleIndustrySwitch(e.target.value as CoreIntegraIndustry)}
              className="w-full rounded-lg border border-[#262932] bg-[#15171C] px-3 py-2 text-xs text-[#FAF8F5]"
            >
              {COREINTEGRA_INDUSTRIES.map((ind) => (
                <option key={ind.id} value={ind.id}>
                  {ind.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] uppercase tracking-wider text-[#9CA3AF]">
              Primary Legal Notice Statute
            </label>
            <select
              value={frameworkId}
              onChange={(e) => setFrameworkId(e.target.value)}
              className="w-full rounded-lg border border-[#262932] bg-[#15171C] px-3 py-2 text-xs text-[#FAF8F5]"
            >
              {STATUTORY_FRAMEWORKS.map((fw) => (
                <option key={fw.id} value={fw.id}>
                  {fw.country} — {fw.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] uppercase tracking-wider text-[#9CA3AF]">
              Client Entity Name (On Letterhead)
            </label>
            <input
              type="text"
              value={clientOrgName}
              onChange={(e) => setClientOrgName(e.target.value)}
              className="w-full rounded-lg border border-[#262932] bg-[#15171C] px-3 py-2 text-xs text-[#FAF8F5]"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] uppercase tracking-wider text-[#9CA3AF]">
              Sample Diagonal Watermark Overlay
            </label>
            <button
              type="button"
              onClick={() => setShowSampleWatermark((v) => !v)}
              className={`w-full rounded-lg border px-3 py-2 flex items-center justify-between cursor-pointer transition-colors ${
                showSampleWatermark
                  ? "border-[#DFB842] bg-[#DFB842]/15 text-[#DFB842]"
                  : "border-[#262932] bg-[#15171C] text-[#9CA3AF]"
              }`}
            >
              <span>
                {showSampleWatermark
                  ? "SAMPLE — CONFIDENTIAL REVIEW (ON)"
                  : "Watermark Disabled (Clean)"}
              </span>
              {showSampleWatermark ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {[
          {
            id: "letterhead" as const,
            label: "Official 4-Page White-Body Letterhead Dossier",
            icon: Sparkles,
          },
          {
            id: "ropa" as const,
            label: `Customize RoPA Table (${ropaRows.length})`,
            icon: Layers,
          },
          {
            id: "patches" as const,
            label: `Unredacted Code Patches (${patches.length})`,
            icon: Code2,
          },
          {
            id: "notices" as const,
            label: "DPDP Sec. 5/13 Legal Notices & Ledger SQL",
            icon: Scale,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = studioTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStudioTab(tab.id)}
              className={`px-4 py-2 rounded-lg flex items-center gap-2 cursor-pointer transition-colors ${
                active
                  ? "bg-[#DFB842] text-[#090B0E] font-bold"
                  : "border border-[#262932] bg-[#15171C] text-[#9CA3AF] hover:text-[#FAF8F5]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {studioTab === "ropa" && (
        <div className="rounded-xl border border-[#262932] bg-[#15171C] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="font-display text-lg font-bold text-[#FAF8F5]">
                Editable RoPA &amp; Data-Flow Mapper (Updates Page 2 of Dossier Live)
              </h4>
              <p className="font-sans text-xs text-[#9CA3AF]">
                Tailor business verticals, data categories, retention periods, and auto-purge rules
                before exporting the PDF dossier.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setRopaRows(getIndustryRopaRows(industry, activeReport.target || targetInput))
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-[#9CA3AF] hover:text-[#FAF8F5] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Industry Default</span>
              </button>
              <button
                type="button"
                onClick={handleAddRopaRow}
                className="btn-gold inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-bold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add RoPA Row</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {ropaRows.map((row) => (
              <div
                key={row.id}
                className="rounded-lg border border-[#262932] bg-[#0D0E11] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={row.businessVertical}
                    onChange={(e) =>
                      handleUpdateRopaRow(row.id, "businessVertical", e.target.value)
                    }
                    className="flex-1 rounded border border-[#262932] bg-[#15171C] px-2.5 py-1.5 font-bold text-[#FAF8F5]"
                  />
                  <button
                    type="button"
                    onClick={() => setRopaRows((prev) => prev.filter((r) => r.id !== row.id))}
                    className="rounded border border-[#EF4444]/40 bg-[#EF4444]/10 p-1.5 text-[#EF4444] cursor-pointer"
                    aria-label="Delete RoPA Row"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={row.dataCategories}
                    onChange={(e) => handleUpdateRopaRow(row.id, "dataCategories", e.target.value)}
                    placeholder="Data Categories"
                    className="rounded border border-[#262932] bg-[#15171C] px-2.5 py-1.5 text-[11px] text-zinc-300"
                  />
                  <input
                    type="text"
                    value={row.lawfulBasis}
                    onChange={(e) => handleUpdateRopaRow(row.id, "lawfulBasis", e.target.value)}
                    placeholder="DPDP Lawful Basis"
                    className="rounded border border-[#262932] bg-[#15171C] px-2.5 py-1.5 text-[11px] text-[#10B981]"
                  />
                  <input
                    type="text"
                    value={row.retentionPeriod}
                    onChange={(e) => handleUpdateRopaRow(row.id, "retentionPeriod", e.target.value)}
                    placeholder="Retention Period"
                    className="rounded border border-[#262932] bg-[#15171C] px-2.5 py-1.5 text-[11px] text-zinc-300"
                  />
                  <input
                    type="text"
                    value={row.crossBorderZone}
                    onChange={(e) => handleUpdateRopaRow(row.id, "crossBorderZone", e.target.value)}
                    placeholder="Cross-Border Residency"
                    className="rounded border border-[#262932] bg-[#15171C] px-2.5 py-1.5 text-[11px] text-[#DFB842]"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {studioTab === "patches" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {patches.map((patch) => (
            <div
              key={patch.id}
              className="rounded-xl border border-[#262932] bg-[#15171C] overflow-hidden flex flex-col"
            >
              <div className="flex items-center justify-between border-b border-[#262932] bg-[#0D0E11] px-4 py-3">
                <div>
                  <div className="font-bold text-[#FAF8F5]">{patch.title}</div>
                  <div className="text-[10px] text-[#DFB842]">{patch.filename}</div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyText(patch.id, patch.code, patch.filename)}
                  className="inline-flex items-center gap-1.5 rounded border border-[#DFB842]/50 bg-[#15171C] px-3 py-1.5 text-[11px] text-[#DFB842] hover:bg-[#DFB842]/15 cursor-pointer"
                >
                  {copiedId === patch.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#10B981]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Patch</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 text-[11px] text-zinc-300 overflow-x-auto max-h-72 leading-relaxed">
                {patch.code}
              </pre>
            </div>
          ))}
        </div>
      )}

      {studioTab === "notices" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#262932] bg-[#15171C] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-bold text-[#DFB842]">
                  DPDP Section 5 Privacy Notice (Editable Override)
                </label>
                <button
                  type="button"
                  onClick={() => setCustomSec5Notice("")}
                  className="text-[10px] text-[#9CA3AF] hover:text-[#FAF8F5] flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Reset Auto-Generated</span>
                </button>
              </div>
              <textarea
                rows={11}
                value={customSec5Notice || legalSuite.samplePrivacyPolicy}
                onChange={(e) => setCustomSec5Notice(e.target.value)}
                className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] p-3 text-xs text-[#FAF8F5] font-sans leading-relaxed"
              />
            </div>

            <div className="rounded-xl border border-[#262932] bg-[#15171C] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <label className="font-bold text-[#DFB842]">
                  DPDP Section 13 Grievance Officer Notice (Editable Override)
                </label>
                <button
                  type="button"
                  onClick={() => setCustomSec13Notice("")}
                  className="text-[10px] text-[#9CA3AF] hover:text-[#FAF8F5] flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Reset Auto-Generated</span>
                </button>
              </div>
              <textarea
                rows={11}
                value={customSec13Notice || legalSuite.sampleGrievanceCharter}
                onChange={(e) => setCustomSec13Notice(e.target.value)}
                className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] p-3 text-xs text-[#FAF8F5] font-sans leading-relaxed"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#262932] bg-[#15171C] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-[#DFB842]">
                <Database className="h-4 w-4" />
                <span>CoreIntegra Immutable Consent Ledger PostgreSQL Schema (Unlocked)</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleCopyText("sql-schema", CONSENT_LEDGER_SCHEMA_SQL, "Consent Ledger SQL")
                }
                className="inline-flex items-center gap-1.5 rounded border border-[#DFB842]/50 bg-[#0D0E11] px-3 py-1.5 text-[11px] text-[#DFB842] cursor-pointer"
              >
                {copiedId === "sql-schema" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#10B981]" />
                    <span>Copied SQL</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy SQL Schema</span>
                  </>
                )}
              </button>
            </div>
            <pre className="rounded-lg border border-[#262932] bg-[#0D0E11] p-4 text-[11px] text-zinc-300 overflow-x-auto">
              {CONSENT_LEDGER_SCHEMA_SQL}
            </pre>
          </div>
        </div>
      )}

      <div ref={dossierHostRef} className={studioTab === "letterhead" ? "block" : "sr-only"}>
        <div className="rounded-xl border border-[#DFB842]/45 bg-[#15171C] p-4 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-[#DFB842] font-bold uppercase tracking-wider">
              Live 4-Page Canonical A4 (794px) White-Body Executive Print Preview
            </span>
            <span className="text-[#9CA3AF]">
              Target: <strong className="text-[#FAF8F5]">{activeReport.target}</strong> · Score:{" "}
              <strong className="text-[#10B981]">{activeReport.score}/100</strong>
            </span>
          </div>

          <CoreIntegraSampleDossier
            report={activeReport}
            industry={industry}
            clientOrgName={clientOrgName}
            frameworkId={frameworkId}
            ropaRows={ropaRows}
            customSec5Notice={customSec5Notice}
            customSec13Notice={customSec13Notice}
            showSampleWatermark={showSampleWatermark}
          />
        </div>
      </div>
    </div>
  );
}
