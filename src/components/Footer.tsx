import React from "react";
import { Link } from "@tanstack/react-router";
import { Mail, Phone, Linkedin, ExternalLink, Scale, UserCheck, ShieldCheck } from "lucide-react";
import { LEGAL, LEGAL_PAGES, openGrievancePortalModal } from "@/lib/legal";
import { openCookiePreferencesModal } from "@/components/CookieConsent";
import { ASJiBrandLockup } from "@/components/ASJiBrandLockup";

interface FooterProps {
  onOpenLegalModal?: (title: string, content: string) => void;
  safeHarborDisclaimer?: string;
}

const LEGAL_CONTENTS: Record<string, { title: string; content: string }> = {
  "/legal/terms": {
    title: "Terms of Service",
    content: `TERMS OF SERVICE — ASJi ONE (TRUST INTELLIGENCE)
Effective Year: 2026 · Operator: ${LEGAL.legalEntity} (Jaipur, Rajasthan, India)

1. ACCEPTANCE & CONTRACTUAL SCOPE
By accessing asjione.com or initiating a technical telemetry audit through ASJi One, you enter into a binding agreement with ${LEGAL.legalEntity} ("ASJi"). If acting on behalf of a body corporate or campaign committee, you warrant authority to bind that entity.

2. AUTHORIZED PASSIVE TELEMETRY ASSESSMENT
ASJi One executes passive, non-intrusive inspection of publicly reachable DNS records, TLS configurations, HTTP response headers, and public HTML script references. You represent and warrant that you own or hold explicit legal authorization from the domain controller prior to running an assessment.

3. SECURITY & ANTI-ABUSE CONSTRAINTS
Users are strictly prohibited from submitting private intranet ranges (127.0.0.1, 192.168.x.x, localhost), non-standard ports, malformed injection payloads, or exceeding automated inspection rate limits.

4. INTELLECTUAL PROPERTY & REMEDIATION LICENSING
Server hardening patches (Nginx, Cloudflare Workers, Express middleware), zero-cookie script blockers, multilingual electoral notices, and statutory drafting packs remain the exclusive intellectual property of ${LEGAL.legalEntity} until verified payment unlocks the domain license.

5. NO LEGAL COUNSEL & LIMITATION OF LIABILITY
Technical compliance observations and statutory templates support internal governance workflows and do not establish an attorney-client relationship or formal regulatory certification. Aggregate liability is strictly capped at fees actually paid during the preceding 12 months.

6. GOVERNING LAW & JURISDICTION
Governed by the laws of the Republic of India, with courts at Jaipur, Rajasthan exercising exclusive jurisdiction.`,
  },
  "/legal/privacy": {
    title: "Privacy Policy (DPDP Act 2023 & EU GDPR)",
    content: `PRIVACY POLICY & DATA PROTECTION NOTICE — ASJi ONE
Data Fiduciary / Controller: ${LEGAL.legalEntity} · Jaipur, Rajasthan, India
Designated Grievance Officer: ${LEGAL.grievanceOfficer.name} (${LEGAL.contactEmail})

1. STATUTORY ALIGNMENT
ASJi Web and Legal Solution processes personal data in strict alignment with the Digital Personal Data Protection Act, 2023 (India), Regulation (EU) 2016/679 (GDPR), and UK GDPR.

2. ITEMIZED CATEGORIES OF DATA PROCESSED
(a) Telemetry Inspection Targets: Public domain names or infrastructure summaries submitted by you for technical evaluation. Executed transiently in sandboxed memory with zero persistent third-party tracking.
(b) Authentication & Licensing Records: Account email, UID, and payment UTR verification metadata (stored encrypted via Google Cloud / Firebase) solely when you authenticate or purchase a domain remediation license.
(c) Consent Ledger: Timestamped granular cookie and telemetry consent decisions stored locally and optionally synced when signed in.

3. LAWFUL BASIS & PURPOSE LIMITATION
Processing is strictly limited to: (i) delivering your requested technical compliance evaluation (DPDP Sec. 6 affirmative consent / GDPR Art. 6(1)(b)); (ii) verifying domain remediation licenses; and (iii) enforcing rate-limit and SSRF security controls (GDPR Art. 6(1)(f)). We never sell personal data or deploy cross-site behavioral advertising trackers.

4. DATA RETENTION & ZERO-RETENTION SCANNING
Transient HTTP header/DNS inspection payloads are discarded immediately after rendering the audit report. Authenticated account audit histories expire after 12 months unless purged earlier via "New Scan" or an Erasure request.

5. DATA PRINCIPAL RIGHTS & 7-DAY GRIEVANCE SLA
Under DPDP Act Sec. 11–13 and GDPR Art. 15–21, you may request Access, Correction, Erasure, Consent Withdrawal, or Grievance Redressal via the interactive Grievance Portal in the footer or by writing to ${LEGAL.contactEmail}. Validated requests are resolved within 7 business days.`,
  },
  "/legal/cookies": {
    title: "Cookie & Script-Gating Notice",
    content: `COOKIE & SCRIPT-GATING NOTICE — ASJi ONE
Operator: ${LEGAL.legalEntity} · Contact: ${LEGAL.contactEmail}

1. ZERO-LEAK DEFAULT POSTURE
ASJi One blocks non-essential analytics, marketing, and preference scripts by default upon first arrival until affirmative, uncoerced consent is recorded (DPDP Act Sec. 6 & GDPR Art. 7).

2. STRICTLY NECESSARY STORAGE
• Consent Ledger ("asji_cookie_consent_decision"): Persists your grant, rejection, or withdrawal state.
• Rate-Limit Counter ("asji_scan_timestamps"): Client-side sliding-window anti-abuse protection enforcing 5 scans per minute.
• Authentication Session Tokens: Maintained exclusively when signing in for enterprise license unlock.

3. GRANULAR CONTROL & ONE-CLICK WITHDRAWAL
You may grant, reject non-essential storage, customize categories, or withdraw previously granted consent at any moment with zero penalty via "Consent Preferences" in the footer.`,
  },
  "/legal/refunds": {
    title: "Refund & Digital Delivery Policy",
    content: `REFUND & DIGITAL DELIVERY POLICY — ASJi ONE
Billing Entity: ${LEGAL.legalEntity} · Jaipur, Rajasthan, India

1. IMMEDIATE DIGITAL FULFILLMENT
Upon verification of your 12-digit UPI/IMPS/NEFT UTR reference or authorized institutional transfer, the unlocked domain license immediately releases downloadable server security patches (Nginx, Cloudflare, Express), zero-cookie blockers, and tailored statutory documentation.

2. NON-REFUNDABLE DIGITAL DELIVERABLES
Due to the irrevocable, instant delivery of proprietary source code and bespoke statutory drafting assets once unlocked, digital suite fees are final and non-refundable after license activation.

3. ENGINEERING ASSISTANCE & BILLING DISPUTES
Should you encounter server integration challenges or duplicate UTR submissions, write to ${LEGAL.contactEmail} with your Transaction Reference and domain name. Our engineering and compliance desk resolves verified billing discrepancies within 24–48 business hours.`,
  },
  "/legal/acceptable-use": {
    title: "Acceptable Use Policy",
    content: `ACCEPTABLE USE POLICY — ASJi ONE
Operator: ${LEGAL.legalEntity} · Security Desk: ${LEGAL.contactEmail}

1. AUTHORIZED TARGETS ONLY
Users may inspect only public web domains they own or hold documented authorization to evaluate. Submitting unauthorized third-party targets for competitive intelligence or exploitation probing is strictly prohibited.

2. PROHIBITED TECHNICAL CONDUCT
You shall not:
• Probe localhost, loopback (127.0.0.1), RFC 1918 private networks (10.x, 172.16.x, 192.168.x), or cloud metadata endpoints (169.254.169.254).
• Inject HTML/script tags, javascript:/data: URIs, or malformed control sequences into scanner inputs.
• Circumvent the 5-scans-per-minute client and server rate limits or paywall license verification vaults.

3. ENFORCEMENT
Attempts to bypass inspection safeguards or payment verification trigger immediate session suspension and security audit logging.`,
  },
  "/legal/security": {
    title: "RFC 9116 Security Policy (security.txt)",
    content: `# RFC 9116 Sovereign Security & Vulnerability Disclosure Policy — ASJi One
Contact: mailto:${LEGAL.contactEmail}
Expires: 2027-12-31T23:59:59.000Z
Preferred-Languages: en, hi
Canonical: https://asjione.com/.well-known/security.txt
Policy: https://asjione.com/legal/security

1. HARDENED ARCHITECTURE
ASJi One enforces strict input sanitization, SSRF private-IP filtering, referrer policy (strict-origin-when-cross-origin), HTTPS transport security, and Firebase Firestore least-privilege rules.

2. RESPONSIBLE DISCLOSURE COMMITMENT
Security researchers identifying a reproducible vulnerability in asjione.com or associated APIs should email ${LEGAL.contactEmail} with steps to reproduce. We acknowledge disclosures within 24 hours and prioritize remediation patches cleanly.`,
  },
  "/legal/disclaimer": {
    title: "Statutory Safe Harbor & Legal Disclaimer",
    content: `STATUTORY SAFE HARBOR & LEGAL DISCLAIMER — ASJi ONE
Issued by: ${LEGAL.legalEntity} · ${LEGAL.founderName}, Jaipur, India

1. TECHNICAL COMPLIANCE OBSERVATIONS ONLY (NOT LEGAL ADVICE)
ASJi One performs deterministic technical inspections of publicly observable signals (TLS, HTTP security headers, third-party script tags, and published legal links) mapped against statutory texts across 15 sovereign jurisdictions. Outputs assist engineering and governance teams and do not constitute formal legal opinions, attorney-client advice, or regulatory certification.

2. SAFE HARBOR FOR GOOD-FAITH RESEARCH
Independent security researchers acting strictly within our Responsible Disclosure guidelines (RFC 9116), without accessing private user data or degrading service availability, receive safe harbor assurance from legal action under the Information Technology Act, 2000.

3. STATUTORY DISPUTE RESOLUTION
For formal statutory notices or legal process inquiries, contact ${LEGAL.grievanceOfficer.name} at ${LEGAL.contactEmail}.`,
  },
};

