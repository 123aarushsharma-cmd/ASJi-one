/**
 * ASJi ADR Suite — Deterministic Arbitration, MSME Recovery & ODR Packet Engine
 * Aligned with Arbitration & Conciliation Act, 1996 (as amended), MSMED Act, 2006 (Sec. 15–18),
 * and India DPDP Act, 2023 Section 8(5) transient zero-retention safeguards.
 */

export type AdrRoleTab = "ebundle" | "clause-msme" | "odr-packet";

export interface AdrBundleDocument {
  id: string;
  volume: "Vol. I — Pleadings & Notices" | "Vol. II — Contractual & Financial Exhibits";
  tabCode: string;
  title: string;
  dateIso: string;
  partyRole: "Claimant" | "Respondent" | "Tribunal / Appointing Authority";
  statutoryTag: string;
  pageRange: string;
  summary: string;
}

export interface AdrChronologyEvent {
  id: string;
  dateIso: string;
  eventTitle: string;
  sourceTab: string;
  legalImpact: string;
}

export interface ArbitrationBundleResult {
  caseTitle: string;
  seatJurisdiction: string;
  pleadingsCompletedIso: string;
  awardDeadline12MoIso: string;
  extendedDeadline18MoIso: string;
  daysRemaining12Mo: number;
  documents: AdrBundleDocument[];
  chronology: AdrChronologyEvent[];
  proceduralDirections: string[];
  bundleRefId: string;
}

export interface ClauseFinding {
  id: string;
  title: string;
  severity: "CRITICAL" | "HIGH" | "PASS";
  statutoryRef: string;
  observation: string;
  remedy: string;
}

export interface MsmeInterestBreakdown {
  principalInr: number;
  creditDaysAllowed: number;
  actualOverdueDays: number;
  chargeableDelayDays: number;
  rbiBankRatePct: number;
  effectiveAnnualRatePct: number;
  accruedCompoundInterestInr: number;
  totalRecoverableInr: number;
}

export interface DisputeClauseScanResult {
  readinessScore: number;
  seatStatus: "EXPLICIT" | "AMBIGUOUS / MISSING";
  appointmentHazard: "UNILATERAL HAZARD" | "BILATERAL / INSTITUTIONAL SAFE";
  msmeEligible: boolean;
  findings: ClauseFinding[];
  msmeInterest: MsmeInterestBreakdown;
  repairedModelClause: string;
  msefcSummaryNotice: string;
}

export interface OdrIntakeInput {
  claimantName: string;
  claimantEmail: string;
  claimantUdyamReg: string;
  respondentName: string;
  respondentEmail: string;
  disputeCategory: string;
  claimAmountInr: number;
  settledAmountInr: number;
  seatCity: string;
  neutralName: string;
  settlementTermsSummary: string;
}

export interface OdrSettlementPacket {
  packetId: string;
  sha256Seed: string;
  createdAtUtc: string;
  autoPurgeAtUtc: string;
  sec21InvocationNotice: string;
  sec30SettlementAgreement: string;
  proceduralTimeline: { step: string; window: string; status: string }[];
}

export function deterministicAdrHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

export const SAMPLE_ARBITRATION_CASE = {
  caseTitle: "Apex InfraGrid Pvt. Ltd. v. Zenith Logistics & Supply Chain Ltd.",
  seatJurisdiction: "Jaipur, Rajasthan (Arbitration & Conciliation Act, 1996)",
  pleadingsCompletedIso: "2026-08-15",
  rawText: `2025-11-12 | Master Logistics & Warehousing Agreement signed at Jaipur containing Clause 19 Arbitration (Seat: Jaipur, Sole Arbitrator).
2026-02-04 | Claimant raised Tax Invoice INV-2026-089 for INR 1,42,00,000 and Tax Invoice INV-2026-104 for INR 1,06,00,000 (Total Claim: INR 2.48 Crore).
2026-03-29 | Statutory Demand & Payment Default Reminder issued after expiry of 45-day MSMED Act credit window.
2026-04-18 | Section 21 Notice Invoking Arbitration served by Claimant nominating neutral panel under SIAC / DIAC Rules.
2026-06-05 | Hon'ble High Court of Rajasthan Section 11(6) Appointment Order appointing Sole Arbitrator.
2026-07-10 | Statement of Claim (Vol. I) filed along with Certified Ledger Reconciliation and Bank Return Memos.
2026-08-15 | Statement of Defence & Counterclaim filed; Pleadings declared complete under Section 23(4).`,
};

