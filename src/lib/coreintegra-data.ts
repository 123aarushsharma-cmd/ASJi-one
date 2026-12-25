/**
 * CoreIntegra — Enterprise DPDP & Cross-Border Governance Engine
 * Deterministic, industry-mapped RoPA, Consent & Preference Ledger (Eighth Schedule),
 * DSR & Grievance SLA Tracker (Sec. 11–13), and 72-Hour Breach & DPIA Readiness Engine.
 */

export type CoreIntegraIndustry = "healthcare" | "fintech" | "ecommerce" | "enterprise-it";

export interface IndustryProfile {
  id: CoreIntegraIndustry;
  label: string;
  shortLabel: string;
  regulatorContext: string;
  defaultDomain: string;
  sdfRiskLevel: string;
}

export interface RopaFlowRecord {
  id: string;
  businessVertical: string;
  processingPurpose: string;
  dataCategories: string;
  lawfulBasis: string;
  retentionPeriod: string;
  crossBorderZone: string;
  autoPurgeRule: string;
}

export interface EighthScheduleLanguage {
  code: string;
  name: string;
  nativeName: string;
  sec5Header: string;
  sec5Summary: string;
  withdrawLabel: string;
}

export interface ConsentLedgerEntry {
  recordId: string;
  userId: string;
  purposeCode: string;
  purposeLabel: string;
  noticeVersion: string;
  languageCode: string;
  languageName: string;
  timestampUtc: string;
  status: "GRANTED" | "WITHDRAWN";
  withdrawnAtUtc?: string;
}

export interface DsrTicketRecord {
  ticketId: string;
  sectionRef: "Sec. 11 Access" | "Sec. 12 Correction" | "Sec. 12 Erasure" | "Sec. 13 Grievance";
  principalName: string;
  principalHandle: string;
  summary: string;
  slaHoursTotal: number;
  createdOffsetHours: number;
  status: "IN_PROGRESS" | "ESCALATED" | "VERIFIED_READY";
  assignedOfficer: string;
}

export interface DpiaChecklistItem {
  id: string;
  controlTitle: string;
  statutoryRef: string;
  riskTier: "CRITICAL" | "HIGH" | "MEDIUM";
  defaultCompleted: boolean;
  remediationNote: string;
}

export interface BreachSopPhase {
  window: string;
  title: string;
  authority: string;
  mandatoryAction: string;
}

export const COREINTEGRA_INDUSTRIES: IndustryProfile[] = [
  {
    id: "fintech",
    label: "FinTech, Payments & Lending",
    shortLabel: "FinTech",
    regulatorContext: "RBI Digital Lending Directives · DPDP Act Sec. 6/8 · CERT-In 6h Mandate",
    defaultDomain: "fintech-gateway.in",
    sdfRiskLevel: "High Volume Financial & KYC Fiduciary (SDF Assessment Advised)",
  },
  {
    id: "healthcare",
    label: "Healthcare, Telemedicine & Diagnostics",
    shortLabel: "Healthcare",
    regulatorContext: "ABDM Health Data Policy · DPDP Act Sec. 6/9 · Sensitive Medical Telemetry",
    defaultDomain: "care-diagnostics.in",
    sdfRiskLevel: "Sensitive Special Category & Health Record Fiduciary",
  },
  {
    id: "ecommerce",
    label: "E-Commerce, D2C & Digital Retail",
    shortLabel: "E-Commerce",
    regulatorContext: "DPDP Act Sec. 5/6/9 · Consumer Protection Rules · Cookie & AdTech Gating",
    defaultDomain: "retail-commerce.in",
    sdfRiskLevel: "Consumer Behavioral Profiling & Minor Age-Gate Regulated",
  },
  {
    id: "enterprise-it",
    label: "Enterprise SaaS, Cloud & B2B IT",
    shortLabel: "Enterprise IT",
    regulatorContext: "DPDP Act Sec. 7(i)/Sec. 8 · EU GDPR Art. 28/44 · ISO/IEC 27701 PIMS",
    defaultDomain: "cloud-enterprise.io",
    sdfRiskLevel: "Data Processor & Cross-Border Transfer Safeguard Scope",
  },
];