export function Footer({ onOpenLegalModal, safeHarborDisclaimer }: FooterProps) {
  const handleLegalClick = (e: React.MouseEvent, to: string) => {
    if (onOpenLegalModal && LEGAL_CONTENTS[to]) {
      e.preventDefault();
      onOpenLegalModal(LEGAL_CONTENTS[to].title, LEGAL_CONTENTS[to].content);
    }
  };

  return (
    <footer className="relative mt-10 border-t border-[#C59B27]/22 bg-[#07090E]/75 backdrop-blur-lg pt-12 pb-24 md:pb-12 text-center text-xs text-zinc-400">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#C59B27]/45 to-transparent"
      />
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12">
        {/* Global Footer Brand Column & Firm Positioning Header */}
        <div className="mb-9 flex flex-col items-center text-center gap-3">
          <ASJiBrandLockup size="footer" idSuffix="footer_lockup" />
          <div className="space-y-1">
            <p className="font-display text-sm sm:text-base font-bold text-[#FAF8F5]">
              {LEGAL.legalEntity}
            </p>
            <p className="font-mono text-[11px] text-[#C59B27]">{LEGAL.positioning}</p>
          </div>
        </div>

        {/* Contact & Verified Legal-Tech Channels Grid */}
        <div className="glass-surface mb-8 grid grid-cols-1 gap-5 p-5 sm:p-7 md:grid-cols-2 lg:grid-cols-3 text-left">
          {/* Official Email Block */}
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#C59B27]/25 bg-[#07090E]/80 text-[#C59B27]">
              <Mail className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
                Compliance Desk Email
              </p>
              <a
                href={`mailto:${LEGAL.contactEmail}`}
                className="mt-0.5 inline-flex items-center gap-1.5 font-sans text-sm font-semibold text-[#FAF8F5] transition-colors hover:text-[#C59B27] break-words"
              >
                {LEGAL.contactEmail}
              </a>
              <p className="mt-0.5 text-[11px] text-zinc-400">
                Data privacy audits, cyber law &amp; remediation support
              </p>
            </div>
          </div>

          {/* Direct Telephone Block */}
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#C59B27]/25 bg-[#07090E]/80 text-[#C59B27]">
              <Phone className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
                Direct Telephone · Jaipur, India
              </p>
              <div className="mt-1 flex flex-col sm:flex-row sm:flex-wrap gap-x-3 gap-y-1 font-mono text-sm font-semibold text-[#FAF8F5] tabular-nums">
                {LEGAL.phoneNumbers.map((phone, idx) => (
                  <a
                    key={idx}
                    href={`tel:${phone.replace(/\s+/g, "")}`}
                    className="transition-colors hover:text-[#C59B27]"
                  >
                    {phone}
                  </a>
                ))}
              </div>
              <p className="mt-1 text-[11px] text-zinc-400">Mon - Sat · 9:00 AM - 7:00 PM IST</p>
            </div>
          </div>

          {/* Verified Channels & LinkedIn Profiles Block */}
          <div className="flex flex-col justify-center md:col-span-2 lg:col-span-1">
            <p className="mb-2.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-400">
              Verified Profiles &amp; Governance
            </p>
            <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <a
                href={LEGAL.linkedin.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center justify-center sm:justify-start gap-1.5 rounded-lg border border-[#C59B27]/24 bg-[#07090E]/80 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-[#C59B27] hover:text-[#C59B27] whitespace-nowrap"
              >
                <Linkedin className="h-3.5 w-3.5 text-[#C59B27]" />
                <span>ASJi Firm</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>

              <a
                href={LEGAL.founderLinkedin.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center justify-center sm:justify-start gap-1.5 rounded-lg border border-[#C59B27]/24 bg-[#07090E]/80 px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-[#C59B27] hover:text-[#C59B27] whitespace-nowrap"
              >
                <UserCheck className="h-3.5 w-3.5 text-[#C59B27]" />
                <span>Arush Sharma</span>
                <ExternalLink className="h-3 w-3 opacity-60" />
              </a>

              <a
                href="/adr"
                className="inline-flex min-h-[38px] items-center justify-center sm:justify-start gap-1.5 rounded-lg border border-[#C59B27]/45 bg-[#07090E]/80 px-3 py-2 text-xs font-mono font-semibold text-[#DFB842] transition-colors hover:border-[#DFB842] hover:bg-[#C59B27]/12 whitespace-nowrap"
              >
                <Scale className="h-3.5 w-3.5" />
                <span>ADR Suite</span>
              </a>
            </div>
          </div>
        </div>

        {/* Institutional Self-Compliance & Data Principal Actions */}
        <div className="mb-8 grid grid-cols-1 gap-3 md:flex md:flex-wrap md:items-center md:justify-center">
          <button
            type="button"
            onClick={() => openGrievancePortalModal("Grievance")}
            className="btn-gold inline-flex min-h-[42px] w-full md:w-auto items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-mono font-bold transition-colors cursor-pointer"
          >
            <UserCheck className="h-3.5 w-3.5 shrink-0" />
            <span>Data Principal &amp; Grievance Portal (DPDP Sec. 13)</span>
          </button>

          <button
            type="button"
            onClick={() => openCookiePreferencesModal()}
            className="inline-flex min-h-[42px] w-full md:w-auto items-center justify-center gap-2 rounded-lg border border-[#C59B27]/45 bg-[#10141E]/80 px-4 py-2 text-xs font-mono font-semibold text-[#DFB842] transition-colors hover:border-[#DFB842] hover:bg-[#C59B27]/12 cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>Consent &amp; Cookie Preferences</span>
          </button>
        </div>

        {/* Platform Modules & Reference Navigation */}
        <nav
          aria-label="Platform modules navigation"
          className="mx-auto mb-6 grid max-w-5xl grid-cols-1 gap-2.5 text-xs font-sans text-zinc-300 md:flex md:flex-wrap md:justify-center md:gap-x-6 md:gap-y-2"
        >
          <Link to="/" className="py-1 hover:text-[#DFB842] transition-colors">
            Scanner
          </Link>
          <Link to="/atlas" className="py-1 hover:text-[#DFB842] transition-colors">
            Laws Atlas
          </Link>
          <Link to="/politech" className="py-1 hover:text-[#DFB842] transition-colors">
            PoliTech
          </Link>
          <Link to="/coreintegra" className="py-1 hover:text-[#DFB842] transition-colors">
            CoreIntegra PRO
          </Link>
          <Link to="/adr" className="py-1 hover:text-[#DFB842] transition-colors">
            ADR Suite
          </Link>
          <Link to="/pricing" className="py-1 hover:text-[#DFB842] transition-colors">
            Pricing
          </Link>
          <Link to="/about" className="py-1 hover:text-[#DFB842] transition-colors">
            About
          </Link>
        </nav>

        {/* Legal Pages Navigation */}
        <nav
          aria-label="Legal documentation navigation"
          className="mx-auto grid max-w-5xl grid-cols-1 gap-2.5 border-t border-white/[0.06] pt-5 text-xs text-zinc-400 md:flex md:flex-wrap md:justify-center md:gap-x-5 md:gap-y-2"
        >
          {LEGAL_PAGES.map((p) => (
            <a
              key={p.to}
              href={p.to}
              onClick={(e) => handleLegalClick(e, p.to)}
              className="py-1 transition-colors hover:text-[#C59B27] cursor-pointer"
            >
              {p.label}
            </a>
          ))}
          <button
            type="button"
            onClick={() => openCookiePreferencesModal()}
            className="py-1 font-semibold text-[#C59B27] transition-colors hover:text-[#FAF8F5] underline underline-offset-2 cursor-pointer"
          >
            Consent Preferences
          </button>
        </nav>

        <div className="glass-surface mx-auto mt-7 mb-5 max-w-4xl px-5 py-4 text-left space-y-2">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#DFB842]">
            <Scale className="h-3.5 w-3.5 shrink-0" />
            <span>Statutory Safe Harbor &amp; Practice Scope</span>
          </div>
          <p className="text-xs leading-relaxed text-zinc-300 font-sans">
            ASJi Web and Legal Solution provides legal-tech software, compliance engineering, and
            research automation; formal legal opinions, statutory sign-offs, and court/arbitral
            representation are executed exclusively through independent em-panelled enrolled
            advocates.
          </p>
          {safeHarborDisclaimer && (
            <p className="text-[11px] leading-relaxed text-zinc-400 font-sans border-t border-[#C59B27]/20 pt-2">
              {safeHarborDisclaimer}
            </p>
          )}
        </div>

        {/* Legal Disclaimer */}
        <p className="mx-auto mt-5 max-w-2xl px-2 text-[11px] leading-relaxed text-zinc-500">
          ASJi One reports provide rule-based technical observations of publicly observable web
          signals across 15 global privacy frameworks and do not constitute formal legal advice.
          Grievance &amp; privacy inquiries:{" "}
          <a
            href={`mailto:${LEGAL.contactEmail}`}
            className="underline text-zinc-300 hover:text-[#C59B27]"
          >
            {LEGAL.contactEmail}
          </a>
        </p>

        {/* Copyright */}
        <p suppressHydrationWarning className="mt-4 text-xs font-medium text-zinc-400">
          © {new Date().getFullYear()} {LEGAL.legalEntity} · Built in Jaipur, India ·{" "}
          {LEGAL.operator} Trust Intelligence
        </p>
      </div>
    </footer>
  );
}
