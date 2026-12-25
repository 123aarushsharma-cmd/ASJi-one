import { createFileRoute } from "@tanstack/react-router";
import React, { useMemo, useState } from "react";
import {
  Gavel,
  Sparkles,
  ShieldCheck,
  Upload,
  Trash2,
  Copy,
  Check,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileText,
  Briefcase,
  Building2,
  Workflow,
  IndianRupee,
  Calendar,
  Loader2,
  FileCheck2,
  Lock,
  Mail,
  Phone,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { Footer } from "@/components/Footer";
import { LegalModal } from "@/components/LegalModal";
import { HeroEntrance, RevealSection } from "@/components/MotionPrimitives";
import { downloadAdrDocx } from "@/lib/adr-docx";
import {
  compileArbitrationBundle,
  scanDisputeClauseAndMsme,
  buildOdrSettlementPacket,
  redactOdrPiiLocally,
  SAMPLE_ARBITRATION_CASE,
  SAMPLE_CLAUSE_SCAN_CASE,
  SAMPLE_ODR_INTAKE,
  type AdrRoleTab,
  type ClientPiiRedactionResult,
  type OdrIntakeInput,
} from "@/lib/adr-engine";
import {
  compileClientAdrBundlePdf,
  exportClauseAuditReportPdf,
  exportOdrSettlementPacketPdf,
  triggerUint8PdfDownload,
  type ClientCompiledBundleResult,
} from "@/lib/adr-pdf-engine";

const ADR_SAFE_HARBOR_DISCLAIMER =
  "ASJi ADR Suite provides deterministic document automation, pagination, and statutory research workflows. It does not constitute legal representation or formal adjudication; parties are advised to have final instruments vetted by an enrolled advocate.";

export const Route = createFileRoute("/adr")({
  head: () => ({
    meta: [
      { title: "ASJi One — ADR Suite | Arbitration, MSME Recovery & ODR Workbench" },
      {
        name: "description",
        content:
          "ASJi Web and Legal Solution ADR Suite: Client-side Arbitration E-Bundle & Chronology (pdf-lib Bates stamping), Dispute-Clause & MSMED Sec. 15–19 Scanner, and ODR DPDP Sec. 8(5) PII Redactor.",
      },
    ],
  }),
  component: AdrSuitePage,
});

const ADR_TAB_ORDER: readonly AdrRoleTab[] = ["ebundle", "clause-msme", "odr-packet"];

const adrTabSlideVariants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 28 : -28,
  }),
  center: {
    opacity: 1,
    x: 0,
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -28 : 28,
  }),
};

async function extractReadableTextInBrowser(file: File): Promise<string> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    const ab = await file.arrayBuffer();
    const res = await mammoth.extractRawText({ arrayBuffer: ab });
    return res.value || "";
  }
  if (
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".csv") ||
    lower.endsWith(".json")
  ) {
    return file.text();
  }
  return `[Local File: ${file.name} (${Math.round(file.size / 1024)} KB)]`;
}