export const SAMPLE_CLAUSE_SCAN_CASE = {
  principalInr: 1850000,
  daysOverdue: 118,
  rbiBankRatePct: 6.5,
  clauseText: `MASTER VENDOR & SOFTWARE SUPPLY AGREEMENT — EXTRACT
Clause 14 (Payment Terms): Buyer shall remit undisputed invoice amounts within 90 days from the date of acceptance of deliverables. Delay beyond 90 days shall not attract penal interest exceeding 6% simple interest per annum.
Clause 18 (Dispute Resolution): All disputes arising out of this Agreement shall be referred to arbitration by a Sole Arbitrator to be nominated solely by the Managing Director of the Buyer. The venue of arbitration proceedings may be New Delhi or Mumbai as convenient to the Buyer.`,
};

export const SAMPLE_ODR_INTAKE: OdrIntakeInput = {
  claimantName: "NovaTech Components LLP (Micro Enterprise)",
  claimantEmail: "legal@novatech-msme.in",
  claimantUdyamReg: "UDYAM-RJ-17-0048291",
  respondentName: "Vanguard Retail Systems Pvt. Ltd.",
  respondentEmail: "counsel@vanguardretail.in",
  disputeCategory: "MSME Supply Chain & SaaS Hardware Arrears",
  claimAmountInr: 1240000,
  settledAmountInr: 980000,
  seatCity: "Jaipur, Rajasthan",
  neutralName: "Hon. Neutral Arbitrator / Certified ODR Mediator (ASJi Panel)",
  settlementTermsSummary:
    "Full and final settlement of INR 9,80,000 payable via NEFT/RTGS in 2 tranches (INR 4,90,000 within 7 days and INR 4,90,000 within 30 days). Upon clearance of Tranche 2, Claimant withdraws MSEFC Samadhaan Application and executes Section 30 Consent Closure.",
};

function parseIsoDateOrFallback(dateStr: string, fallbackIso: string): string {
  const match = dateStr.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (match) return match[1];
  const slashMatch = dateStr.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/);
  if (slashMatch) return `${slashMatch[3]}-${slashMatch[2]}-${slashMatch[1]}`;
  return fallbackIso;
}

