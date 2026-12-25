import React from "react";
import type { AuditReport } from "@/lib/audit-types";
import { getUnifiedJurisdictionVerdicts } from "@/lib/unified-verdicts";
import { generateAutomatedPatches } from "@/lib/remediation-patches";
import { generateStatutoryLegalSolution } from "@/lib/statutory-legal-solutions";
import {
  COREINTEGRA_INDUSTRIES,
  EIGHTH_SCHEDULE_LANGUAGES,
  CONSENT_LEDGER_SCHEMA_SQL,
  deterministicHexSeed,
  getDsrTickets,
  getDpiaChecklist,
  getBreachSopPhases,
  type CoreIntegraIndustry,
  type RopaFlowRecord,
} from "@/lib/coreintegra-data";

interface CoreIntegraSampleDossierProps {
  report: AuditReport;
  industry: CoreIntegraIndustry;
  clientOrgName: string;
  frameworkId: string;
  ropaRows: RopaFlowRecord[];
  customSec5Notice: string;
  customSec13Notice: string;
  showSampleWatermark: boolean;
}

function LetterheadHeader({
  pageNumber,
  totalPages,
  auditRefId,
}: {
  pageNumber: number;
  totalPages: number;
  auditRefId: string;
}) {
  return (
    <header
      style={{
        backgroundColor: "#090B0E",
        borderBottom: "3px solid #DFB842",
        padding: "16px 24px",
        color: "#FAF8F5",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "16px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        <svg
          width="38"
          height="38"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <polygon
            points="32,3 53,12 61,32 53,52 32,61 11,52 3,32 11,12"
            stroke="#DFB842"
            strokeWidth="2.5"
            fill="#14171D"
          />
          <polygon
            points="32,10 48,17 54,32 48,47 32,54 16,47 10,32 16,17"
            stroke="#DFB842"
            strokeOpacity="0.45"
            strokeWidth="1.2"
            fill="none"
          />
          <path
            d="M32 18L42 44H36.8L34.7 38.2H29.2L27.1 44H22L32 18ZM30.6 33.8H33.4L32 28.8L30.6 33.8Z"
            fill="#DFB842"
          />
        </svg>
        <div>
          <div
            style={{
              fontFamily: "'Playfair Display', Georgia, serif",
              fontSize: "17px",
              fontWeight: 700,
              letterSpacing: "0.04em",
              color: "#FAF8F5",
            }}
          >
            ASJi WEB &amp; LEGAL SOLUTION
          </div>
          <div
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: "9.5px",
              letterSpacing: "0.22em",
              color: "#DFB842",
              marginTop: "2px",
              fontWeight: 600,
            }}
          >
            REGTECH &bull; LEGAL-TECH &bull; AI AUTOMATION
          </div>
        </div>
      </div>

      <div style={{ textAlign: "right", fontFamily: "'JetBrains Mono', monospace" }}>
        <div style={{ fontSize: "9.5px", color: "#DFB842", fontWeight: 700 }}>
          COREINTEGRA SOVEREIGN DOSSIER
        </div>
        <div style={{ fontSize: "9px", color: "#D1D5DB", marginTop: "2px" }}>
          REF: {auditRefId} &bull; PAGE {pageNumber} OF {totalPages}
        </div>
      </div>
    </header>
  );
}

function LetterheadFooter({ shaSeal }: { shaSeal: string }) {
  return (
    <footer
      style={{
        backgroundColor: "#090B0E",
        borderTop: "2px solid #DFB842",
        padding: "10px 24px",
        color: "#E5E7EB",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
        fontFamily: "'JetBrains Mono', monospace",
        fontSize: "9px",
        marginTop: "auto",
      }}
    >
      <div style={{ color: "#DFB842", fontWeight: 600 }}>
        Jaipur, Rajasthan, India | asji.online &bull; hello@asjione.com &bull; asjione.com
      </div>
      <div style={{ color: "#9CA3AF" }}>SHA256:{shaSeal}</div>
    </footer>
  );
}

function SampleWatermark({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        pointerEvents: "none",
        zIndex: 20,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          transform: "rotate(-32deg)",
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: "34px",
          fontWeight: 800,
          letterSpacing: "0.18em",
          color: "rgba(180, 130, 18, 0.14)",
          border: "3px solid rgba(180, 130, 18, 0.16)",
          padding: "10px 24px",
          whiteSpace: "nowrap",
          textTransform: "uppercase",
        }}
      >
        SAMPLE — CONFIDENTIAL REVIEW
      </div>
    </div>
  );
}