function AdrSuitePage() {
  const [roleTab, setRoleTab] = useState<AdrRoleTab>("ebundle");
  const [tabDirection, setTabDirection] = useState<number>(1);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalModalTitle, setLegalModalTitle] = useState("");
  const [legalModalContent, setLegalModalContent] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // ------------------------------------------------------------------
  // TAB 1 STATE: CLIENT-SIDE ARBITRATION E-BUNDLE & CHRONOLOGY (pdf-lib)
  // ------------------------------------------------------------------
  const [caseTitle, setCaseTitle] = useState(SAMPLE_ARBITRATION_CASE.caseTitle);
  const [seatJurisdiction, setSeatJurisdiction] = useState(
    SAMPLE_ARBITRATION_CASE.seatJurisdiction,
  );
  const [pleadingsCompletedIso, setPleadingsCompletedIso] = useState(
    SAMPLE_ARBITRATION_CASE.pleadingsCompletedIso,
  );
  const [orderMode, setOrderMode] = useState<"chronological" | "custom">("chronological");
  const [bundleInputText, setBundleInputText] = useState(SAMPLE_ARBITRATION_CASE.rawText);
  const [stagedPdfFiles, setStagedPdfFiles] = useState<File[]>([]);
  const [bundleLoading, setBundleLoading] = useState(false);
  const [compiledPdfBundle, setCompiledPdfBundle] = useState<ClientCompiledBundleResult | null>(
    null,
  );

  // ------------------------------------------------------------------
  // TAB 2 STATE: CLIENT-SIDE DISPUTE-CLAUSE & MSME RECOVERY (6 STATUTES)
  // ------------------------------------------------------------------
  const [clauseText, setClauseText] = useState(SAMPLE_CLAUSE_SCAN_CASE.clauseText);
  const [principalInr, setPrincipalInr] = useState<number>(SAMPLE_CLAUSE_SCAN_CASE.principalInr);
  const [daysOverdue, setDaysOverdue] = useState<number>(SAMPLE_CLAUSE_SCAN_CASE.daysOverdue);
  const [rbiBankRatePct, setRbiBankRatePct] = useState<number>(
    SAMPLE_CLAUSE_SCAN_CASE.rbiBankRatePct,
  );
  const [uploadedClauseFileName, setUploadedClauseFileName] = useState<string | null>(null);
  const [clausePdfExporting, setClausePdfExporting] = useState(false);

  // ------------------------------------------------------------------
  // TAB 3 STATE: CLIENT-SIDE ODR INTAKE & DPDP SEC. 8(5) PII REDACTOR
  // ------------------------------------------------------------------
  const [odrInput, setOdrInput] = useState<OdrIntakeInput>(SAMPLE_ODR_INTAKE);
  const [bulkNoticesText, setBulkNoticesText] = useState(
    `NovaTech Components LLP (PAN AABCN4821F) | Vanguard Retail Systems | INR 740000 | Invoice INV-019 Aadhaar 4321 8765 9012 Acct 998877665544 IFSC HDFC0001234\nNovaTech Components LLP | Vanguard Retail Systems | INR 500000 | Retainer Settlement Tranche II`,
  );
  const [odrNoticeFiles, setOdrNoticeFiles] = useState<File[]>([]);
  const [odrRedactionResult, setOdrRedactionResult] = useState<ClientPiiRedactionResult | null>(
    null,
  );
  const [odrPdfExporting, setOdrPdfExporting] = useState(false);

  const handleSwitchRoleTab = (nextTab: AdrRoleTab) => {
    if (nextTab === roleTab) return;
    const currentIdx = ADR_TAB_ORDER.indexOf(roleTab);
    const nextIdx = ADR_TAB_ORDER.indexOf(nextTab);
    setTabDirection(nextIdx >= currentIdx ? 1 : -1);
    setRoleTab(nextTab);
  };

  const compiledBundle = useMemo(
    () =>
      compileArbitrationBundle(
        caseTitle,
        seatJurisdiction,
        pleadingsCompletedIso,
        bundleInputText,
        stagedPdfFiles.map((f) => f.name),
      ),
    [caseTitle, seatJurisdiction, pleadingsCompletedIso, bundleInputText, stagedPdfFiles],
  );

  const clauseScanResult = useMemo(
    () => scanDisputeClauseAndMsme(clauseText, principalInr, daysOverdue, rbiBankRatePct),
    [clauseText, principalInr, daysOverdue, rbiBankRatePct],
  );

  const odrPacket = useMemo(() => buildOdrSettlementPacket(odrInput), [odrInput]);
  const liveRedactionSummary = useMemo(
    () => odrRedactionResult ?? redactOdrPiiLocally(bulkNoticesText),
    [odrRedactionResult, bulkNoticesText],
  );

  const handleCopy = (id: string, text: string, label: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success(`Copied ${label}`);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  // ------------------------------------------------------------------
  // CLIENT-SIDE WORKBENCH ACTIONS (ARBITRATION ACT SEC. 42A LOCAL)
  // ------------------------------------------------------------------
  const handleCompileLocalBundle = async () => {
    setBundleLoading(true);
    try {
      const result = await compileClientAdrBundlePdf({
        caseTitle,
        seatJurisdiction,
        pleadingsCompletedIso,
        orderMode,
        bundleModel: compiledBundle,
        uploadedFiles: stagedPdfFiles,
      });
      setCompiledPdfBundle(result);
      toast.success(
        `Compiled ${result.totalPages}-page hyperlinked Bates PDF locally (${result.batesRange})`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Local E-Bundle compilation failed");
    } finally {
      setBundleLoading(false);
    }
  };

  const handleBundleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const pdfs = Array.from(files).filter((f) => f.name.toLowerCase().endsWith(".pdf"));
    if (pdfs.length === 0) {
      toast.error("Please select valid .pdf exhibit files for local Bates merging.");
      e.target.value = "";
      return;
    }
    setStagedPdfFiles((prev) => {
      const existingNames = new Set(prev.map((x) => x.name));
      return [...prev, ...pdfs.filter((p) => !existingNames.has(p.name))];
    });
    setCompiledPdfBundle(null);
    toast.success(`${pdfs.length} PDF exhibit(s) staged locally in browser memory`);
    e.target.value = "";
  };

  const handleClauseFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await extractReadableTextInBrowser(file);
      if (text.trim().length > 10 && !text.startsWith("[Local File:")) {
        setClauseText(text);
        setUploadedClauseFileName(file.name);
        toast.success(`Parsed ${file.name} locally in browser (zero server upload)`);
      } else {
        setUploadedClauseFileName(file.name);
        toast.info(
          `Loaded ${file.name}. For scanned PDFs, paste the clause text below to run deterministic checks.`,
        );
      }
    } catch {
      toast.error("Could not extract text locally from file. Please paste clause text.");
    } finally {
      e.target.value = "";
    }
  };

  const handleExportClauseAuditPdf = async () => {
    setClausePdfExporting(true);
    try {
      const bytes = await exportClauseAuditReportPdf({
        matterRef: `SCORE-${clauseScanResult.readinessScore}-MSME`,
        scanResult: clauseScanResult,
        disclaimer: ADR_SAFE_HARBOR_DISCLAIMER,
      });
      triggerUint8PdfDownload(
        bytes,
        `ASJi_Clause_MSME_Audit_SCORE-${clauseScanResult.readinessScore}.pdf`,
      );
      toast.success("Downloaded crisp A4 Dispute-Clause & MSME Audit PDF");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate A4 Audit PDF");
    } finally {
      setClausePdfExporting(false);
    }
  };

  const handleRedactLocally = async (overrideFiles?: File[]) => {
    const filesToRead = overrideFiles ?? odrNoticeFiles;
    let combinedSource = bulkNoticesText;
    if (filesToRead.length > 0) {
      const fileChunks = await Promise.all(filesToRead.map((f) => extractReadableTextInBrowser(f)));
      combinedSource = [bulkNoticesText, ...fileChunks].filter(Boolean).join("\n");
    }
    const redaction = redactOdrPiiLocally(combinedSource);
    setBulkNoticesText(redaction.redactedText);
    setOdrRedactionResult(redaction);
    toast.success(
      `Masked ${redaction.totalSensitiveTokensRedacted} PII token(s) locally under DPDP Sec. 8(5)`,
    );
  };

  const handleOdrFilesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const arr = Array.from(files);
    setOdrNoticeFiles(arr);
    await handleRedactLocally(arr);
    e.target.value = "";
  };

  const handleExportOdrPdf = async () => {
    setOdrPdfExporting(true);
    try {
      const bytes = await exportOdrSettlementPacketPdf({
        intake: odrInput,
        packet: odrPacket,
        redactionCounts: {
          aadhaar: liveRedactionSummary.aadhaarRedacted,
          pan: liveRedactionSummary.panRedacted,
          bankOrIfsc: liveRedactionSummary.bankAccountsRedacted + liveRedactionSummary.ifscRedacted,
        },
        sec21Notice: odrPacket.sec21InvocationNotice,
        mediationAgreement: odrPacket.sec30SettlementAgreement,
        disclaimer: ADR_SAFE_HARBOR_DISCLAIMER,
      });
      triggerUint8PdfDownload(bytes, `${odrPacket.packetId}_ODR_Settlement_Packet.pdf`);
      toast.success(`Downloaded A4 ODR & Mediation Packet PDF (${odrPacket.packetId})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate A4 ODR PDF");
    } finally {
      setOdrPdfExporting(false);
    }
  };

  const handleDownloadOdrJson = () => {
    const payload = {
      generatedBy: "ASJi Web and Legal Solution — Client-Side ADR Suite",
      confidentialityPolicy:
        "Arbitration Act Sec. 42A Local Browser Processing · DPDP Sec. 8(5) PII Masked",
      redactionSummary: liveRedactionSummary,
      redactedBulkNotices: bulkNoticesText,
      packet: odrPacket,
      intake: odrInput,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${odrPacket.packetId}_ODR_Packet.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${odrPacket.packetId} ODR Packet JSON`);
  };

  const handleDownloadBundleDocx = () => {
    const indexRows = compiledPdfBundle?.exhibitRows ?? compiledBundle.documents;
    downloadAdrDocx(
      {
        title: caseTitle || "Commercial Arbitration E-Bundle & Chronology",
        subtitle: `Seat & Jurisdiction: ${seatJurisdiction}`,
        referenceId: compiledBundle.bundleRefId,
        sections: [
          {
            heading: "Statutory Deadlines (Arbitration & Conciliation Act, 1996)",
            lines: [
              `Sec. 23(4) Pleadings Completion Date: ${compiledBundle.pleadingsCompletedIso}`,
              `Sec. 29A(1) Mandatory 12-Month Award Deadline: ${compiledBundle.awardDeadline12MoIso}`,
              `Sec. 29A(3) Extended 18-Month Consent Ceiling: ${compiledBundle.extendedDeadline18MoIso}`,
              `Remaining 12-Month Window: ${compiledBundle.daysRemaining12Mo} days`,
            ],
          },
          {
            heading: `Hyperlinked Exhibit Index (${indexRows.length} Exhibits)`,
            lines: indexRows.map((d) =>
              "batesRange" in d
                ? `${d.exhibitTag} | ${d.dateIso} | ${d.batesRange} (${d.pageRange}) | ${d.title}`
                : `${d.tabCode} | ${d.dateIso} | ${d.volume} | ${d.pageRange} | ${d.title}`,
            ),
          },
          {
            heading: `List of Dates / Chronology (${compiledBundle.chronology.length} Events)`,
            lines: compiledBundle.chronology.map(
              (c) => `${c.dateIso} | ${c.sourceTab} — ${c.eventTitle} (${c.legalImpact})`,
            ),
          },
        ],
        disclaimer: ADR_SAFE_HARBOR_DISCLAIMER,
      },
      `${compiledBundle.bundleRefId}_Bundle_Index.docx`,
    );
    toast.success("Downloaded Editable Word (.docx) E-Bundle Index & Chronology");
  };

  const handleDownloadClauseDocx = () => {
    const matterRef = `SCORE-${clauseScanResult.readinessScore}-MSME`;
    downloadAdrDocx(
      {
        title: "Dispute Resolution Audit & Tiered Model Clause",
        subtitle: `Readiness Score: ${clauseScanResult.readinessScore}/100 · MSME Total Claim: INR ${clauseScanResult.msmeInterest.totalRecoverableInr.toLocaleString("en-IN")}`,
        referenceId: matterRef,
        sections: [
          {
            heading: "Deterministic 6-Statute Diagnostic Findings",
            lines: clauseScanResult.findings.map(
              (f) =>
                `[${f.severity}] ${f.title} (${f.statutoryRef}) — ${f.observation} | Remedy: ${f.remedy}`,
            ),
          },
          {
            heading:
              "Tiered Dispute Resolution Clause (Negotiation -> ODR/Mediation -> Arbitration)",
            lines: [clauseScanResult.repairedModelClause],
          },
          {
            heading: "MSEFC / Samadhaan Recovery Demand Brief",
            lines: [clauseScanResult.msefcSummaryNotice],
          },
        ],
        disclaimer: ADR_SAFE_HARBOR_DISCLAIMER,
      },
      `ASJi_Tiered_Clause_MSME_${matterRef}.docx`,
    );
    toast.success("Downloaded Word (.docx) Clause Audit & MSME Demand Pack");
  };

  const handleDownloadOdrDocx = () => {
    downloadAdrDocx(
      {
        title: "ODR & Mediation Act 2023 Settlement Packet",
        subtitle: `${odrInput.claimantName} v. ${odrInput.respondentName}`,
        referenceId: odrPacket.packetId,
        sections: [
          {
            heading: "Section 21 Invocation & ODR Intake Notice",
            lines: [odrPacket.sec21InvocationNotice],
          },
          {
            heading: "Draft Mediated Settlement Agreement (Mediation Act, 2023)",
            lines: [odrPacket.sec30SettlementAgreement],
          },
        ],
        disclaimer: ADR_SAFE_HARBOR_DISCLAIMER,
      },
      `${odrPacket.packetId}_Settlement_Packet.docx`,
    );
    toast.success("Downloaded Word (.docx) Mediation Act 2023 Settlement Packet");
  };

  const handleLoadSampleForTab = (tab: AdrRoleTab) => {
    if (tab === "ebundle") {
      setCaseTitle(SAMPLE_ARBITRATION_CASE.caseTitle);
      setSeatJurisdiction(SAMPLE_ARBITRATION_CASE.seatJurisdiction);
      setPleadingsCompletedIso(SAMPLE_ARBITRATION_CASE.pleadingsCompletedIso);
      setBundleInputText(SAMPLE_ARBITRATION_CASE.rawText);
      setStagedPdfFiles([]);
      setCompiledPdfBundle(null);
      toast.success("Loaded Sample Arbitration E-Bundle & Chronology Case");
    } else if (tab === "clause-msme") {
      setUploadedClauseFileName(null);
      setClauseText(SAMPLE_CLAUSE_SCAN_CASE.clauseText);
      setPrincipalInr(SAMPLE_CLAUSE_SCAN_CASE.principalInr);
      setDaysOverdue(SAMPLE_CLAUSE_SCAN_CASE.daysOverdue);
      setRbiBankRatePct(SAMPLE_CLAUSE_SCAN_CASE.rbiBankRatePct);
      toast.success("Loaded Sample MSA Dispute Clause & MSME Invoice Recovery Case");
    } else {
      setOdrInput(SAMPLE_ODR_INTAKE);
      setBulkNoticesText(
        `NovaTech Components LLP (PAN AABCN4821F) | Vanguard Retail Systems | INR 740000 | Invoice INV-019 Aadhaar 4321 8765 9012 Acct 998877665544 IFSC HDFC0001234\nNovaTech Components LLP | Vanguard Retail Systems | INR 500000 | Retainer Settlement Tranche II`,
      );
      setOdrNoticeFiles([]);
      setOdrRedactionResult(null);
      toast.success("Loaded Sample ODR Intake + DPDP PII Redaction Case");
    }
  };

  const handlePurgeSessionNow = () => {
    setCaseTitle("");
    setSeatJurisdiction("Jaipur, Rajasthan (Arbitration & Conciliation Act, 1996)");
    setBundleInputText("");
    setStagedPdfFiles([]);
    setCompiledPdfBundle(null);
    setClauseText("");
    setUploadedClauseFileName(null);
    setPrincipalInr(0);
    setDaysOverdue(0);
    setBulkNoticesText("");
    setOdrNoticeFiles([]);
    setOdrRedactionResult(null);
    setOdrInput({
      claimantName: "",
      claimantEmail: "",
      claimantUdyamReg: "",
      respondentName: "",
      respondentEmail: "",
      disputeCategory: "Commercial Dispute",
      claimAmountInr: 0,
      settledAmountInr: 0,
      seatCity: "Jaipur, Rajasthan",
      neutralName: "",
      settlementTermsSummary: "",
    });
    toast.success("Local Browser ADR Session Cleared", {
      description:
        "Cleared in-memory browser workspace under Arbitration Act Sec. 42A & DPDP Sec. 8(5).",
    });
  };

  return (
    <div className="min-h-screen bg-transparent text-[#FAF8F5] flex flex-col selection:bg-[#C59B27]/30 selection:text-[#FAF8F5]">
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 pt-5 pb-24 md:pb-16 space-y-8">
        {/* Executive Header Workbench */}
        <HeroEntrance>
          <section className="glass-surface relative p-5 sm:p-8 shadow-2xl overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
            />

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3 max-w-3xl">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-mono">
                  <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-[0.18em] text-[#DFB842]">
                    <Gavel className="h-3.5 w-3.5 shrink-0" />
                    <span>ASJi Web &amp; Legal Solution · ADR Suite</span>
                  </span>
                  <span aria-hidden="true" className="text-zinc-600">
                    /
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#10B981]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Arbitration Act Sec. 42A Client-Side Local Processing · Zero Server Upload
                    </span>
                  </span>
                </div>

                <h1 className="font-display font-bold tracking-tight text-[#FAF8F5]">
                  Arbitration, MSME Recovery &amp; ODR Drafting Workbench
                </h1>
                <p className="font-sans text-sm text-zinc-300 leading-relaxed">
                  Structured around the{" "}
                  <strong className="text-[#FAF8F5]">
                    Arbitration &amp; Conciliation Act, 1996
                  </strong>
                  , <strong className="text-[#FAF8F5]">Mediation Act, 2023</strong>, and{" "}
                  <strong className="text-[#FAF8F5]">MSMED Act, 2006</strong>. Compile Bates-indexed
                  PDF bundles locally via <code className="text-[#DFB842]">pdf-lib</code>, run
                  deterministic 6-statute checks, calculate MSME Sec. 16 compound interest, and
                  redact Aadhaar/PAN/bank identifiers directly in your browser without server
                  uploads.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handlePurgeSessionNow}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#EF4444]/45 bg-[#0D0E11] px-4 py-2 text-xs font-mono font-semibold text-[#EF4444] hover:bg-[#EF4444]/12 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear Local Session</span>
                </button>
              </div>
            </div>

            {/* 3-Tab Role Switcher */}
            <div
              role="tablist"
              aria-label="ADR Suite role switcher"
              className="mt-7 pt-5 border-t border-[#262932] grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch"
            >
              {[
                {
                  id: "ebundle" as const,
                  title: "1. Arbitration E-Bundle & Chronology Builder",
                  audience: "For Advocates & Sole Arbitrators",
                  icon: Briefcase,
                },
                {
                  id: "clause-msme" as const,
                  title: "2. Dispute-Clause & MSME Recovery Scanner",
                  audience: "For Startups & Businesses",
                  icon: Building2,
                },
                {
                  id: "odr-packet" as const,
                  title: "3. ODR Intake & DPDP PII Redactor",
                  audience: "For ODR Platforms & Dispute Ops",
                  icon: Workflow,
                },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = roleTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSwitchRoleTab(tab.id)}
                    className={`relative rounded-xl border p-4 text-left transition-colors cursor-pointer flex items-start gap-3 overflow-hidden focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#DFB842] ${
                      active
                        ? "border-[#DFB842] bg-[#0D0E11] shadow-[0_0_24px_-8px_rgba(223,184,66,0.38)]"
                        : "border-[#262932] bg-[#0D0E11]/55 hover:border-[#C9A227]/50"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="adrRoleActiveHighlight"
                        transition={{ type: "spring", stiffness: 520, damping: 36, mass: 0.65 }}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-r from-[#DFB842]/10 via-transparent to-transparent"
                      />
                    )}
                    <div
                      className={`relative z-10 h-9 w-9 shrink-0 rounded-lg border flex items-center justify-center transition-colors ${
                        active
                          ? "border-[#DFB842]/60 bg-[#DFB842]/15 text-[#DFB842]"
                          : "border-[#262932] bg-[#15171C] text-zinc-400"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="relative z-10 min-w-0">
                      <div className="text-xs font-mono font-bold text-[#FAF8F5]">{tab.title}</div>
                      <div className="mt-1 text-[11px] font-mono text-[#DFB842]">
                        {tab.audience}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </HeroEntrance>

        <AnimatePresence mode="wait" custom={tabDirection} initial={false}>
          {/* =============================================================== */}
          {/* TAB 1: ARBITRATION E-BUNDLE & CHRONOLOGY (CLIENT-SIDE PDF-LIB)  */}
          {/* =============================================================== */}
          {roleTab === "ebundle" && (
            <motion.section
              key="ebundle"
              custom={tabDirection}
              variants={adrTabSlideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6 will-change-transform"
            >
              <div className="glass-surface p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#FAF8F5]">
                      Arbitration E-Bundle Compiler &amp; Section 29A / 34 Chronology
                    </h2>
                    <p className="mt-1 text-xs font-sans text-zinc-400">
                      Merge PDFs locally in chronological or custom order with real{" "}
                      <code className="text-[#DFB842]">pdf-lib</code> Bates stamping (CLM-001 + Page
                      X of Y), hyperlinked Master Index cover pages, List of Dates, and Section
                      23(4) / 29A / 34 timelines.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLoadSampleForTab("ebundle")}
                      className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-mono font-bold cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Load Sample Case</span>
                    </button>
                    <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9A227]/45 bg-[#0D0E11] px-3.5 py-2 text-xs font-mono font-semibold text-[#DFB842] hover:bg-[#C9A227]/12 transition-colors cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Upload PDF Exhibits</span>
                      <input
                        type="file"
                        multiple
                        accept=".pdf,application/pdf"
                        onChange={handleBundleFileUpload}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={bundleLoading}
                      onClick={handleCompileLocalBundle}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#10B981]/50 bg-[#10B981]/15 px-4 py-2 text-xs font-mono font-bold text-[#10B981] hover:bg-[#10B981]/25 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {bundleLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileCheck2 className="h-3.5 w-3.5" />
                      )}
                      <span>Compile Hyperlinked Bates PDF</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 font-mono text-xs">
                  <div className="space-y-1 md:col-span-2">
                    <label className="block text-[10px] uppercase tracking-wider text-zinc-400">
                      Matter / Cause Title
                    </label>
                    <input
                      type="text"
                      value={caseTitle}
                      onChange={(e) => setCaseTitle(e.target.value)}
                      placeholder="Claimant v. Respondent"
                      className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] uppercase tracking-wider text-zinc-400">
                      Sec. 23 Pleadings Completion Date
                    </label>
                    <input
                      type="date"
                      value={pleadingsCompletedIso}
                      onChange={(e) => setPleadingsCompletedIso(e.target.value)}
                      className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] uppercase tracking-wider text-zinc-400">
                      PDF Merge Order Mode
                    </label>
                    <select
                      value={orderMode}
                      onChange={(e) =>
                        setOrderMode(e.target.value === "custom" ? "custom" : "chronological")
                      }
                      className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
                    >
                      <option value="chronological">Chronological (Auto Date)</option>
                      <option value="custom">User-Defined Upload Order</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                    Seat / Abstract Chronology Entries (Processed Locally in Browser)
                  </label>
                  <textarea
                    rows={5}
                    value={bundleInputText}
                    onChange={(e) => setBundleInputText(e.target.value)}
                    placeholder="2026-04-18 | Section 21 Notice Invoking Arbitration served by Claimant..."
                    className="w-full rounded-xl border border-[#262932] bg-[#0D0E11] p-3.5 text-xs font-mono text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
                  />
                </div>

                {stagedPdfFiles.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                    <span className="text-zinc-400">
                      Local PDF Exhibits Staged ({stagedPdfFiles.length}):
                    </span>
                    {stagedPdfFiles.map((f, idx) => (
                      <span
                        key={f.name}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 pl-2.5 pr-1.5 py-1 text-[#10B981]"
                      >
                        <FileText className="h-3 w-3 shrink-0" />
                        <span>
                          EXH-{String(idx + 1).padStart(2, "0")}: {f.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setStagedPdfFiles((prev) =>
                              prev.filter((item) => item.name !== f.name),
                            );
                            setCompiledPdfBundle(null);
                          }}
                          aria-label={`Remove ${f.name}`}
                          className="ml-0.5 rounded p-0.5 text-zinc-400 hover:bg-[#0D0E11] hover:text-[#EF4444] transition-colors cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {compiledPdfBundle && (
                  <div className="rounded-xl border border-[#10B981]/45 bg-[#0D0E11] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1 text-xs font-mono">
                      <div className="font-bold text-[#10B981] flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          Hyperlinked Bates PDF Compiled: {compiledPdfBundle.bundleRefId} (
                          {compiledPdfBundle.totalPages} pages · {compiledPdfBundle.batesRange})
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        Compiled 100% locally in browser memory (Sec. 42A zero upload) ·{" "}
                        {compiledPdfBundle.compiledAtUtc}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          triggerUint8PdfDownload(
                            compiledPdfBundle.mergedPdfBytes,
                            `${compiledPdfBundle.bundleRefId}_Hyperlinked_Bates.pdf`,
                          )
                        }
                        className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-mono font-bold cursor-pointer shrink-0"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download Hyperlinked Bates PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadBundleDocx}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9A227]/45 bg-[#15171C] px-3.5 py-2 text-xs font-mono font-semibold text-[#DFB842] hover:bg-[#C9A227]/12 transition-colors cursor-pointer shrink-0"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Export Word (.docx)</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Section 29A & Section 34 Statutory Clock Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
                <div className="glass-inset rounded-xl border-[#C9A227]/40 p-4">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                    Sec. 23(4) Pleadings (6m)
                  </div>
                  <div className="mt-1 text-sm font-bold text-[#DFB842]">
                    {compiledBundle.pleadingsCompletedIso}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-400">
                    Pleadings Completion Baseline
                  </div>
                </div>
                <div className="glass-inset rounded-xl p-4">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                    Sec. 29A(1) 12-Month Award Deadline
                  </div>
                  <div className="mt-1 text-sm font-bold text-[#FAF8F5] flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-[#DFB842]" />
                    <span>{compiledBundle.awardDeadline12MoIso}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#10B981] tabular-nums">
                    {compiledBundle.daysRemaining12Mo} days remaining (+6m ext:{" "}
                    {compiledBundle.extendedDeadline18MoIso})
                  </div>
                </div>
                <div className="glass-inset rounded-xl p-4">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-400">
                    Sec. 34(3) Challenge Window (3m + 30d)
                  </div>
                  <div className="mt-1 text-sm font-bold text-[#FAF8F5]">Post-Award Tracking</div>
                  <div className="mt-0.5 text-[11px] text-zinc-400">
                    Triggered upon receipt of signed arbitral award
                  </div>
                </div>
                <div className="glass-inset rounded-xl border-[#10B981]/35 p-4">
                  <div className="text-[10px] uppercase tracking-wider text-[#10B981]">
                    Sec. 42A Local Confidentiality
                  </div>
                  <div className="mt-1 text-sm font-bold text-[#FAF8F5]">In-Browser Memory</div>
                  <div className="mt-0.5 text-[11px] text-zinc-400">
                    Zero server upload · Local pdf-lib engine
                  </div>
                </div>
              </div>

              {/* Complete Hyperlinked Index & Chronology Table */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="glass-surface lg:col-span-7 p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262932] pb-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#FAF8F5]">
                        Master Exhibit Index (
                        {compiledPdfBundle
                          ? `${compiledPdfBundle.exhibitRows.length} Exhibits · ${compiledPdfBundle.batesRange}`
                          : `${compiledBundle.documents.length} Exhibits`}
                        )
                      </h3>
                      <div className="mt-0.5 text-[11px] font-mono text-zinc-400">
                        Bates-paginated register with Word (.docx) and Hyperlinked A4 PDF exports
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadBundleDocx}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-1.5 text-[11px] font-mono text-zinc-300 hover:border-[#DFB842] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5 text-[#DFB842]" />
                        <span>Export .docx</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            "bundle-index",
                            (compiledPdfBundle?.exhibitRows ?? compiledBundle.documents)
                              .map((d) =>
                                "batesRange" in d
                                  ? `${d.exhibitTag} | ${d.dateIso} | ${d.batesRange} (${d.pageRange}) | ${d.title}`
                                  : `${d.tabCode} | ${d.dateIso} | ${d.volume} | ${d.pageRange} | ${d.title}`,
                              )
                              .join("\n"),
                            "E-Bundle Index",
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9A227]/45 bg-[#0D0E11] px-3 py-1.5 text-[11px] font-mono text-[#DFB842] cursor-pointer"
                      >
                        {copiedId === "bundle-index" ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#10B981]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy Index</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs font-mono">
                      <thead>
                        <tr className="border-b border-[#262932] bg-[#0D0E11] text-[10px] uppercase tracking-wider text-[#DFB842]">
                          <th className="p-2.5">Exhibit Tag</th>
                          <th className="p-2.5">Date</th>
                          <th className="p-2.5">Document Title</th>
                          <th className="p-2.5">Bates / Pages</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#262932]">
                        {compiledPdfBundle
                          ? compiledPdfBundle.exhibitRows.map((row) => (
                              <tr key={row.exhibitTag} className="hover:bg-[#0D0E11]/60">
                                <td className="p-2.5 font-bold text-[#DFB842] whitespace-nowrap">
                                  {row.exhibitTag}
                                </td>
                                <td className="p-2.5 text-zinc-400 whitespace-nowrap tabular-nums">
                                  {row.dateIso}
                                </td>
                                <td className="p-2.5 font-sans font-semibold text-[#FAF8F5]">
                                  {row.title}
                                </td>
                                <td className="p-2.5 text-[#10B981] whitespace-nowrap">
                                  {row.batesRange} ({row.pageRange})
                                </td>
                              </tr>
                            ))
                          : compiledBundle.documents.map((doc) => (
                              <tr key={doc.id} className="hover:bg-[#0D0E11]/60">
                                <td className="p-2.5 font-bold text-[#DFB842] whitespace-nowrap">
                                  {doc.tabCode}
                                </td>
                                <td className="p-2.5 text-zinc-400 whitespace-nowrap tabular-nums">
                                  {doc.dateIso}
                                </td>
                                <td className="p-2.5">
                                  <div className="font-sans font-semibold text-[#FAF8F5]">
                                    {doc.title}
                                  </div>
                                  <div className="mt-0.5 text-[10px] text-[#10B981]">
                                    {doc.volume} · {doc.statutoryTag}
                                  </div>
                                </td>
                                <td className="p-2.5 text-zinc-300 whitespace-nowrap">
                                  {doc.pageRange}
                                </td>
                              </tr>
                            ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="glass-surface lg:col-span-5 p-6 space-y-4">
                  <div className="border-b border-white/10 pb-3">
                    <h3 className="font-display text-lg font-bold text-[#FAF8F5]">
                      Chronological List of Dates ({compiledBundle.chronology.length} Events)
                    </h3>
                    <div className="mt-0.5 text-[11px] font-mono text-zinc-400">
                      Sorted chronologically for arbitral tribunal filing
                    </div>
                  </div>
                  <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                    {compiledBundle.chronology.map((evt) => (
                      <div
                        key={evt.id}
                        className="rounded-xl border border-[#262932] bg-[#0D0E11] p-3.5 space-y-1"
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono">
                          <span className="font-bold text-[#DFB842]">{evt.dateIso}</span>
                          <span className="text-zinc-400">{evt.sourceTab}</span>
                        </div>
                        <div className="text-xs font-sans font-semibold text-[#FAF8F5]">
                          {evt.eventTitle}
                        </div>
                        <div className="text-[10px] font-mono text-[#10B981]">
                          {evt.legalImpact}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {/* =============================================================== */}
          {/* TAB 2: DISPUTE-CLAUSE & MSME RECOVERY (6-STATUTE CHECKS)        */}
          {/* =============================================================== */}
          {roleTab === "clause-msme" && (
            <motion.section
              key="clause-msme"
              custom={tabDirection}
              variants={adrTabSlideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6 will-change-transform"
            >
              <div className="glass-surface p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#FAF8F5]">
                      Dispute-Clause Scanner &amp; MSMED Act / Mediation Act 2023 Validator
                    </h2>
                    <p className="mt-1 text-xs font-sans text-zinc-400">
                      Deterministic 6-statute checks executed in-browser covering Arbitration Act
                      Sec. 12(5) Seventh Schedule, Sec. 20 Seat/Venue, Mediation Act 2023
                      pre-institution steps, and MSMED Act Sec. 15/16/18/19 recovery exposure.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLoadSampleForTab("clause-msme")}
                      className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-mono font-bold cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Load Sample Case</span>
                    </button>
                    <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9A227]/45 bg-[#0D0E11] px-3.5 py-2 text-xs font-mono font-semibold text-[#DFB842] hover:bg-[#C9A227]/12 transition-colors cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Import DOCX / TXT</span>
                      <input
                        type="file"
                        accept=".docx,.txt,.md"
                        onChange={handleClauseFileUpload}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={clausePdfExporting}
                      onClick={handleExportClauseAuditPdf}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#10B981]/50 bg-[#10B981]/15 px-4 py-2 text-xs font-mono font-bold text-[#10B981] hover:bg-[#10B981]/25 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {clausePdfExporting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      <span>Export A4 Audit PDF</span>
                    </button>
                  </div>
                </div>

                {uploadedClauseFileName && (
                  <div className="rounded-xl border border-[#10B981]/40 bg-[#0D0E11] px-4 py-2.5 text-[11px] font-mono text-[#10B981] flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Local Browser Parse Complete (Zero Server Upload): {uploadedClauseFileName}
                    </span>
                    <span className="font-bold text-[#DFB842]">
                      Readiness Score: {clauseScanResult.readinessScore}/100
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-7 space-y-2">
                    <label className="block text-[10px] font-mono uppercase tracking-wider text-zinc-400">
                      Contract Payment &amp; Dispute Resolution Clause Extract
                    </label>
                    <textarea
                      rows={7}
                      value={clauseText}
                      onChange={(e) => setClauseText(e.target.value)}
                      placeholder="Paste contract payment terms and arbitration clause here or import DOCX/TXT..."
                      className="w-full rounded-xl border border-[#262932] bg-[#0D0E11] p-3.5 text-xs font-mono text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
                    />
                  </div>

                  <div className="lg:col-span-5 rounded-xl border border-[#C9A227]/35 bg-[#0D0E11] p-4 space-y-3 font-mono text-xs">
                    <div className="flex items-center justify-between">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#DFB842] flex items-center gap-1.5">
                        <IndianRupee className="h-3.5 w-3.5" />
                        <span>MSME Sec. 16 Compound Interest</span>
                      </div>
                      <span className="rounded border border-[#C9A227]/40 bg-[#C9A227]/15 px-2 py-0.5 text-[11px] font-bold text-[#DFB842] tabular-nums">
                        Score: {clauseScanResult.readinessScore}/100
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      <div>
                        <label className="block text-[10px] text-zinc-400 mb-1">
                          Principal Unpaid Invoice Amount (INR)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={principalInr}
                          onChange={(e) => setPrincipalInr(Number(e.target.value) || 0)}
                          className="w-full rounded-lg border border-[#262932] bg-[#15171C] px-3 py-2 text-xs text-[#FAF8F5] tabular-nums"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] text-zinc-400 mb-1">
                            Total Days Since Acceptance
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={daysOverdue}
                            onChange={(e) => setDaysOverdue(Number(e.target.value) || 0)}
                            className="w-full rounded-lg border border-[#262932] bg-[#15171C] px-3 py-2 text-xs text-[#FAF8F5] tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-zinc-400 mb-1">
                            RBI Bank Rate (% p.a.)
                          </label>
                          <input
                            type="number"
                            step="0.25"
                            min={1}
                            value={rbiBankRatePct}
                            onChange={(e) => setRbiBankRatePct(Number(e.target.value) || 6.5)}
                            className="w-full rounded-lg border border-[#262932] bg-[#15171C] px-3 py-2 text-xs text-[#FAF8F5] tabular-nums"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[#262932] space-y-1 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Statutory Rate (3x RBI Bank Rate):</span>
                        <span className="font-bold text-[#DFB842] tabular-nums">
                          {clauseScanResult.msmeInterest.effectiveAnnualRatePct}% p.a.
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-zinc-400">
                          Accrued Compound Interest (
                          {clauseScanResult.msmeInterest.chargeableDelayDays}d delay):
                        </span>
                        <span className="font-bold text-[#EF4444] tabular-nums">
                          INR{" "}
                          {clauseScanResult.msmeInterest.accruedCompoundInterestInr.toLocaleString(
                            "en-IN",
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-[#262932] text-xs">
                        <span className="font-bold text-[#FAF8F5]">Total MSEFC Claim:</span>
                        <span className="font-bold text-[#10B981] tabular-nums">
                          INR{" "}
                          {clauseScanResult.msmeInterest.totalRecoverableInr.toLocaleString(
                            "en-IN",
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* All 6 Deterministic Findings & Unredacted Tiered Clause */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-6 space-y-3">
                  {clauseScanResult.findings.map((finding) => (
                    <div
                      key={finding.id}
                      className={`glass-inset rounded-xl p-4 space-y-1.5 ${
                        finding.severity === "CRITICAL"
                          ? "border-[#EF4444]/45"
                          : finding.severity === "HIGH"
                            ? "border-amber-500/45"
                            : "border-[#10B981]/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold text-[#FAF8F5] flex items-center gap-1.5">
                          {finding.severity === "PASS" ? (
                            <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                          ) : (
                            <AlertTriangle className="h-4 w-4 text-[#EF4444]" />
                          )}
                          <span>{finding.title}</span>
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-mono font-bold ${
                            finding.severity === "CRITICAL"
                              ? "bg-[#EF4444]/15 text-[#EF4444]"
                              : finding.severity === "HIGH"
                                ? "bg-amber-500/15 text-amber-300"
                                : "bg-[#10B981]/15 text-[#10B981]"
                          }`}
                        >
                          {finding.severity}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-[#DFB842]">
                        {finding.statutoryRef}
                      </div>
                      <p className="text-xs font-sans text-zinc-300 leading-relaxed">
                        {finding.observation}
                      </p>
                      <div className="text-[11px] font-sans text-[#10B981]">
                        Remedy: {finding.remedy}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="glass-surface lg:col-span-6 p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-[#FAF8F5]">
                      Repaired Tiered Dispute Clause (Negotiation &rarr; ODR/Mediation &rarr;
                      Arbitration)
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleExportClauseAuditPdf}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/45 bg-[#0D0E11] px-3 py-1.5 text-[11px] font-mono text-[#10B981] hover:border-[#10B981] cursor-pointer shrink-0"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Export A4 PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadClauseDocx}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-1.5 text-[11px] font-mono text-zinc-200 hover:border-[#DFB842] cursor-pointer shrink-0"
                      >
                        <Download className="h-3.5 w-3.5 text-[#DFB842]" />
                        <span>Export .docx</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            "model-clause",
                            clauseScanResult.repairedModelClause,
                            "Tiered Model Clause",
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9A227]/50 bg-[#0D0E11] px-3 py-1.5 text-[11px] font-mono text-[#DFB842] cursor-pointer shrink-0"
                      >
                        {copiedId === "model-clause" ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#10B981]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy Clause</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                  <pre className="rounded-xl border border-[#262932] bg-[#0D0E11] p-4 text-[11px] font-sans text-zinc-300 whitespace-pre-wrap leading-relaxed">
                    {clauseScanResult.repairedModelClause}
                  </pre>
                  <div className="rounded-xl border border-[#10B981]/30 bg-[#0D0E11] p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#10B981]">
                        MSEFC / Samadhaan Recovery Demand Brief
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            "msefc-notice",
                            clauseScanResult.msefcSummaryNotice,
                            "MSEFC Recovery Demand Brief",
                          )
                        }
                        className="text-[10px] font-mono font-bold text-[#DFB842] hover:underline cursor-pointer"
                      >
                        {copiedId === "msefc-notice" ? "Copied" : "Copy Brief"}
                      </button>
                    </div>
                    <pre className="text-[11px] font-mono text-zinc-300 whitespace-pre-wrap leading-relaxed">
                      {clauseScanResult.msefcSummaryNotice}
                    </pre>
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {/* =============================================================== */}
          {/* TAB 3: ODR INTAKE & CLIENT-SIDE DPDP SEC. 8(5) PII REDACTOR     */}
          {/* =============================================================== */}
          {roleTab === "odr-packet" && (
            <motion.section
              key="odr-packet"
              custom={tabDirection}
              variants={adrTabSlideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-6 will-change-transform"
            >
              <div className="glass-surface p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#FAF8F5]">
                      ODR Bulk Intake, DPDP PII Redactor &amp; Mediation Act 2023 Packet Builder
                    </h2>
                    <p className="mt-1 text-xs font-sans text-zinc-400">
                      Masks Aadhaar, PAN, IFSC, and bank account numbers locally in browser memory
                      per DPDP Act Sec. 8(5), builds structured JSON case records, and formats draft
                      Mediation Settlement Agreements under Section 19 of the Mediation Act, 2023.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLoadSampleForTab("odr-packet")}
                      className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-mono font-bold cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Load Sample Case</span>
                    </button>
                    <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9A227]/45 bg-[#0D0E11] px-3.5 py-2 text-xs font-mono font-semibold text-[#DFB842] hover:bg-[#C9A227]/12 transition-colors cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Import Notices (TXT/CSV)</span>
                      <input
                        type="file"
                        multiple
                        accept=".txt,.csv,.json,.docx"
                        onChange={handleOdrFilesUpload}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => handleRedactLocally()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#10B981]/50 bg-[#10B981]/15 px-4 py-2 text-xs font-mono font-bold text-[#10B981] hover:bg-[#10B981]/25 transition-colors cursor-pointer"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>Mask PII Locally</span>
                    </button>
                    <button
                      type="button"
                      disabled={odrPdfExporting}
                      onClick={handleExportOdrPdf}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#10B981]/45 bg-[#0D0E11] px-3.5 py-2 text-xs font-mono font-semibold text-[#10B981] hover:border-[#10B981] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {odrPdfExporting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      <span>Export A4 PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadOdrJson}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#262932] bg-[#0D0E11] px-3.5 py-2 text-xs font-mono font-semibold text-zinc-200 hover:border-[#DFB842] transition-colors cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadOdrDocx}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9A227]/45 bg-[#0D0E11] px-3.5 py-2 text-xs font-mono font-semibold text-[#DFB842] hover:bg-[#C9A227]/12 transition-colors cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Export Word (.docx)</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-[#10B981]/40 bg-[#0D0E11] p-4 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                  <div className="text-[#10B981] font-bold">
                    Client-Side DPDP Sec. 8(5) PII Detector · Aadhaar:{" "}
                    {liveRedactionSummary.aadhaarRedacted} · PAN: {liveRedactionSummary.panRedacted}{" "}
                    · Bank/IFSC:{" "}
                    {liveRedactionSummary.bankAccountsRedacted + liveRedactionSummary.ifscRedacted}
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Packet ID: {odrPacket.packetId} · Zero Server Upload
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 font-mono text-xs">
                  <div className="space-y-1">
                    <label className="block text-[10px] uppercase text-zinc-400">
                      Claimant Name
                    </label>
                    <input
                      type="text"
                      value={odrInput.claimantName}
                      onChange={(e) => setOdrInput({ ...odrInput, claimantName: e.target.value })}
                      className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-xs text-[#FAF8F5]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] uppercase text-zinc-400">
                      Claimant Email
                    </label>
                    <input
                      type="email"
                      value={odrInput.claimantEmail}
                      onChange={(e) => setOdrInput({ ...odrInput, claimantEmail: e.target.value })}
                      className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-xs text-[#FAF8F5]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] uppercase text-zinc-400">
                      Udyam Registration (If MSME)
                    </label>
                    <input
                      type="text"
                      value={odrInput.claimantUdyamReg}
                      onChange={(e) =>
                        setOdrInput({ ...odrInput, claimantUdyamReg: e.target.value })
                      }
                      className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-xs text-[#FAF8F5]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] uppercase text-zinc-400">
                      Respondent Name
                    </label>
                    <input
                      type="text"
                      value={odrInput.respondentName}
                      onChange={(e) => setOdrInput({ ...odrInput, respondentName: e.target.value })}
                      className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-xs text-[#FAF8F5]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] uppercase text-zinc-400">
                      Claim Amount (INR)
                    </label>
                    <input
                      type="number"
                      value={odrInput.claimAmountInr}
                      onChange={(e) =>
                        setOdrInput({ ...odrInput, claimAmountInr: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-xs text-[#FAF8F5] tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] uppercase text-zinc-400">
                      Settled Amount (INR)
                    </label>
                    <input
                      type="number"
                      value={odrInput.settledAmountInr}
                      onChange={(e) =>
                        setOdrInput({ ...odrInput, settledAmountInr: Number(e.target.value) || 0 })
                      }
                      className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-xs text-[#10B981] tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-mono uppercase text-zinc-400">
                      Bulk Claim Notices Input (Click &quot;Mask PII Locally&quot; to redact
                      identifiers)
                    </label>
                    <textarea
                      rows={4}
                      value={bulkNoticesText}
                      onChange={(e) => {
                        setBulkNoticesText(e.target.value);
                        setOdrRedactionResult(null);
                      }}
                      placeholder="Claimant | Respondent | INR Amount | Notice text..."
                      className="w-full rounded-xl border border-[#262932] bg-[#0D0E11] p-3 text-xs font-mono text-[#FAF8F5]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-[10px] font-mono uppercase text-zinc-400">
                      Operative Settlement &amp; Escrow Payment Covenants
                    </label>
                    <textarea
                      rows={4}
                      value={odrInput.settlementTermsSummary}
                      onChange={(e) =>
                        setOdrInput({ ...odrInput, settlementTermsSummary: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#262932] bg-[#0D0E11] p-3 text-xs font-sans text-[#FAF8F5]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="glass-surface p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-mono font-bold text-[#DFB842]">
                      SECTION 21 INVOCATION &amp; ODR INTAKE NOTICE
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy("sec21", odrPacket.sec21InvocationNotice, "Sec. 21 Notice")
                      }
                      className="inline-flex items-center gap-1 rounded border border-[#C9A227]/45 bg-[#0A0E17]/70 px-2.5 py-1 text-[10px] font-mono text-[#DFB842] cursor-pointer"
                    >
                      {copiedId === "sec21" ? "Copied" : "Copy Notice"}
                    </button>
                  </div>
                  <pre className="glass-inset rounded-xl p-4 text-[11px] font-mono text-zinc-300 whitespace-pre-wrap leading-relaxed">
                    {odrPacket.sec21InvocationNotice}
                  </pre>
                </div>

                <div className="glass-surface p-6 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-mono font-bold text-[#10B981]">
                      DRAFT MEDIATED SETTLEMENT AGREEMENT (MEDIATION ACT, 2023)
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy(
                          "sec30",
                          odrPacket.sec30SettlementAgreement,
                          "Mediation Settlement Agreement",
                        )
                      }
                      className="inline-flex items-center gap-1 rounded border border-[#10B981]/45 bg-[#0D0E11] px-2.5 py-1 text-[10px] font-mono text-[#10B981] cursor-pointer"
                    >
                      {copiedId === "sec30" ? "Copied" : "Copy Agreement"}
                    </button>
                  </div>
                  <pre className="rounded-xl border border-[#262932] bg-[#0D0E11] p-4 text-[11px] font-mono text-zinc-300 whitespace-pre-wrap leading-relaxed">
                    {odrPacket.sec30SettlementAgreement}
                  </pre>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Managed ADR, Arbitration & MSME Desk (Below Workbench) */}
        <RevealSection>
          <section
            aria-label="Managed ADR, Arbitration and MSME Desk"
            className="glass-surface p-6 sm:p-8 space-y-6 shadow-2xl"
          >
            <div className="border-b border-white/10 pb-5 space-y-2">
              <div className="text-[11px] font-mono font-bold uppercase tracking-[0.18em] text-[#DFB842]">
                ASJi Web and Legal Solution (asjione.com) · Institutional &amp; Counsel Operations
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FAF8F5]">
                Managed ADR, Arbitration &amp; MSME Desk
              </h2>
              <p className="text-xs sm:text-sm font-sans text-zinc-300 leading-relaxed max-w-4xl">
                Operational support for advocates, sole arbitrators, ODR platforms, and MSMEs
                requiring Bates pagination, statutory demand packaging, and redaction workflows.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="glass-inset rounded-xl p-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#DFB842]">
                      Arbitration Desk
                    </span>
                    <span className="rounded border border-[#C9A227]/40 bg-[#C9A227]/10 px-2 py-0.5 text-[11px] font-bold text-[#DFB842]">
                      INR 2,500/case
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#FAF8F5]">
                    Arbitration E-Bundling &amp; Chronology Indexing
                  </h3>
                  <p className="text-xs font-sans text-zinc-300 leading-relaxed">
                    Multi-PDF merging, hyperlinked Master Index, Bates pagination (CLM-001),
                    chronological List of Dates, and Sec. 23(4) / 29A / 34 statutory timeline
                    schedules.
                  </p>
                </div>
              </div>

              <div className="glass-inset rounded-xl p-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#DFB842]">
                      Contract &amp; MSME Recovery
                    </span>
                    <span className="rounded border border-[#C9A227]/40 bg-[#C9A227]/10 px-2 py-0.5 text-[11px] font-bold text-[#DFB842]">
                      INR 1,499/contract
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#FAF8F5]">
                    Dispute-Clause &amp; MSME Recovery Audits
                  </h3>
                  <p className="text-xs font-sans text-zinc-300 leading-relaxed">
                    Statutory reviews under Arbitration Act Sec. 12(5) &amp; Seventh Schedule,
                    Seat/Venue clarity, Mediation Act 2023 pre-institution steps, and MSMED Act Sec.
                    15/16/18/19 (45-day payment, 3x RBI rate, 75% pre-deposit) structuring.
                  </p>
                </div>
              </div>

              <div className="glass-inset rounded-xl p-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#DFB842]">
                      ODR Institutional Desk
                    </span>
                    <span className="rounded border border-[#C9A227]/40 bg-[#C9A227]/10 px-2 py-0.5 text-[11px] font-bold text-[#DFB842]">
                      INR 15,000/month
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[#FAF8F5]">
                    ODR Intake &amp; DPDP PII Redaction Retainers
                  </h3>
                  <p className="text-xs font-sans text-zinc-300 leading-relaxed">
                    DPDP Sec. 8(5) identifier masking and Sec. 19 Mediated Settlement Agreement
                    drafting for institutional desks.
                  </p>
                </div>
              </div>
            </div>

            <div className="glass-inset rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 text-xs font-sans text-zinc-300">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#DFB842]">
                  Direct Managed Desk Inquiry
                </div>
                <p className="text-zinc-400">
                  Engage the ASJi Web and Legal Solution operational desk for dedicated case
                  bundling, MSME contract structuring, or institutional ODR workflows.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <a
                  href="mailto:hello@asjione.com?subject=ASJi%20ADR%20%26%20MSME%20Managed%20Desk%20Inquiry"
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
      </main>

      <Footer
        safeHarborDisclaimer={ADR_SAFE_HARBOR_DISCLAIMER}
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
    </div>
  );
}