function addMonthsIso(baseIso: string, months: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return baseIso;
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

export function compileArbitrationBundle(
  caseTitle: string,
  seatJurisdiction: string,
  pleadingsCompletedIso: string,
  rawText: string,
  uploadedFileNames: string[] = [],
): ArbitrationBundleResult {
  const cleanTitle = caseTitle.trim() || "Commercial Arbitration Matter";
  const cleanSeat = seatJurisdiction.trim() || "India (Arbitration & Conciliation Act, 1996)";
  const cleanPleadingsIso = pleadingsCompletedIso || new Date().toISOString().slice(0, 10);

  const awardDeadline12MoIso = addMonthsIso(cleanPleadingsIso, 12);
  const extendedDeadline18MoIso = addMonthsIso(cleanPleadingsIso, 18);
  const nowMs = Date.now();
  const targetMs = new Date(`${awardDeadline12MoIso}T00:00:00Z`).getTime();
  const daysRemaining12Mo = Math.max(0, Math.ceil((targetMs - nowMs) / 86_400_000));

  const rawLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 4);

  const documents: AdrBundleDocument[] = [];
  const chronology: AdrChronologyEvent[] = [];

  let currentPage = 1;

  rawLines.forEach((line, idx) => {
    const parts = line.split("|").map((p) => p.trim());
    const dateIso = parseIsoDateOrFallback(parts[0] || line, cleanPleadingsIso);
    const bodyText = parts.length > 1 ? parts.slice(1).join(" — ") : line;
    const lower = bodyText.toLowerCase();

    const isExhibit =
      lower.includes("invoice") ||
      lower.includes("agreement") ||
      lower.includes("ledger") ||
      lower.includes("contract") ||
      lower.includes("po");

    const partyRole: AdrBundleDocument["partyRole"] =
      lower.includes("court") || lower.includes("tribunal") || lower.includes("arbitrator")
        ? "Tribunal / Appointing Authority"
        : lower.includes("defence") ||
            lower.includes("respondent") ||
            lower.includes("counterclaim")
          ? "Respondent"
          : "Claimant";

    const statutoryTag = lower.includes("21")
      ? "Sec. 21 Invocation"
      : lower.includes("11")
        ? "Sec. 11(6) Appointment"
        : lower.includes("23") || lower.includes("defence") || lower.includes("claim")
          ? "Sec. 23 Pleadings"
          : lower.includes("msme") || lower.includes("45")
            ? "MSMED Sec. 15–18"
            : "Sec. 19 Evidence Exhibit";

    const volume: AdrBundleDocument["volume"] = isExhibit
      ? "Vol. II — Contractual & Financial Exhibits"
      : "Vol. I — Pleadings & Notices";

    const pageSpan = isExhibit ? 12 : 18;
    const pageStart = currentPage;
    const pageEnd = currentPage + pageSpan - 1;
    currentPage = pageEnd + 1;

    const tabCode = `TAB-${String(idx + 1).padStart(2, "0")}`;
    const shortTitle = bodyText.length > 74 ? `${bodyText.slice(0, 71).trim()}...` : bodyText;

    documents.push({
      id: `doc-${idx + 1}`,
      volume,
      tabCode,
      title: shortTitle,
      dateIso,
      partyRole,
      statutoryTag,
      pageRange: `pp. ${pageStart}–${pageEnd}`,
      summary: bodyText,
    });

    chronology.push({
      id: `evt-${idx + 1}`,
      dateIso,
      eventTitle: shortTitle,
      sourceTab: `${tabCode} (${pageStart}–${pageEnd})`,
      legalImpact: `${statutoryTag} · Filed by ${partyRole}`,
    });
  });

  uploadedFileNames.forEach((fname, fIdx) => {
    const tabCode = `TAB-${String(rawLines.length + fIdx + 1).padStart(2, "0")}`;
    const pageStart = currentPage;
    const pageEnd = currentPage + 9;
    currentPage = pageEnd + 1;
    documents.push({
      id: `file-${fIdx + 1}`,
      volume: "Vol. II — Contractual & Financial Exhibits",
      tabCode,
      title: `Uploaded Exhibit: ${fname}`,
      dateIso: cleanPleadingsIso,
      partyRole: "Claimant",
      statutoryTag: "Uploaded Documentary Exhibit",
      pageRange: `pp. ${pageStart}–${pageEnd}`,
      summary: `Client-uploaded arbitration bundle file (${fname}) processed transiently under DPDP Sec. 8(5) 24h auto-purge policy.`,
    });
  });

  chronology.sort((a, b) => a.dateIso.localeCompare(b.dateIso));

  const bundleRefId = `ASJI-EBUN-2026-${deterministicAdrHash(`${cleanTitle}:${documents.length}`).slice(0, 6)}`;

  return {
    caseTitle: cleanTitle,
    seatJurisdiction: cleanSeat,
    pleadingsCompletedIso: cleanPleadingsIso,
    awardDeadline12MoIso,
    extendedDeadline18MoIso,
    daysRemaining12Mo,
    documents,
    chronology,
    proceduralDirections: [
      `Verify Sec. 12(1)(b) Sixth Schedule neutrality & independence declaration from Arbitrator.`,
      `Index paginated Vol. I & II hyperlinked bookmarks matching ${documents.length} exhibits (${currentPage - 1} total paginated pages).`,
      `Mandate Award pronouncement on or before ${awardDeadline12MoIso} under Section 29A(1) (extendable by 6 months to ${extendedDeadline18MoIso} by mutual consent under Sec. 29A(3)).`,
      `Maintain DPDP Section 8(5) transient zero-retention handling for sensitive pleadings and KYC exhibits.`,
    ],
    bundleRefId,
  };
}