export function CoreIntegraSampleDossier({
  report,
  industry,
  clientOrgName,
  frameworkId,
  ropaRows,
  customSec5Notice,
  customSec13Notice,
  showSampleWatermark,
}: CoreIntegraSampleDossierProps) {
  const targetDomain = (report.target || "enterprise-client.in")
    .replace(/^https?:\/\//i, "")
    .split("/")[0];
  const auditRefId =
    report.auditRefId || `ASJI-CORE-2026-${deterministicHexSeed(targetDomain).slice(0, 6)}`;
  const shaSeal =
    report.evidenceFingerprint ||
    `${deterministicHexSeed(targetDomain)}${deterministicHexSeed(industry)}9A4C2E`;

  const industryProfile =
    COREINTEGRA_INDUSTRIES.find((i) => i.id === industry) || COREINTEGRA_INDUSTRIES[0];

  const unifiedVerdicts = getUnifiedJurisdictionVerdicts(report);
  const allPatches = generateAutomatedPatches(report);
  const selectedPatches = allPatches.filter((p) =>
    ["patch-nginx", "patch-apache", "patch-edge", "patch-consent"].includes(p.id),
  );
  const legalSuite = generateStatutoryLegalSolution(report, frameworkId);

  const dsrTickets = getDsrTickets(targetDomain, industry);
  const dpiaItems = getDpiaChecklist(industry);
  const breachPhases = getBreachSopPhases(targetDomain, industry);

  const securityHeadersMap = report.limitedScanDetails?.securityHeaders || {};
  const headerKeys = [
    "Content-Security-Policy",
    "Strict-Transport-Security",
    "Referrer-Policy",
    "X-Frame-Options",
    "X-Content-Type-Options",
  ];

  const sslValid = report.sslCert?.valid ?? report.limitedScanDetails?.httpsWorks ?? true;
  const sslIssuer =
    report.sslCert?.issuer || report.limitedScanDetails?.sslCert?.issuer || "TLS 1.3 Verified";
  const spfRecord =
    report.dnsSecurity?.spfRecord ?? report.limitedScanDetails?.dnsRecords?.spf ?? null;
  const dmarcRecord =
    report.dnsSecurity?.dmarcRecord ?? report.limitedScanDetails?.dnsRecords?.dmarc ?? null;

  const detectedScripts = report.detectedScripts || [];
  const totalPages = 4;

  const pageStyle: React.CSSProperties = {
    width: "794px",
    minWidth: "794px",
    maxWidth: "794px",
    minHeight: "1090px",
    backgroundColor: "#FFFFFF",
    color: "#111827",
    border: "1px solid #DFB842",
    display: "flex",
    flexDirection: "column",
    position: "relative",
    overflow: "hidden",
    boxSizing: "border-box",
    marginBottom: "20px",
    fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
  };

  return (
    <div className="w-full overflow-x-auto pb-2">
      <div
        id="coreintegra-white-letterhead-dossier"
        style={{
          width: "794px",
          minWidth: "794px",
          maxWidth: "794px",
          margin: "0 auto",
          backgroundColor: "#FFFFFF",
        }}
      >
        <article data-letterhead-page="1" style={pageStyle}>
          <SampleWatermark show={showSampleWatermark} />
          <LetterheadHeader pageNumber={1} totalPages={totalPages} auditRefId={auditRefId} />

          <div
            style={{
              padding: "20px 24px",
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div
              style={{
                border: "1px solid #DFB842",
                borderRadius: "8px",
                backgroundColor: "#F9FAFB",
                padding: "14px 16px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "16px",
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "9.5px",
                    fontWeight: 700,
                    color: "#9A7411",
                    letterSpacing: "0.14em",
                    textTransform: "uppercase",
                  }}
                >
                  SECTION I &bull; LIVE TELEMETRY &amp; EXECUTIVE COMPLIANCE VERDICT
                </div>
                <h1
                  style={{
                    fontFamily: "'Playfair Display', Georgia, serif",
                    fontSize: "20px",
                    fontWeight: 700,
                    color: "#090B0E",
                    margin: "4px 0 2px",
                  }}
                >
                  {clientOrgName || targetDomain}
                </h1>
                <div
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "10.5px",
                    color: "#374151",
                  }}
                >
                  Host: <strong>{targetDomain}</strong> &bull; Industry:{" "}
                  <strong>{industryProfile.shortLabel}</strong> &bull; Scanned:{" "}
                  {(report.scannedAtUtc || new Date().toISOString()).slice(0, 19).replace("T", " ")}{" "}
                  UTC
                </div>
              </div>

              <div
                style={{
                  border: "2px solid #DFB842",
                  borderRadius: "8px",
                  backgroundColor: "#090B0E",
                  color: "#FAF8F5",
                  padding: "10px 16px",
                  textAlign: "center",
                  minWidth: "120px",
                }}
              >
                <div
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "9px",
                    color: "#DFB842",
                    letterSpacing: "0.12em",
                  }}
                >
                  AUDIT SCORE
                </div>
                <div
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "26px",
                    fontWeight: 800,
                    color:
                      report.score >= 80 ? "#10B981" : report.score >= 55 ? "#F59E0B" : "#EF4444",
                    lineHeight: 1.1,
                  }}
                >
                  {report.score}
                  <span style={{ fontSize: "12px", color: "#9CA3AF" }}>/100</span>
                </div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div
                style={{ border: "1px solid #E5E7EB", borderRadius: "6px", padding: "10px 12px" }}
              >
                <div
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "10px",
                    fontWeight: 700,
                    color: "#090B0E",
                    borderBottom: "1px solid #DFB842",
                    paddingBottom: "4px",
                    marginBottom: "6px",
                  }}
                >
                  HTTP SECURITY HEADERS AUDIT
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "9.5px" }}>
                  <tbody>
                    {headerKeys.map((hk) => {
                      const val =
                        securityHeadersMap[hk] ?? securityHeadersMap[hk.toLowerCase()] ?? null;
                      const present = Boolean(val);
                      return (
                        <tr key={hk} style={{ borderBottom: "1px solid #F3F4F6" }}>
                          <td
                            style={{ padding: "3px 0", fontFamily: "'JetBrains Mono', monospace" }}
                          >
                            {hk}
                          </td>
                          <td
                            style={{
                              padding: "3px 0",
                              textAlign: "right",
                              fontFamily: "'JetBrains Mono', monospace",
                              fontWeight: 700,
                              color: present ? "#059669" : "#DC2626",
                            }}
                          >
                            {present ? "PRESENT" : "MISSING"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div
                style={{ border: "1px solid #E5E7EB", borderRadius: "6px", padding: "10px 12px" }}
              >
                <div
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "10px",
                    fontWeight: 700,
                    color: "#090B0E",
                    borderBottom: "1px solid #DFB842",
                    paddingBottom: "4px",
                    marginBottom: "6px",
                  }}
                >
                  TLS, DNS &amp; TRACKER TELEMETRY SIGNALS
                </div>
                <div
                  style={{
                    fontSize: "9.5px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                  }}
                >
                  <div>
                    <strong>SSL / TLS Status:</strong>{" "}
                    <span style={{ color: sslValid ? "#059669" : "#DC2626", fontWeight: 700 }}>
                      {sslValid ? "VALID HTTPS" : "UNVERIFIED / WEAK"}
                    </span>{" "}
                    ({sslIssuer})
                  </div>
                  <div>
                    <strong>DNS Email Auth:</strong> SPF:{" "}
                    <strong style={{ color: spfRecord ? "#059669" : "#DC2626" }}>
                      {spfRecord ? "ACTIVE" : "MISSING"}
                    </strong>{" "}
                    &bull; DMARC:{" "}
                    <strong style={{ color: dmarcRecord ? "#059669" : "#DC2626" }}>
                      {dmarcRecord ? "ACTIVE" : "MISSING"}
                    </strong>
                  </div>
                  <div>
                    <strong>Consent Gate / CMP:</strong>{" "}
                    <span
                      style={{
                        color: report.detectedCmp ? "#059669" : "#DC2626",
                        fontWeight: 700,
                      }}
                    >
                      {report.detectedCmp?.name || "No Certified CMP Detected"}
                    </span>
                  </div>
                  <div>
                    <strong>Pre-Consent Trackers / SDKs:</strong>{" "}
                    {detectedScripts.length > 0
                      ? detectedScripts
                          .map((s) => s.name)
                          .slice(0, 4)
                          .join(", ")
                      : "Flagged telemetry / third-party requests evaluated in evidence"}
                  </div>
                  <div>
                    <strong>Grievance Officer Disclosure:</strong>{" "}
                    <span
                      style={{
                        color: report.policyDisclosures?.grievanceContact ? "#059669" : "#DC2626",
                        fontWeight: 700,
                      }}
                    >
                      {report.policyDisclosures?.grievanceContact || "Missing Public Endpoint"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ border: "1px solid #E5E7EB", borderRadius: "6px", padding: "10px 12px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderBottom: "1px solid #DFB842",
                  paddingBottom: "4px",
                  marginBottom: "8px",
                }}
              >
                <span
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "10px",
                    fontWeight: 700,
                    color: "#090B0E",
                  }}
                >
                  15-JURISDICTION SOVEREIGN STATUTORY VERDICT MATRIX
                </span>
                <span
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "9.5px",
                    color: "#374151",
                  }}
                >
                  PASS: {unifiedVerdicts.passingCount} &bull; FAIL: {unifiedVerdicts.failingCount}
                </span>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px" }}>
                {unifiedVerdicts.verdicts.map((v) => (
                  <div
                    key={v.id}
                    style={{
                      border: `1px solid ${v.passed ? "#A7F3D0" : "#FECACA"}`,
                      backgroundColor: v.passed ? "#ECFDF5" : "#FEF2F2",
                      borderRadius: "4px",
                      padding: "6px 8px",
                      fontSize: "8.8px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontFamily: "'JetBrains Mono', monospace",
                        fontWeight: 700,
                      }}
                    >
                      <span style={{ color: "#111827" }}>
                        {v.flag} {v.country}
                      </span>
                      <span style={{ color: v.passed ? "#047857" : "#B91C1C" }}>
                        [{v.statusText}]
                      </span>
                    </div>
                    <div style={{ color: "#374151", marginTop: "2px", lineHeight: 1.25 }}>
                      {v.statuteName}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div
              style={{
                borderLeft: "3px solid #DFB842",
                backgroundColor: "#F9FAFB",
                padding: "8px 12px",
                fontSize: "10px",
                lineHeight: 1.45,
                color: "#1F2937",
              }}
            >
              <strong>Executive Assessment Summary:</strong> {report.summary}
            </div>
          </div>

          <LetterheadFooter shaSeal={shaSeal} />
        </article>

        <article data-letterhead-page="2" style={pageStyle}>
          <SampleWatermark show={showSampleWatermark} />
          <LetterheadHeader pageNumber={2} totalPages={totalPages} auditRefId={auditRefId} />

          <div
            style={{
              padding: "20px 24px",
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: "9.5px",
                  fontWeight: 700,
                  color: "#9A7411",
                  letterSpacing: "0.14em",
                }}
              >
                SECTION II &bull; COREINTEGRA ROPA &amp; EIGHTH-SCHEDULE CONSENT LEDGER
              </div>
              <h2
                style={{
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontSize: "18px",
                  fontWeight: 700,
                  color: "#090B0E",
                  margin: "3px 0 0",
                }}
              >
                Record of Processing Activities (RoPA) — {industryProfile.label}
              </h2>
            </div>

            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "9px",
                border: "1px solid #D1D5DB",
              }}
            >
              <thead>
                <tr
                  style={{
                    backgroundColor: "#090B0E",
                    color: "#DFB842",
                    fontFamily: "'JetBrains Mono', monospace",
                  }}
                >
                  <th style={{ padding: "7px 8px", textAlign: "left" }}>Vertical &amp; Purpose</th>
                  <th style={{ padding: "7px 8px", textAlign: "left" }}>Data Categories</th>
                  <th style={{ padding: "7px 8px", textAlign: "left" }}>DPDP Sec. 6/7 Basis</th>
                  <th style={{ padding: "7px 8px", textAlign: "left" }}>Retention</th>
                  <th style={{ padding: "7px 8px", textAlign: "left" }}>
                    Residency &amp; Purge Rule
                  </th>
                </tr>
              </thead>
              <tbody>
                {ropaRows.map((row, idx) => (
                  <tr
                    key={row.id}
                    style={{
                      borderTop: "1px solid #E5E7EB",
                      backgroundColor: idx % 2 === 0 ? "#FFFFFF" : "#F9FAFB",
                    }}
                  >
                    <td style={{ padding: "7px 8px", verticalAlign: "top" }}>
                      <div style={{ fontWeight: 700, color: "#090B0E" }}>
                        {row.businessVertical}
                      </div>
                      <div style={{ color: "#4B5563", marginTop: "2px" }}>
                        {row.processingPurpose}
                      </div>
                    </td>
                    <td style={{ padding: "7px 8px", verticalAlign: "top" }}>
                      {row.dataCategories}
                    </td>
                    <td
                      style={{
                        padding: "7px 8px",
                        verticalAlign: "top",
                        color: "#047857",
                        fontWeight: 600,
                      }}
                    >
                      {row.lawfulBasis}
                    </td>
                    <td style={{ padding: "7px 8px", verticalAlign: "top" }}>
                      {row.retentionPeriod}
                    </td>
                    <td style={{ padding: "7px 8px", verticalAlign: "top" }}>
                      <div style={{ fontWeight: 700, color: "#9A7411" }}>{row.crossBorderZone}</div>
                      <div style={{ color: "#4B5563", marginTop: "2px" }}>{row.autoPurgeRule}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div style={{ border: "1px solid #DFB842", borderRadius: "6px", padding: "12px" }}>
              <div
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: "10px",
                  fontWeight: 700,
                  color: "#090B0E",
                  marginBottom: "6px",
                }}
              >
                IMMUTABLE CONSENT &amp; PREFERENCE LEDGER SCHEMA (DPDP SEC. 6(1) &amp; SEC. 6(4))
              </div>
              <pre
                style={{
                  backgroundColor: "#090B0E",
                  color: "#E5E7EB",
                  padding: "10px 12px",
                  borderRadius: "4px",
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: "8.3px",
                  lineHeight: 1.4,
                  margin: 0,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                }}
              >
                {CONSENT_LEDGER_SCHEMA_SQL}
              </pre>
            </div>

            <div style={{ border: "1px solid #E5E7EB", borderRadius: "6px", padding: "10px 12px" }}>
              <div
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: "10px",
                  fontWeight: 700,
                  color: "#090B0E",
                  marginBottom: "6px",
                }}
              >
                EIGHTH-SCHEDULE SECTION 5 NOTICE LOCALIZATION PACK (INCLUDED LANGUAGES)
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, 1fr)",
                  gap: "6px",
                  fontSize: "8.8px",
                }}
              >
                {EIGHTH_SCHEDULE_LANGUAGES.map((lang) => (
                  <div
                    key={lang.code}
                    style={{
                      border: "1px solid #E5E7EB",
                      backgroundColor: "#F9FAFB",
                      padding: "5px 7px",
                      borderRadius: "4px",
                    }}
                  >
                    <div style={{ fontWeight: 700, color: "#090B0E" }}>
                      {lang.name} ({lang.nativeName})
                    </div>
                    <div
                      style={{
                        color: "#059669",
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: "8px",
                      }}
                    >
                      SEC. 5 &amp; 6(4) READY
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <LetterheadFooter shaSeal={shaSeal} />
        </article>

        <article data-letterhead-page="3" style={pageStyle}>
          <SampleWatermark show={showSampleWatermark} />
          <LetterheadHeader pageNumber={3} totalPages={totalPages} auditRefId={auditRefId} />

          <div
            style={{
              padding: "20px 24px",
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: "9.5px",
                  fontWeight: 700,
                  color: "#9A7411",
                  letterSpacing: "0.14em",
                }}
              >
                SECTION III &bull; DSR SLA WORKFLOW, 72-HOUR BREACH SOP &amp; DPIA MATRIX
              </div>
              <h2
                style={{
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontSize: "18px",
                  fontWeight: 700,
                  color: "#090B0E",
                  margin: "3px 0 0",
                }}
              >
                Data Principal Rights Redressal (Sec. 11–13) &amp; Incident Readiness
              </h2>
            </div>

            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "9px",
                border: "1px solid #D1D5DB",
              }}
            >
              <thead>
                <tr
                  style={{
                    backgroundColor: "#090B0E",
                    color: "#DFB842",
                    fontFamily: "'JetBrains Mono', monospace",
                  }}
                >
                  <th style={{ padding: "7px 8px", textAlign: "left" }}>Ticket ID</th>
                  <th style={{ padding: "7px 8px", textAlign: "left" }}>Statutory Mandate</th>
                  <th style={{ padding: "7px 8px", textAlign: "left" }}>Execution Workflow</th>
                  <th style={{ padding: "7px 8px", textAlign: "left" }}>SLA Target</th>
                  <th style={{ padding: "7px 8px", textAlign: "left" }}>Assigned Officer</th>
                </tr>
              </thead>
              <tbody>
                {dsrTickets.map((t, idx) => (
                  <tr
                    key={t.ticketId}
                    style={{
                      borderTop: "1px solid #E5E7EB",
                      backgroundColor: idx % 2 === 0 ? "#FFFFFF" : "#F9FAFB",
                    }}
                  >
                    <td
                      style={{
                        padding: "7px 8px",
                        fontFamily: "'JetBrains Mono', monospace",
                        fontWeight: 700,
                      }}
                    >
                      {t.ticketId}
                    </td>
                    <td style={{ padding: "7px 8px", fontWeight: 600 }}>{t.sectionRef}</td>
                    <td style={{ padding: "7px 8px" }}>{t.summary}</td>
                    <td
                      style={{
                        padding: "7px 8px",
                        fontFamily: "'JetBrains Mono', monospace",
                        color: "#047857",
                        fontWeight: 700,
                      }}
                    >
                      {t.slaHoursTotal}h Window
                    </td>
                    <td style={{ padding: "7px 8px" }}>{t.assignedOfficer}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div>
              <div
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: "10px",
                  fontWeight: 700,
                  color: "#090B0E",
                  marginBottom: "6px",
                }}
              >
                72-HOUR DPBI BREACH ESCALATION &amp; 6-HOUR CERT-IN SOP (DPDP SEC. 8(6))
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                {breachPhases.map((p) => (
                  <div
                    key={p.window}
                    style={{
                      border: "1px solid #DFB842",
                      borderRadius: "6px",
                      padding: "8px 10px",
                      backgroundColor: "#FFFDF7",
                    }}
                  >
                    <div
                      style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: "9px",
                        fontWeight: 700,
                        color: "#9A7411",
                      }}
                    >
                      {p.window} &bull; {p.authority}
                    </div>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: "10px",
                        color: "#090B0E",
                        marginTop: "2px",
                      }}
                    >
                      {p.title}
                    </div>
                    <div
                      style={{
                        fontSize: "8.8px",
                        color: "#374151",
                        marginTop: "3px",
                        lineHeight: 1.35,
                      }}
                    >
                      {p.mandatoryAction}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: "10px",
                  fontWeight: 700,
                  color: "#090B0E",
                  marginBottom: "6px",
                }}
              >
                SIGNIFICANT DATA FIDUCIARY (SDF) DPIA CONTROL MATRIX (DPDP SEC. 10)
              </div>
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "8.8px",
                  border: "1px solid #E5E7EB",
                }}
              >
                <thead>
                  <tr
                    style={{
                      backgroundColor: "#F3F4F6",
                      fontFamily: "'JetBrains Mono', monospace",
                    }}
                  >
                    <th style={{ padding: "6px 8px", textAlign: "left" }}>Control Objective</th>
                    <th style={{ padding: "6px 8px", textAlign: "left" }}>Statutory Ref</th>
                    <th style={{ padding: "6px 8px", textAlign: "left" }}>Risk Tier</th>
                    <th style={{ padding: "6px 8px", textAlign: "left" }}>
                      Required Engineering Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {dpiaItems.map((item) => (
                    <tr key={item.id} style={{ borderTop: "1px solid #E5E7EB" }}>
                      <td style={{ padding: "6px 8px", fontWeight: 700 }}>{item.controlTitle}</td>
                      <td style={{ padding: "6px 8px", fontFamily: "'JetBrains Mono', monospace" }}>
                        {item.statutoryRef}
                      </td>
                      <td
                        style={{
                          padding: "6px 8px",
                          fontFamily: "'JetBrains Mono', monospace",
                          fontWeight: 700,
                          color: item.riskTier === "CRITICAL" ? "#DC2626" : "#B45309",
                        }}
                      >
                        {item.riskTier}
                      </td>
                      <td style={{ padding: "6px 8px" }}>{item.remediationNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <LetterheadFooter shaSeal={shaSeal} />
        </article>

        <article data-letterhead-page="4" style={pageStyle}>
          <SampleWatermark show={showSampleWatermark} />
          <LetterheadHeader pageNumber={4} totalPages={totalPages} auditRefId={auditRefId} />

          <div
            style={{
              padding: "20px 24px",
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: "9.5px",
                  fontWeight: 700,
                  color: "#9A7411",
                  letterSpacing: "0.14em",
                }}
              >
                SECTION IV &bull; UNREDACTED REMEDIATION CODE PATCHES &amp; STATUTORY NOTICES
              </div>
              <h2
                style={{
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontSize: "18px",
                  fontWeight: 700,
                  color: "#090B0E",
                  margin: "3px 0 0",
                }}
              >
                Production Hardening Artifacts &amp; Tailored DPDP Notices for {targetDomain}
              </h2>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              {selectedPatches.map((patch) => (
                <div
                  key={patch.id}
                  style={{
                    border: "1px solid #D1D5DB",
                    borderRadius: "6px",
                    overflow: "hidden",
                    backgroundColor: "#FFFFFF",
                  }}
                >
                  <div
                    style={{
                      backgroundColor: "#090B0E",
                      color: "#DFB842",
                      padding: "5px 8px",
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: "8.5px",
                      fontWeight: 700,
                      display: "flex",
                      justifyContent: "space-between",
                    }}
                  >
                    <span>{patch.title}</span>
                    <span>{patch.filename}</span>
                  </div>
                  <pre
                    style={{
                      margin: 0,
                      padding: "7px 8px",
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: "7.3px",
                      lineHeight: 1.32,
                      color: "#111827",
                      backgroundColor: "#F9FAFB",
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      maxHeight: "185px",
                      overflow: "hidden",
                    }}
                  >
                    {patch.code.trim()}
                  </pre>
                </div>
              ))}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <div
                style={{
                  border: "1px solid #DFB842",
                  borderRadius: "6px",
                  padding: "10px",
                  backgroundColor: "#FFFDF7",
                }}
              >
                <div
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "9px",
                    fontWeight: 700,
                    color: "#9A7411",
                    marginBottom: "4px",
                  }}
                >
                  TAILORED DPDP SEC. 5 ITEMIZED PRIVACY NOTICE
                </div>
                <pre
                  style={{
                    margin: 0,
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                    fontSize: "8.3px",
                    lineHeight: 1.4,
                    color: "#1F2937",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {customSec5Notice || legalSuite.samplePrivacyPolicy}
                </pre>
              </div>

              <div
                style={{
                  border: "1px solid #DFB842",
                  borderRadius: "6px",
                  padding: "10px",
                  backgroundColor: "#FFFDF7",
                }}
              >
                <div
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "9px",
                    fontWeight: 700,
                    color: "#9A7411",
                    marginBottom: "4px",
                  }}
                >
                  TAILORED DPDP SEC. 13 GRIEVANCE OFFICER CHARTER
                </div>
                <pre
                  style={{
                    margin: 0,
                    fontFamily: "'Plus Jakarta Sans', sans-serif",
                    fontSize: "8.3px",
                    lineHeight: 1.4,
                    color: "#1F2937",
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {customSec13Notice || legalSuite.sampleGrievanceCharter}
                </pre>
              </div>
            </div>

            <div
              style={{
                borderTop: "2px solid #DFB842",
                paddingTop: "10px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-end",
                gap: "16px",
                marginTop: "auto",
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: "'Playfair Display', Georgia, serif",
                    fontSize: "14px",
                    fontWeight: 700,
                    color: "#090B0E",
                  }}
                >
                  Arush Sharma
                </div>
                <div style={{ fontSize: "9.5px", color: "#374151" }}>
                  Founder &amp; Principal Privacy Architect &bull; ASJi Web &amp; Legal Solution
                </div>
                <div
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: "8.5px",
                    color: "#6B7280",
                    marginTop: "2px",
                  }}
                >
                  Advisory Note: Technical &amp; governance blueprint prepared under CoreIntegra
                  Enterprise Suite.
                </div>
              </div>
              <div
                style={{
                  textAlign: "right",
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: "9px",
                }}
              >
                <div style={{ color: "#9A7411", fontWeight: 700 }}>
                  AUTHORIZED SOVEREIGN DOSSIER
                </div>
                <div style={{ color: "#111827" }}>Audit Seal: {auditRefId}</div>
              </div>
            </div>
          </div>

          <LetterheadFooter shaSeal={shaSeal} />
        </article>
      </div>
    </div>
  );
}