export const EIGHTH_SCHEDULE_LANGUAGES: EighthScheduleLanguage[] = [
  {
    code: "en",
    name: "English",
    nativeName: "English",
    sec5Header: "Itemized Notice Under Section 5, DPDP Act 2023",
    sec5Summary:
      "Your personal data is collected strictly for the specified purpose listed under your consent token. You retain unconditional right to withdraw consent under Sec. 6(4) and petition the Grievance Officer.",
    withdrawLabel: "Withdraw Consent (Sec. 6(4))",
  },
  {
    code: "hi",
    name: "Hindi",
    nativeName: "हिन्दी",
    sec5Header: "धारा 5, डीपीडीपी अधिनियम 2023 के अंतर्गत मदवार सूचना",
    sec5Summary:
      "आपका व्यक्तिगत डेटा केवल निर्दिष्ट उद्देश्य और आपकी स्पष्ट सहमति से संसाधित किया जाता है। आप धारा 6(4) के तहत किसी भी समय अपनी सहमति वापस ले सकते हैं।",
    withdrawLabel: "सहमति वापस लें (धारा 6(4))",
  },
  {
    code: "bn",
    name: "Bengali",
    nativeName: "বাংলা",
    sec5Header: "ধারা ৫, ডিপিডিপি আইন ২০২৩ অধীনে বিস্তারিত বিজ্ঞপ্তি",
    sec5Summary:
      "আপনার ব্যক্তিগত তথ্য শুধুমাত্র নির্ধারিত উদ্দেশ্যে এবং আপনার স্পষ্ট সম্মতির ভিত্তিতে প্রক্রিয়াজাত করা হয়।",
    withdrawLabel: "সম্মতি প্রত্যাহার করুন",
  },
  {
    code: "ta",
    name: "Tamil",
    nativeName: "தமிழ்",
    sec5Header: "பிரிவு 5, DPDP சட்டம் 2023 கீழ் விவரமான அறிவிப்பு",
    sec5Summary:
      "உங்கள் தனிப்பட்ட தரவு குறிப்பிடப்பட்ட நோக்கத்திற்காக மட்டுமே உங்கள் வெளிப்படையான ஒப்புதலுடன் செயலாக்கப்படுகிறது.",
    withdrawLabel: "ஒப்புதலை திரும்பப் பெறவும்",
  },
  {
    code: "te",
    name: "Telugu",
    nativeName: "తెలుగు",
    sec5Header: "సెక్షన్ 5, DPDP చట్టం 2023 క్రింద వివరణాత్మక నోటీసు",
    sec5Summary:
      "మీ వ్యక్తిగత డేటా స్పష్టమైన సమ్మతితో నిర్దిష్ట ప్రయోజనం కోసం మాత్రమే ప్రాసెస్ చేయబడుతుంది.",
    withdrawLabel: "సమ్మతిని ఉపసంహరించుకోండి",
  },
  {
    code: "mr",
    name: "Marathi",
    nativeName: "मराठी",
    sec5Header: "कलम ५, डीपीडीपी कायदा २०२३ अंतर्गत सविस्तर सूचना",
    sec5Summary:
      "तुमचा वैयक्तिक डेटा केवळ नमूद केलेल्या उद्देशासाठी आणि तुमच्या स्पष्ट संमतीने प्रक्रिया केला जातो.",
    withdrawLabel: "संमती मागे घ्या",
  },
  {
    code: "gu",
    name: "Gujarati",
    nativeName: "ગુજરાતી",
    sec5Header: "કલમ 5, DPDP કાયદો 2023 હેઠળ વિગતવાર સૂચના",
    sec5Summary:
      "તમારો વ્યક્તિગત ડેટા ફક્ત નિર્દિષ્ટ હેતુ અને તમારી સ્પષ્ટ સંમતિથી જ પ્રક્રિયા કરવામાં આવે છે.",
    withdrawLabel: "સંમતિ પાછી ખેંચો",
  },
  {
    code: "kn",
    name: "Kannada",
    nativeName: "ಕನ್ನಡ",
    sec5Header: "ವಿಭಾಗ 5, DPDP ಕಾಯಿದೆ 2023 ರ ಅಡಿಯಲ್ಲಿ ವಿವರವಾದ ಸೂಚನೆ",
    sec5Summary:
      "ನಿಮ್ಮ ವೈಯಕ್ತಿಕ ಡೇಟಾವನ್ನು ನಿರ್ದಿಷ್ಟ ಉದ್ದೇಶಕ್ಕಾಗಿ ಮತ್ತು ನಿಮ್ಮ ಸ್ಪಷ್ಟ ಒಪ್ಪಿಗೆಯೊಂದಿಗೆ ಮಾತ್ರ ಸಂಸ್ಕರಿಸಲಾಗುತ್ತದೆ.",
    withdrawLabel: "ಒಪ್ಪಿಗೆಯನ್ನು ಹಿಂಪಡೆಯಿರಿ",
  },
  {
    code: "ml",
    name: "Malayalam",
    nativeName: "മലയാളം",
    sec5Header: "വകുപ്പ് 5, DPDP നിയമം 2023 പ്രകാരമുള്ള വിശദമായ അറിയിപ്പ്",
    sec5Summary:
      "നിങ്ങളുടെ വ്യക്തിഗത വിവരങ്ങൾ വ്യക്തമായ സമ്മതത്തോടെ നിർദ്ദിഷ്ട ആവശ്യത്തിന് മാത്രമായി ഉപയോഗിക്കുന്നു.",
    withdrawLabel: "സമ്മതം പിൻവലിക്കുക",
  },
  {
    code: "pa",
    name: "Punjabi",
    nativeName: "ਪੰਜਾਬੀ",
    sec5Header: "ਧਾਰਾ 5, DPDP ਐਕਟ 2023 ਅਧੀਨ ਵੇਰਵੇ ਸਹਿਤ ਨੋਟਿਸ",
    sec5Summary:
      "ਤੁਹਾਡਾ ਨਿੱਜੀ ਡਾਟਾ ਸਿਰਫ਼ ਨਿਰਧਾਰਤ ਉਦੇਸ਼ ਅਤੇ ਤੁਹਾਡੀ ਸਪੱਸ਼ਟ ਸਹਿਮਤੀ ਨਾਲ ਹੀ ਪ੍ਰੋਸੈਸ ਕੀਤਾ ਜਾਂਦਾ ਹੈ।",
    withdrawLabel: "ਸਹਿਮਤੀ ਵਾਪਸ ਲਓ",
  },
  {
    code: "or",
    name: "Odia",
    nativeName: "ଓଡ଼ିଆ",
    sec5Header: "ଧାରା 5, DPDP ଆଇନ 2023 ଅଧୀନରେ ବିସ୍ତୃତ ସୂଚନା",
    sec5Summary:
      "ଆପଣଙ୍କର ବ୍ୟକ୍ତିଗତ ତଥ୍ୟ କେବଳ ନିର୍ଦ୍ଦିଷ୍ଟ ଉଦ୍ଦେଶ୍ୟ ଏବଂ ସ୍ପଷ୍ଟ ସମ୍ମତି ସହିତ ପ୍ରକ୍ରିୟାକରଣ କରାଯାଏ।",
    withdrawLabel: "ସମ୍ମତି ପ୍ରତ୍ୟାହାର କରନ୍ତୁ",
  },
  {
    code: "ur",
    name: "Urdu",
    nativeName: "اردو",
    sec5Header: "دفعہ 5، ڈی پی ڈی پی ایکٹ 2023 کے تحت تفصیلی نوٹس",
    sec5Summary:
      "آپ کا ذاتی ڈیٹا صرف متعین مقصد اور آپ کی واضح رضامندی کے ساتھ پروسیس کیا جاتا ہے۔",
    withdrawLabel: "رضامندی واپس لیں",
  },
];