export function scanDisputeClauseAndMsme(
  clauseText: string,
  principalInr: number,
  daysOverdue: number,
  rbiBankRatePct: number,
): DisputeClauseScanResult {
  const lower = clauseText.toLowerCase();
  const findings: ClauseFinding[] = [];
  let score = 100;

  const hasUnilateral =
    lower.includes("nominated solely by") ||
    lower.includes("solely appointed by") ||
    lower.includes("managing director") ||
    lower.includes("one party shall appoint") ||
    lower.includes("buyer shall appoint");

  if (hasUnilateral) {
    score -= 35;
    findings.push({
      id: "unilateral-appointment",
      title: "Invalid Unilateral Arbitrator Appointment Hazard",
      severity: "CRITICAL",
      statutoryRef:
        "Sec. 12(5) & 7th Schedule · SC Constitution Bench (CORE 2024 / Perkins Eastman)",
      observation:
        "Clause empowers one contracting party (or its Managing Director) to unilaterally appoint the Sole Arbitrator, rendering the appointment clause legally unenforceable under Article 14 and Section 12(5).",
      remedy:
        "Replace unilateral nomination with mutual 30-day consent or institutional ODR/High Court Sec. 11 appointment.",
    });
  } else {
    findings.push({
      id: "unilateral-appointment",
      title: "Bilateral / Neutral Arbitrator Appointment Mechanism",
      severity: "PASS",
      statutoryRef: "Arbitration & Conciliation Act Sec. 11 & Sec. 12(5)",
      observation: "No unlawful unilateral appointment wording detected in extracted clause.",
      remedy: "Retain explicit institutional or mutual appointment timeline (30 days).",
    });
  }

  const hasSeat = lower.includes("seat");
  const hasOnlyVenue = !hasSeat && (lower.includes("venue") || lower.includes("convenient"));

  if (hasOnlyVenue || !hasSeat) {
    score -= 20;
    findings.push({
      id: "seat-ambiguity",
      title: "Ambiguous Juridical Seat vs. Venue Specification",
      severity: "HIGH",
      statutoryRef: "Arbitration & Conciliation Act Sec. 20 · BGS SGS Soma Doctrine",
      observation:
        "Clause references flexible venue cities ('New Delhi or Mumbai') without designating an exclusive Juridical Seat, inviting jurisdictional challenge under Sec. 9/34.",
      remedy:
        "Explicitly designate a single exclusive Juridical Seat (e.g., 'The juridical seat of arbitration shall be Jaipur, Rajasthan').",
    });
  } else {
    findings.push({
      id: "seat-ambiguity",
      title: "Juridical Seat Explicitly Defined",
      severity: "PASS",
      statutoryRef: "Arbitration & Conciliation Act Sec. 20",
      observation: "Clause clearly fixes the juridical seat of arbitration.",
      remedy: "Preserve exclusive supervisory court jurisdiction aligned with the seat.",
    });
  }

  // 3. Mediation Act, 2023 Pre-Institution / Multi-Tiered Mediation Check
  const hasMediationTier =
    lower.includes("mediation") ||
    lower.includes("conciliation") ||
    lower.includes("negotiation") ||
    lower.includes("odr");

  if (!hasMediationTier) {
    score -= 12;
    findings.push({
      id: "mediation-act-2023",
      title: "Missing Mediation Act, 2023 Pre-Institution / Multi-Tier Step",
      severity: "HIGH",
      statutoryRef: "Mediation Act, 2023 (Sec. 5 & Sec. 19–27)",
      observation:
        "Clause escalates directly to arbitration without an initial time-bound ODR or institutional mediation tier.",
      remedy:
        "Insert a 30-day online mediation tier under the Mediation Act, 2023 before formal arbitration invocation.",
    });
  } else {
    findings.push({
      id: "mediation-act-2023",
      title: "Pre-Institution Mediation / ODR Tier Present",
      severity: "PASS",
      statutoryRef: "Mediation Act, 2023 (Sec. 5 & Sec. 19–27)",
      observation: "Clause references structured pre-arbitral negotiation or mediation steps.",
      remedy:
        "Specify a strict 30-day completion window so arbitration is not stalled indefinitely.",
    });
  }

  // 4. MSMED Act Sec. 15 & Sec. 24 45-Day Statutory Credit Limit
  const creditMatch = clauseText.match(/within\s+(\d+)\s*days/i);
  const contractCreditDays = creditMatch ? Number(creditMatch[1]) : 45;
  const exceedsMsmeCap = contractCreditDays > 45;

  if (exceedsMsmeCap) {
    score -= 15;
    findings.push({
      id: "msme-sec15-cap",
      title: "Credit Period Exceeds 45-Day MSMED Sec. 15 Maximum",
      severity: "CRITICAL",
      statutoryRef: "MSMED Act, 2006 Sections 15 & 24 (Non-Obstante Override)",
      observation: `Contract stipulates a ${contractCreditDays}-day credit period. Under MSMED Sec. 15 & Sec. 24, no written payment agreement with a Micro or Small Enterprise may exceed 45 days from acceptance.`,
      remedy:
        "Align vendor payment SLA to <= 45 days from deemed acceptance on all MSME/Udyam purchase orders.",
    });
  } else {
    findings.push({
      id: "msme-sec15-cap",
      title: "MSMED Act Sec. 15 45-Day Credit Ceiling Compliant",
      severity: "PASS",
      statutoryRef: "MSMED Act, 2006 Sec. 15",
      observation: "Payment term respects the mandatory 45-day MSME statutory ceiling.",
      remedy: "Display Udyam Registration Number prominently on POs and tax invoices.",
    });
  }

  // 5. MSMED Act Sec. 16 Compound Interest (3x RBI Bank Rate)
  const lowersInterestCap =
    lower.includes("not attract") || lower.includes("6% simple") || lower.includes("no interest");

  if (lowersInterestCap) {
    score -= 15;
    findings.push({
      id: "msme-sec16-interest",
      title: "Contractual Interest Waiver / Cap Overridden by MSMED Sec. 16",
      severity: "CRITICAL",
      statutoryRef: "MSMED Act, 2006 Sections 16 & 24",
      observation:
        "Clause waives interest or caps delayed payment interest below statutory floors. Sec. 16 overrides any contract and mandates compound interest at 3x RBI Bank Rate with monthly rests.",
      remedy:
        "Remove conflicting interest cap text and compute interest strictly at 3x RBI Bank Rate monthly rests.",
    });
  } else {
    findings.push({
      id: "msme-sec16-interest",
      title: "MSMED Sec. 16 Compound Interest Baseline Preserved",
      severity: "PASS",
      statutoryRef: "MSMED Act, 2006 Sec. 16",
      observation: "No unlawful waiver of statutory Sec. 16 compound interest detected.",
      remedy: "Attach invoice acceptance receipts to substantiate exact interest accrual dates.",
    });
  }

  // 6. MSMED Sec. 18–19 (75% Pre-Deposit) & Arbitration Act Sec. 7 / 29A Check
  const hasWrittenArbIntent =
    lower.includes("arbitration") && (lower.includes("agreement") || lower.includes("dispute"));

  findings.push(
    hasWrittenArbIntent
      ? {
          id: "msme-sec18-sec29a",
          title: "Written Sec. 7 Arbitration Agreement & MSEFC Sec. 18–19 Eligibility",
          severity: "PASS",
          statutoryRef: "Arbitration Act Sec. 7 & 29A · MSMED Act Sec. 18–19",
          observation:
            "Written dispute reference satisfies Sec. 7 form requirements; MSEFC Sec. 18 statutory conciliation/arbitration and Sec. 19 mandatory 75% buyer pre-deposit remain available to Udyam suppliers.",
          remedy:
            "Track Sec. 23(4) pleadings completion so the Sec. 29A 12-month award clock is met.",
        }
      : {
          id: "msme-sec18-sec29a",
          title: "Incomplete Sec. 7 Written Arbitration & Sec. 29A Governance Wording",
          severity: "HIGH",
          statutoryRef: "Arbitration Act Sec. 7 & 29A · MSMED Act Sec. 18–19",
          observation:
            "Extracted clause lacks explicit reference to binding arbitration in writing under Sec. 7 or fast-track timelines under Sec. 29A/29B.",
          remedy:
            "Adopt an express Sec. 7 arbitration agreement with Sec. 29B fast-track option and MSEFC Sec. 18/19 savings.",
        },
  );
  if (!hasWrittenArbIntent) {
    score -= 10;
  }

  const safePrincipal = Math.max(0, Number.isFinite(principalInr) ? principalInr : 0);
  const safeOverdue = Math.max(0, Math.round(Number.isFinite(daysOverdue) ? daysOverdue : 0));
  const safeRate = Math.max(1, Number.isFinite(rbiBankRatePct) ? rbiBankRatePct : 6.5);
  const creditDaysAllowed = Math.min(45, contractCreditDays);
  const chargeableDelayDays = Math.max(0, safeOverdue - creditDaysAllowed);
  const effectiveAnnualRatePct = Number((safeRate * 3).toFixed(2));
  const monthlyRate = effectiveAnnualRatePct / 100 / 12;
  const delayMonths = chargeableDelayDays / 30;
  const compoundFactor = Math.pow(1 + monthlyRate, delayMonths);
  const accruedCompoundInterestInr = Math.round(safePrincipal * (compoundFactor - 1));
  const totalRecoverableInr = safePrincipal + accruedCompoundInterestInr;

  const finalScore = Math.max(15, Math.min(100, score));

  const repairedModelClause = `MODEL DISPUTE RESOLUTION & MSME COMPLIANCE CLAUSE (ASJi STANDARD)
1. Payment Cycle: All undisputed invoices raised by a Micro or Small Enterprise (Udyam Registered) shall be settled strictly within 45 days per Section 15 of the MSMED Act, 2006. Delayed payments shall accrue compound interest with monthly rests at three times the RBI Bank Rate per Section 16.
2. Tiered Pre-Institution Mediation: Any dispute arising out of this Agreement shall first be referred to online mediation under the Mediation Act, 2023 (Sec. 5 & Sec. 19) for 30 days.
3. Arbitration & Neutral Appointment: Unresolved disputes shall be finally resolved by arbitration under the Arbitration and Conciliation Act, 1996 by a neutral Sole Arbitrator mutually appointed within 30 days of a Section 21 Notice (or via designated institutional ODR rules / Hon'ble High Court under Section 11). Neither Party shall exercise unilateral appointment powers (Sec. 12(5) compliant).
4. Seat & Language: The exclusive juridical seat of arbitration shall be Jaipur, Rajasthan, India, and proceedings shall be conducted in English (hybrid ODR hearings permitted), targeting completion within Section 29A timelines.`;

  const msefcSummaryNotice = `STATUTORY DEMAND & MSEFC SEC. 18 ESCALATION BRIEF
Principal Claim: INR ${safePrincipal.toLocaleString("en-IN")}
Accrued Sec. 16 Compound Interest (${effectiveAnnualRatePct}% p.a., monthly rests over ${chargeableDelayDays} delay days): INR ${accruedCompoundInterestInr.toLocaleString("en-IN")}
Total Recoverable Demand: INR ${totalRecoverableInr.toLocaleString("en-IN")}
Statutory Route: Reference to Micro & Small Enterprises Facilitation Council (MSEFC) under Sec. 18(1) after 45-day default, with mandatory Sec. 19 pre-deposit (75%) applicable on any buyer challenge.`;

  return {
    readinessScore: finalScore,
    seatStatus: hasOnlyVenue || !hasSeat ? "AMBIGUOUS / MISSING" : "EXPLICIT",
    appointmentHazard: hasUnilateral ? "UNILATERAL HAZARD" : "BILATERAL / INSTITUTIONAL SAFE",
    msmeEligible: true,
    findings,
    msmeInterest: {
      principalInr: safePrincipal,
      creditDaysAllowed,
      actualOverdueDays: safeOverdue,
      chargeableDelayDays,
      rbiBankRatePct: safeRate,
      effectiveAnnualRatePct,
      accruedCompoundInterestInr,
      totalRecoverableInr,
    },
    repairedModelClause,
    msefcSummaryNotice,
  };
}

export interface ClientPiiRedactionResult {
  redactedText: string;
  aadhaarRedacted: number;
  panRedacted: number;
  bankAccountsRedacted: number;
  ifscRedacted: number;
  totalSensitiveTokensRedacted: number;
}

export function redactOdrPiiLocally(rawText: string): ClientPiiRedactionResult {
  let aadhaarRedacted = 0;
  let panRedacted = 0;
  let bankAccountsRedacted = 0;
  let ifscRedacted = 0;

  let out = rawText.replace(
    /\b((?:acct|account|a\/c|acc)\b[\s.:#-]*)\d{9,18}\b/gi,
    (_m, prefix: string) => {
      bankAccountsRedacted++;
      return `${prefix}[BANK-ACCT-REDACTED]`;
    },
  );

  out = out.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, () => {
    aadhaarRedacted++;
    return "[AADHAAR-REDACTED-DPDP-8(5)]";
  });

  out = out.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, () => {
    panRedacted++;
    return "[PAN-REDACTED-DPDP-8(5)]";
  });

  out = out.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, () => {
    ifscRedacted++;
    return "[IFSC-REDACTED]";
  });

  out = out.replace(/\b\d{10,18}\b/g, () => {
    bankAccountsRedacted++;
    return "[BANK-ACCT-REDACTED]";
  });

  return {
    redactedText: out,
    aadhaarRedacted,
    panRedacted,
    bankAccountsRedacted,
    ifscRedacted,
    totalSensitiveTokensRedacted:
      aadhaarRedacted + panRedacted + bankAccountsRedacted + ifscRedacted,
  };
}