export function deterministicHexSeed(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

export function getIndustryRopaRows(
  industry: CoreIntegraIndustry,
  domain: string,
): RopaFlowRecord[] {
  const host = domain.replace(/^https?:\/\//i, "").split("/")[0] || "enterprise.in";

  if (industry === "healthcare") {
    return [
      {
        id: "ropa-hc-1",
        businessVertical: "Telemedicine & Patient Intake",
        processingPurpose: "Diagnostic Triage & ABHA Consultation Routing",
        dataCategories: "ABHA ID, Electronic Medical Records (EMR), Prescriptions, Phone",
        lawfulBasis: "DPDP Sec. 6(1) Explicit Consent & Sec. 7(f) Medical Emergency",
        retentionPeriod: "10 Years (Clinical Establishments Statutory Mandate)",
        crossBorderZone: "India Only (ap-south-1 Mumbai)",
        autoPurgeRule: "Auto-archive after 36m inactive; strict encryption at rest (AES-256)",
      },
      {
        id: "ropa-hc-2",
        businessVertical: "Diagnostic Lab Billing & KYC",
        processingPurpose: "Insurance Claim Verification & Tax Invoicing",
        dataCategories: "PAN, Masked Aadhaar Token, Policy ID, Billing Address",
        lawfulBasis: "DPDP Sec. 7(a) Voluntary Specified Purpose & Sec. 7(b) Legal Obligation",
        retentionPeriod: "8 Years (Income Tax & IRDAI Audit)",
        crossBorderZone: "India Sovereign Cloud",
        autoPurgeRule: "Tokenized PAN purge 90 days post statutory tax audit window",
      },
      {
        id: "ropa-hc-3",
        businessVertical: "Pediatric & Minor Portal Verification",
        processingPurpose: "Guardian Authentication & Age-Gated Care",
        dataCategories: "Minor DOB, Guardian Verified Identity Token",
        lawfulBasis: "DPDP Sec. 9(1) Verifiable Parental Consent (Zero Profiling)",
        retentionPeriod: "Until Age 18 + 1 Year or Consent Withdrawal",
        crossBorderZone: "India Sovereign Cloud (Zero AdTech Transfer)",
        autoPurgeRule: "Immediate behavioral pixel block; purge 7 days after withdrawal",
      },
      {
        id: "ropa-hc-4",
        businessVertical: "Patient Portal Web Telemetry",
        processingPurpose: "Session Authentication & Error Diagnostics",
        dataCategories: "Session Token, Strictly Necessary CSRF, Hashed IP",
        lawfulBasis: "DPDP Sec. 6(1) Affirmative Banner / Art. 6(1)(f) Security",
        retentionPeriod: "180 Days (CERT-In Log Mandate)",
        crossBorderZone: "India / Verified Edge PoP",
        autoPurgeRule: "Rolling 180-day cryptographic log rotation",
      },
    ];
  }

  if (industry === "ecommerce") {
    return [
      {
        id: "ropa-ec-1",
        businessVertical: "Checkout, Cart & Fulfillment",
        processingPurpose: "Order Dispatch, Courier Tracking & GST Invoice",
        dataCategories: "Customer Name, Shipping Address, Phone, Masked UPI/Card Ref",
        lawfulBasis: "DPDP Sec. 7(a) Voluntary Specified Purpose & GDPR Art. 6(1)(b)",
        retentionPeriod: "7 Years (GST & Consumer Dispute Statutory Archive)",
        crossBorderZone: "India / Sovereign CDN Nodes",
        autoPurgeRule: "Delivery partner PII masked 30 days after POD confirmation",
      },
      {
        id: "ropa-ec-2",
        businessVertical: "Behavioral AdTech & Retargeting",
        processingPurpose: "Personalized Product Recommendations & Attribution",
        dataCategories: "Clickstream Events, Device Advertising ID, _ga / _fbp Tokens",
        lawfulBasis: "DPDP Sec. 6(1) Unconditional Opt-In & GDPR Art. 7",
        retentionPeriod: "90 Days or Immediate Sec. 6(4) Withdrawal",
        crossBorderZone: "Restricted until CMP Opt-In Verified",
        autoPurgeRule: `Blocked pre-consent on ${host} via Zero-Leak CMP Gate`,
      },
      {
        id: "ropa-ec-3",
        businessVertical: "Seller / Vendor Onboarding KYC",
        processingPurpose: "Marketplace Compliance & Payout Settlement",
        dataCategories: "GSTIN, PAN, Bank IFSC / Account Token, Cancelled Cheque",
        lawfulBasis: "DPDP Sec. 7(b) Regulatory / FEMA & RBI Settlement Compliance",
        retentionPeriod: "8 Years Post Account Closure",
        crossBorderZone: "India Only",
        autoPurgeRule: "Automated vault purge after 8-year statutory ledger expiry",
      },
      {
        id: "ropa-ec-4",
        businessVertical: "Loyalty & Customer Support Desk",
        processingPurpose: "Returns, Refunds & Sec. 13 Grievance Redressal",
        dataCategories: "Email, Order ID, Ticket Transcripts",
        lawfulBasis: "DPDP Sec. 13 Grievance Redressal Obligation",
        retentionPeriod: "3 Years Post Ticket Closure",
        crossBorderZone: "India Sovereign Cloud",
        autoPurgeRule: "Auto-anonymize principal identifiers after 36 months",
      },
    ];
  }

  if (industry === "enterprise-it") {
    return [
      {
        id: "ropa-it-1",
        businessVertical: "B2B Tenant Identity & SSO",
        processingPurpose: "Enterprise Workspace Access & Zero-Trust Auth",
        dataCategories: "Corporate Email, SAML/OIDC Claims, MFA Audit Logs",
        lawfulBasis: "DPDP Sec. 7(i) Employment / GDPR Art. 6(1)(b) MSA Contract",
        retentionPeriod: "Contract Term + 90 Days",
        crossBorderZone: "Multi-Region (EU SCCs + India Resiliency)",
        autoPurgeRule: "Automated SCIM deprovisioning purge on tenant offboarding",
      },
      {
        id: "ropa-it-2",
        businessVertical: "Cloud Security & SIEM Telemetry",
        processingPurpose: "Intrusion Prevention, WAF Logs & CERT-In Compliance",
        dataCategories: "Source IP, TLS Cipher Metadata, API Request Audit Trail",
        lawfulBasis: "DPDP Sec. 8(5) Security Safeguards & CERT-In 2022 Directive",
        retentionPeriod: "180 Days Immutable Rolling Window",
        crossBorderZone: "Regional Security Operations Store",
        autoPurgeRule: "Auto-purge after 180 days unless active incident hold",
      },
      {
        id: "ropa-it-3",
        businessVertical: "HRMS, Payroll & Background Verification",
        processingPurpose: "Statutory PF/TDS Filings & Employee Administration",
        dataCategories: "PAN, UAN, Bank Account, Tax Declarations, Health Insurance",
        lawfulBasis: "DPDP Sec. 7(i) Certain Legitimate Uses (Employment)",
        retentionPeriod: "8 Years Post Separation (Labor & Tax Laws)",
        crossBorderZone: "India Sovereign Vault",
        autoPurgeRule: "Strict role-based isolation; purge post statutory tax horizon",
      },
      {
        id: "ropa-it-4",
        businessVertical: "Marketing & Lead Capture Portal",
        processingPurpose: "Enterprise Demo Scheduling & Newsletter Dispatch",
        dataCategories: "Work Email, Name, Company Domain, Consent Proof",
        lawfulBasis: "DPDP Sec. 6(1) Affirmative Unchecked Consent Box",
        retentionPeriod: "24 Months or Instant Sec. 6(4) Opt-Out",
        crossBorderZone: "EU/IN Approved Processors",
        autoPurgeRule: "Suppression hash retained; raw profile purged on withdrawal",
      },
    ];
  }

  return [
    {
      id: "ropa-ft-1",
      businessVertical: "Digital KYC & AML Onboarding",
      processingPurpose: "RBI Master Direction KYC Verification & Fraud Screening",
      dataCategories: "PAN Card, CKYC Identifier, Video-KYC Frame, Geolocation",
      lawfulBasis: "DPDP Sec. 7(b) Statutory Legal Obligation (PMLA / RBI)",
      retentionPeriod: "10 Years Post Account Termination (PMLA Sec. 12)",
      crossBorderZone: "India Data Localization Mandatory (RBI 2018)",
      autoPurgeRule: "Non-KYC session frames purged 24h after verification",
    },
    {
      id: "ropa-ft-2",
      businessVertical: "UPI, Payment Gateway & Settlement",
      processingPurpose: "Transaction Authorization, Chargeback & Reconciliation",
      dataCategories: "Masked VPA, UTR Reference, Card Network Token, Device Fingerprint",
      lawfulBasis: "DPDP Sec. 7(a) Voluntary Specified Purpose & PCI-DSS Scope",
      retentionPeriod: "10 Years Ledger Archive (NPCI / RBI)",
      crossBorderZone: "India Sovereign Financial Zone Only",
      autoPurgeRule: "Raw CVV/sensitive auth discarded instantaneously post-auth",
    },
    {
      id: "ropa-ft-3",
      businessVertical: "Credit Underwriting & Risk Scoring",
      processingPurpose: "Automated Creditworthiness & Default Risk Evaluation",
      dataCategories: "Bureau Pull Token, Account Aggregator Consent Artifact",
      lawfulBasis: "DPDP Sec. 6(1) Explicit Itemized Consent + RBI AA Framework",
      retentionPeriod: "5 Years or Loan Closure + Statutory Hold",
      crossBorderZone: "India Only",
      autoPurgeRule: "Automated deletion for rejected loan applications after 180 days",
    },
    {
      id: "ropa-ft-4",
      businessVertical: "Web/App Analytics & Growth SDKs",
      processingPurpose: "Product Telemetry & Campaign Attribution",
      dataCategories: "Session ID, GTM/Pixel Telemetry, App Event Stream",
      lawfulBasis: "DPDP Sec. 6(1) Prior Affirmative Consent (Zero Financial Data Share)",
      retentionPeriod: "90 Days or Immediate Sec. 6(4) Withdrawal",
      crossBorderZone: "Gated by Client Consent Manager",
      autoPurgeRule: `Blocked until explicit opt-in verified on ${host}`,
    },
  ];
}

export function getConsentLedgerEntries(domain: string): ConsentLedgerEntry[] {
  const seed = deterministicHexSeed(domain || "enterprise.in");
  const today = new Date().toISOString().slice(0, 10);

  return [
    {
      recordId: `CL-${seed.slice(0, 4)}-01`,
      userId: `USR_${seed.slice(0, 6)}9A`,
      purposeCode: "PURP_KYC_01",
      purposeLabel: "Identity Verification & Statutory Onboarding Notice",
      noticeVersion: "v2026.4-DPDP-S5",
      languageCode: "en",
      languageName: "English",
      timestampUtc: `${today} 09:14:22 UTC`,
      status: "GRANTED",
    },
    {
      recordId: `CL-${seed.slice(0, 4)}-02`,
      userId: `USR_${seed.slice(1, 7)}4C`,
      purposeCode: "PURP_TELE_02",
      purposeLabel: "Essential Security Telemetry & Session Continuity",
      noticeVersion: "v2026.4-DPDP-S5",
      languageCode: "hi",
      languageName: "Hindi (हिन्दी)",
      timestampUtc: `${today} 10:02:48 UTC`,
      status: "GRANTED",
    },
    {
      recordId: `CL-${seed.slice(0, 4)}-03`,
      userId: `USR_${seed.slice(2, 8)}7F`,
      purposeCode: "PURP_MKT_03",
      purposeLabel: "Non-Essential Behavioral Analytics & Third-Party Pixels",
      noticeVersion: "v2026.4-DPDP-S5",
      languageCode: "ta",
      languageName: "Tamil (தமிழ்)",
      timestampUtc: `${today} 11:37:09 UTC`,
      status: "WITHDRAWN",
      withdrawnAtUtc: `${today} 11:39:15 UTC`,
    },
    {
      recordId: `CL-${seed.slice(0, 4)}-04`,
      userId: `USR_${seed.slice(0, 4)}B2E1`,
      purposeCode: "PURP_GRV_04",
      purposeLabel: "Cross-Border Transfer & Support Ticket Processing",
      noticeVersion: "v2026.4-DPDP-S5",
      languageCode: "mr",
      languageName: "Marathi (मराठी)",
      timestampUtc: `${today} 12:45:51 UTC`,
      status: "GRANTED",
    },
  ];
}

export function getDsrTickets(domain: string, industry: CoreIntegraIndustry): DsrTicketRecord[] {
  const seed = deterministicHexSeed(`${domain}:${industry}`);
  return [
    {
      ticketId: `CORE-DSR-2026-${seed.slice(0, 4)}`,
      sectionRef: "Sec. 11 Access",
      principalName: "Aarav Deshmukh",
      principalHandle: `principal.${seed.slice(0, 3).toLowerCase()}@domain-mail.in`,
      summary:
        "Request for itemized summary of all personal data categories processed and third-party fiduciaries shared with in past 12 months.",
      slaHoursTotal: 168,
      createdOffsetHours: 19,
      status: "IN_PROGRESS",
      assignedOfficer: "Arush Sharma (Grievance Officer)",
    },
    {
      ticketId: `CORE-DSR-2026-${seed.slice(2, 6)}`,
      sectionRef: "Sec. 12 Erasure",
      principalName: "Meera Nair",
      principalHandle: `m.nair.${seed.slice(3, 6).toLowerCase()}@consumer-id.in`,
      summary:
        "Withdrawal of Sec. 6 consent and mandatory downstream erasure across analytics warehouses and marketing processors.",
      slaHoursTotal: 168,
      createdOffsetHours: 42,
      status: "VERIFIED_READY",
      assignedOfficer: "CoreIntegra Auto-Purge Daemon",
    },
    {
      ticketId: `CORE-DSR-2026-${seed.slice(4, 8)}`,
      sectionRef: "Sec. 13 Grievance",
      principalName: "Rohan Kulkarni",
      principalHandle: `rohan.k.${seed.slice(1, 4).toLowerCase()}@enterprise.in`,
      summary:
        "Escalated grievance regarding pre-consent third-party tracker execution prior to affirmative banner choice.",
      slaHoursTotal: 720,
      createdOffsetHours: 118,
      status: "ESCALATED",
      assignedOfficer: "Arush Sharma (DPO Escalation Desk)",
    },
    {
      ticketId: `CORE-DSR-2026-${seed.slice(1, 5)}`,
      sectionRef: "Sec. 12 Correction",
      principalName: "Priya Sengupta",
      principalHandle: `priya.s.${seed.slice(4, 7).toLowerCase()}@portal.in`,
      summary:
        "Correction and completion of outdated KYC billing contact record synchronized across primary database and processor replicas.",
      slaHoursTotal: 168,
      createdOffsetHours: 8,
      status: "IN_PROGRESS",
      assignedOfficer: "Data Steward Desk",
    },
  ];
}

export function getDpiaChecklist(industry: CoreIntegraIndustry): DpiaChecklistItem[] {
  const base: DpiaChecklistItem[] = [
    {
      id: "dpia-1",
      controlTitle: "Pre-Consent Script Gate & Consent Manager Binding",
      statutoryRef: "DPDP Act Sec. 6(1) & 6(4) · GDPR Art. 7",
      riskTier: "CRITICAL",
      defaultCompleted: false,
      remediationNote:
        "Halt GTM, GA4, Meta Pixel and telemetry tags until Consent Token = GRANTED.",
    },
    {
      id: "dpia-2",
      controlTitle: "Verifiable Parental Consent & Anti-Profiling Guard for Minors (<18)",
      statutoryRef: "DPDP Act Sec. 9(1)–9(3) · DPDP Rules 2025",
      riskTier: "CRITICAL",
      defaultCompleted: false,
      remediationNote:
        "Enforce age-screening gate and block targeted behavioral profiling on minor sessions.",
    },
    {
      id: "dpia-3",
      controlTitle: "Section 8(5) Reasonable Security Safeguards (CSP, HSTS, TLS 1.3)",
      statutoryRef: "DPDP Act Sec. 8(5) · GDPR Art. 32",
      riskTier: "HIGH",
      defaultCompleted: true,
      remediationNote:
        "Strict-Transport-Security preload, frame-ancestors 'none', and tokenized storage active.",
    },
    {
      id: "dpia-4",
      controlTitle: "72-Hour DPBI & 6-Hour CERT-In Incident Telemetry Readiness",
      statutoryRef: "DPDP Act Sec. 8(6) · CERT-In Directions 2022",
      riskTier: "HIGH",
      defaultCompleted: false,
      remediationNote:
        "Pre-author DPBI Form-I notification dossier and designate 24x7 Security Officer contact.",
    },
  ];

  if (industry === "healthcare") {
    base.push({
      id: "dpia-5",
      controlTitle: "Clinical EMR Isolation & ABHA Consent Artifact Verification",
      statutoryRef: "ABDM Health Data Management Policy · DPDP Sec. 8",
      riskTier: "CRITICAL",
      defaultCompleted: false,
      remediationNote:
        "Segregate clinical diagnostic records from web analytics and apply field-level encryption.",
    });
  } else if (industry === "fintech") {
    base.push({
      id: "dpia-5",
      controlTitle: "RBI Payment Data Localization & Automated AML Log Segregation",
      statutoryRef: "RBI Payment Data Storage Circular 2018 · DPDP Sec. 16",
      riskTier: "CRITICAL",
      defaultCompleted: true,
      remediationNote:
        "Ensure payment system data remains anchored within Sovereign Indian data centers.",
    });
  } else {
    base.push({
      id: "dpia-5",
      controlTitle: "Cross-Border Transfer Impact Assessment (SCCs & Blacklist Check)",
      statutoryRef: "DPDP Act Sec. 16 · GDPR Chapter V",
      riskTier: "HIGH",
      defaultCompleted: false,
      remediationNote:
        "Audit CDN, email, and analytics sub-processors against Government of India restricted zones.",
    });
  }

  return base;
}

export function getBreachSopPhases(
  domain: string,
  industry: CoreIntegraIndustry,
): BreachSopPhase[] {
  const host = domain.replace(/^https?:\/\//i, "").split("/")[0] || "target-domain.com";
  return [
    {
      window: "T + 0 to 01 Hour",
      title: "Automated Containment & Forensic Snapshot",
      authority: "Internal SecOps & CISO",
      mandatoryAction: `Isolate compromised endpoint on ${host}, revoke exposed API/session tokens, preserve immutable TLS/WAF logs, and initiate Sec. 8(6) Incident Ledger.`,
    },
    {
      window: "T + 01 to 06 Hours",
      title: "CERT-In Mandatory Cyber Incident Reporting",
      authority: "Indian Computer Emergency Response Team (CERT-In)",
      mandatoryAction:
        "Dispatch 6-hour mandatory incident report (incident@cert-in.org.in) covering attack vector, affected infrastructure, and containment checksums.",
    },
    {
      window: "T + 06 to 24 Hours",
      title: "Impact Quantification & Principal Notification Draft",
      authority: "DPO & Designated Grievance Officer",
      mandatoryAction: `Classify affected ${industry.toUpperCase()} data categories, compile impacted User_ID cohort from Consent Ledger, and localize plain-language Sec. 8(6) notice.`,
    },
    {
      window: "T + 24 to 72 Hours",
      title: "Statutory Notification to DPBI & Data Principals",
      authority: "Data Protection Board of India (DPBI) / Supervisory Authority",
      mandatoryAction:
        "Submit formal breach intimation without undue delay (<= 72h target) detailing nature, extent, remediation measures, and Grievance Officer helpline (hello@asjione.com).",
    },
  ];
}

export const CONSENT_LEDGER_SCHEMA_SQL = `-- CoreIntegra DPDP Sec. 6 Immutable Consent & Preference Ledger
CREATE TABLE coreintegra_consent_ledger (
  record_id          UUID PRIMARY KEY,
  principal_hash     VARCHAR(128) NOT NULL,
  purpose_code       VARCHAR(32)  NOT NULL,
  notice_version     VARCHAR(32)  NOT NULL,
  eighth_sched_lang  VARCHAR(8)   NOT NULL DEFAULT 'en',
  consent_state      VARCHAR(16)  NOT NULL CHECK (consent_state IN ('GRANTED', 'WITHDRAWN')),
  granted_at_utc     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  withdrawn_at_utc   TIMESTAMPTZ,
  audit_sha256_seal  CHAR(64)     NOT NULL
);

CREATE INDEX idx_consent_principal_purpose
  ON coreintegra_consent_ledger (principal_hash, purpose_code, granted_at_utc DESC);`;