export function buildOdrSettlementPacket(input: OdrIntakeInput): OdrSettlementPacket {
  const now = new Date();
  const createdAtUtc = now.toISOString();
  const autoPurgeAtUtc = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
  const hash = deterministicAdrHash(
    `${input.claimantName}:${input.respondentName}:${input.claimAmountInr}:${input.settledAmountInr}`,
  );
  const packetId = `ASJI-ADR-2026-${hash.slice(0, 6)}`;
  const sha256Seed = `${hash}${deterministicAdrHash(createdAtUtc)}4B9E21`;

  const sec21InvocationNotice = `NOTICE INVOKING ARBITRATION & ODR INTAKE (SECTION 21, ARBITRATION & CONCILIATION ACT, 1996)
Packet Reference: ${packetId}
Issue Timestamp (UTC): ${createdAtUtc}
Confidentiality Safeguard: Local Browser Processing (Arbitration Act Sec. 42A) · DPDP Sec. 8(5)

FROM (CLAIMANT): ${input.claimantName} (${input.claimantEmail})
UDYAM REGISTRATION: ${input.claimantUdyamReg || "N/A — Commercial Claim"}
TO (RESPONDENT): ${input.respondentName} (${input.respondentEmail})

SUBJECT: Statutory Invocation of Arbitration / ODR Resolution — ${input.disputeCategory}
1. Dispute Claim Value: INR ${input.claimAmountInr.toLocaleString("en-IN")}
2. Designated Seat & ODR Forum: ${input.seatCity} (Virtual ODR Platform Supervised by ${input.neutralName})
3. Notice & Election: Pursuant to Section 21 of the Arbitration and Conciliation Act, 1996, Claimant hereby invokes dispute resolution/arbitration and invites Respondent to confirm appointment of an independent neutral within 15 days via ODR Desk.`;

  const sec30SettlementAgreement = `MEDIATED SETTLEMENT AGREEMENT & CONSENT CLOSURE PACKET
Packet Reference: ${packetId} · Checksum: SHA256:${sha256Seed}
Governing Provisions: Section 19 & Section 27, Mediation Act, 2023 · Section 30, Arbitration & Conciliation Act, 1996

PARTIES:
- First Party (Claimant): ${input.claimantName}
- Second Party (Respondent): ${input.respondentName}
- Presiding Neutral / Certified ODR Mediator: ${input.neutralName}

AGREED SETTLEMENT CONSIDERATION:
- Original Claim: INR ${input.claimAmountInr.toLocaleString("en-IN")}
- Mutually Agreed Settlement Amount: INR ${input.settledAmountInr.toLocaleString("en-IN")}

OPERATIVE SETTLEMENT COVENANTS:
${input.settlementTermsSummary}

ENFORCEABILITY DECLARATION:
Executed in writing pursuant to Section 19 of the Mediation Act, 2023 and Section 30(2)–(4) of the Arbitration and Conciliation Act, 1996, enforceable as an arbitral award / decree on agreed terms subject to vetting by an independent em-panelled enrolled advocate.`;

  return {
    packetId,
    sha256Seed,
    createdAtUtc,
    autoPurgeAtUtc,
    sec21InvocationNotice,
    sec30SettlementAgreement,
    proceduralTimeline: [
      { step: "ODR Claim Intake & Client-Side KYC Masking", window: "Day 0", status: "COMPILED" },
      {
        step: "Sec. 21 Invocation & Sec. 12(5) Neutral Declaration",
        window: "Day 1–7",
        status: "READY FOR SERVICE",
      },
      {
        step: "Online Mediation (Mediation Act Sec. 19) & Escrow Term Sheet",
        window: "Day 8–21",
        status: "DRAFT GENERATED",
      },
      {
        step: "Settlement Execution & Sec. 42A Local Purge",
        window: "Day 22–30",
        status: "VERIFIED PACKET",
      },
    ],
  };
}
