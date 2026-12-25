import React, { useEffect, useState } from "react";
import {
  Lock,
  X,
  Check,
  Receipt,
  Mail,
  CreditCard,
  ShieldCheck,
  ArrowRight,
  Copy,
  KeyRound,
  Loader2,
  Building2,
  Scale,
} from "lucide-react";
import { toast } from "sonner";
import { LEGAL } from "@/lib/legal";
import { checkDomainPaymentUnlock, normalizeDomainName } from "@/lib/firestore-service";
import type { AdrRoleTab } from "@/lib/adr-engine";

export type BillingModalTierId = "patch-code" | "dpdp-india" | "gdpr-global" | "full-bundle";

interface AdrPackageOption {
  id: string;
  mappedBillingTier: BillingModalTierId;
  name: string;
  audience: string;
  priceInr: string;
  deliverables: string;
}

const ADR_PACKAGES: AdrPackageOption[] = [
  {
    id: "adr-single-matter",
    mappedBillingTier: "patch-code",
    name: "Single Matter ADR Packet",
    audience: "For individual arbitration & MSME filings",
    priceInr: "₹2,499",
    deliverables: "Full Bates PDF + Editable Word (.docx) + Unredacted Clause & Chronology",
  },
  {
    id: "adr-counsel-suite",
    mappedBillingTier: "dpdp-india",
    name: "Counsel & DPDP Statutory Pack",
    audience: "For law firms & corporate legal teams",
    priceInr: "₹37,500",
    deliverables: "Unlimited ADR Bundles + DPDP Legal Suite + Signed Audit Certificates",
  },
  {
    id: "adr-enterprise",
    mappedBillingTier: "full-bundle",
    name: "Full-Spectrum Enterprise Suite",
    audience: "For ODR platforms & enterprise governance",
    priceInr: "₹59,999",
    deliverables: "Complete ADR Suite + All 15 Sovereign Frameworks + Priority Legal Desk",
  },
];

interface AdrUnlockInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeModule: AdrRoleTab;
  matterReference: string;
  onProceedToUpiCheckout: (tierId: BillingModalTierId) => void;
  onUnlockVerified: (verifiedRef: string, tierName?: string) => void;
}

export function AdrUnlockInvoiceModal({
  isOpen,
  onClose,
  activeModule,
  matterReference,
  onProceedToUpiCheckout,
  onUnlockVerified,
}: AdrUnlockInvoiceModalProps) {
  const [mode, setMode] = useState<"checkout" | "invoice" | "verify">("checkout");
  const [selectedPkgId, setSelectedPkgId] = useState<string>("adr-single-matter");
  const [gatewayRail, setGatewayRail] = useState<"razorpay" | "stripe">("razorpay");

  // Invoice / Checkout request form
  const [orgName, setOrgName] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [gstin, setGstin] = useState("");
  const [invoiceSent, setInvoiceSent] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // License key / domain verification against Firestore
  const [licenseDomainInput, setLicenseDomainInput] = useState("");
  const [verifyingLicense, setVerifyingLicense] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setInvoiceSent(false);
    setCopiedSummary(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const activePackage = ADR_PACKAGES.find((p) => p.id === selectedPkgId) || ADR_PACKAGES[0];
  const moduleLabel =
    activeModule === "ebundle"
      ? "Arbitration E-Bundle (PDF + DOCX + Full Chronology)"
      : activeModule === "clause-msme"
        ? "Unredacted Tiered Dispute Clause & MSME Demand Pack"
        : "ODR Settlement Packet (Mediation Act 2023 + Full JSON/DOCX)";

  const invoiceRequestText = [
    `ASJi ADR SUITE — INVOICE & CHECKOUT REQUEST`,
    `Package Selected : ${activePackage.name} (${activePackage.priceInr})`,
    `Payment Gateway  : ${gatewayRail === "razorpay" ? "Razorpay (INR Cards / UPI / NetBanking)" : "Stripe (International Cards / Corporate Invoice)"}`,
    `Active Module    : ${moduleLabel}`,
    `Matter Reference : ${matterReference || "ASJI-ADR-2026"}`,
    `Organization     : ${orgName || "Pending Client Details"}`,
    `Billing Email    : ${billingEmail || "Pending Client Email"}`,
    `Corporate GSTIN  : ${gstin || "N/A (Standard Corporate Invoice)"}`,
    `Compliance Desk  : ${LEGAL.contactEmail}`,
  ].join("\n");

  const mailtoCheckoutHref = `mailto:${LEGAL.contactEmail}?subject=${encodeURIComponent(
    `Unlock ADR Packet / Invoice Request — ${activePackage.name} (${matterReference || "ADR-2026"})`,
  )}&body=${encodeURIComponent(invoiceRequestText)}`;

  const handleRequestInvoiceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgName.trim() || !billingEmail.trim()) {
      toast.error("Organization name and billing email are required");
      return;
    }
    setInvoiceSent(true);
    toast.success("Invoice & Checkout Summary Prepared", {
      description: `Dispatch directly to ${LEGAL.contactEmail} or complete instant UPI transfer.`,
    });
  };

  const handleCopyInvoiceRequest = async () => {
    try {
      await navigator.clipboard.writeText(invoiceRequestText);
      setCopiedSummary(true);
      toast.success("Invoice summary copied to clipboard");
      setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      toast.error("Could not copy automatically");
    }
  };

  const handleVerifyFirestoreLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeDomainName(licenseDomainInput);
    if (!normalized || normalized.length < 3) {
      toast.error("Enter the licensed organization domain (e.g. yourcompany.com)");
      return;
    }
    setVerifyingLicense(true);
    try {
      const res = await checkDomainPaymentUnlock(normalized);
      if (res.unlocked) {
        onUnlockVerified(normalized, res.tierName || res.tier);
        toast.success(`ADR Suite Unlocked for ${normalized}`, {
          description: "Verified enterprise license active in Firestore.",
        });
        onClose();
      } else {
        toast.error(`No active verified license found for ${normalized}`, {
          description: `Complete checkout or request an invoice via ${LEGAL.contactEmail} to activate.`,
        });
      }
    } catch {
      toast.error("Could not check license status. Please try again.");
    } finally {
      setVerifyingLicense(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="adr-unlock-modal-title"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-3xl rounded-2xl border border-[#C9A227]/45 bg-[#15171C] text-[#FAF8F5] shadow-2xl overflow-hidden my-auto">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#DFB842]/80 to-transparent"
        />

        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#262932] bg-[#0D0E11] px-6 py-5">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#DFB842]">
              <Scale className="h-3.5 w-3.5 shrink-0" />
              <span>ASJi Web &amp; Legal Solution</span>
              <span aria-hidden="true" className="text-zinc-600">
                /
              </span>
              <span className="text-zinc-400">{moduleLabel}</span>
            </div>
            <h2 id="adr-unlock-modal-title" className="font-display text-xl sm:text-2xl font-bold">
              Unlock Full Packet / Request Invoice
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close unlock modal"
            className="rounded-lg border border-[#262932] bg-[#15171C] p-2 text-zinc-400 hover:border-[#C9A227]/50 hover:text-[#FAF8F5] transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="border-b border-[#262932] bg-[#0D0E11]/60 px-6 py-3 flex flex-wrap items-center gap-2">
          {[
            { id: "checkout" as const, label: "Checkout & Payment Rails", icon: CreditCard },
            { id: "invoice" as const, label: "Request GST Invoice", icon: Receipt },
            { id: "verify" as const, label: "Already Licensed? Verify", icon: KeyRound },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-[#DFB842] text-[#0D0E11]"
                    : "border border-[#262932] bg-[#15171C] text-zinc-300 hover:border-[#C9A227]/50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Package Selection Strip (Visible on Checkout & Invoice tabs) */}
          {mode !== "verify" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-zinc-400 uppercase tracking-wider">
                  1. Select ADR Packet / Suite Tier
                </span>
                <span className="text-zinc-400 tabular-nums">
                  Matter Ref:{" "}
                  <strong className="text-[#FAF8F5]">{matterReference || "ADR-2026"}</strong>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {ADR_PACKAGES.map((pkg) => {
                  const selected = pkg.id === selectedPkgId;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPkgId(pkg.id)}
                      className={`rounded-xl border p-4 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                        selected
                          ? "border-[#DFB842] bg-[#0D0E11]"
                          : "border-[#262932] bg-[#0D0E11]/55 hover:border-[#C9A227]/50"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-mono font-bold text-[#FAF8F5]">
                            {pkg.name}
                          </span>
                          {selected && <Check className="h-3.5 w-3.5 text-[#DFB842] shrink-0" />}
                        </div>
                        <div className="font-display text-xl font-bold text-[#DFB842] tabular-nums">
                          {pkg.priceInr}
                        </div>
                        <div className="text-[11px] text-zinc-400 leading-snug">{pkg.audience}</div>
                      </div>
                      <div className="pt-2 border-t border-[#262932] text-[10.5px] font-mono text-zinc-300 leading-relaxed">
                        {pkg.deliverables}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* MODE 1: CHECKOUT & PAYMENT RAILS */}
          {mode === "checkout" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#262932] bg-[#0D0E11] p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#262932] pb-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#FAF8F5]">
                      2. Choose Settlement Rail
                    </h3>
                    <p className="text-xs text-zinc-400">
                      Instant Bank UPI verification via Licensing Vault or request a Razorpay /
                      Stripe checkout link.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-bold text-[#10B981] tabular-nums">
                    {activePackage.priceInr} (+GST if applicable)
                  </span>
                </div>

                {/* Option A: Existing Direct Bank UPI / UTR Licensing Flow */}
                <div className="rounded-xl border border-[#C9A227]/40 bg-[#15171C] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-mono font-bold text-[#DFB842]">
                      Direct Instant UPI / Enterprise Licensing Vault
                    </div>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Pay via Google Pay, PhonePe, Paytm, or corporate UPI and register your
                      12-digit UTR for instant domain/matter activation.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onProceedToUpiCheckout(activePackage.mappedBillingTier)}
                    className="btn-gold inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-mono font-bold cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Open UPI Vault</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Option B: Razorpay / Stripe Card & International Checkout Link */}
                <div className="rounded-xl border border-[#262932] bg-[#15171C] p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono font-bold text-[#FAF8F5]">
                        Razorpay / Stripe Card &amp; NetBanking Checkout Link
                      </div>
                      <p className="text-xs text-zinc-400">
                        Select gateway rail to generate an official checkout link from{" "}
                        <strong className="text-zinc-200">{LEGAL.contactEmail}</strong>.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 bg-[#0D0E11] p-1 rounded-lg border border-[#262932] shrink-0">
                      <button
                        type="button"
                        onClick={() => setGatewayRail("razorpay")}
                        className={`px-3 py-1.5 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          gatewayRail === "razorpay"
                            ? "bg-[#DFB842] text-[#0D0E11]"
                            : "text-zinc-400 hover:text-[#FAF8F5]"
                        }`}
                      >
                        Razorpay (INR)
                      </button>
                      <button
                        type="button"
                        onClick={() => setGatewayRail("stripe")}
                        className={`px-3 py-1.5 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          gatewayRail === "stripe"
                            ? "bg-[#DFB842] text-[#0D0E11]"
                            : "text-zinc-400 hover:text-[#FAF8F5]"
                        }`}
                      >
                        Stripe (Global)
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <a
                      href={mailtoCheckoutHref}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#10B981]/50 bg-[#10B981]/15 px-4 py-2 text-xs font-mono font-bold text-[#10B981] hover:bg-[#10B981]/25 transition-colors"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      <span>
                        Request {gatewayRail === "razorpay" ? "Razorpay" : "Stripe"} Checkout Link (
                        {LEGAL.contactEmail})
                      </span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setMode("invoice")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#262932] bg-[#0D0E11] px-4 py-2 text-xs font-mono font-semibold text-zinc-300 hover:border-[#C9A227]/50 transition-colors cursor-pointer"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      <span>Prepare Formal Tax Invoice</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODE 2: FORMAL GST TAX INVOICE REQUEST */}
          {mode === "invoice" && (
            <form onSubmit={handleRequestInvoiceSubmit} className="space-y-4 font-mono text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[10px] uppercase tracking-wider text-zinc-400">
                    Law Firm / Company Name *
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
                    <input
                      type="text"
                      required
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      placeholder="e.g. Apex Counsel Chambers LLP"
                      className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] pl-9 pr-3 py-2 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] uppercase tracking-wider text-zinc-400">
                    Billing &amp; Delivery Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={billingEmail}
                    onChange={(e) => setBillingEmail(e.target.value)}
                    placeholder="accounts@yourfirm.com"
                    className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] uppercase tracking-wider text-zinc-400">
                    GSTIN / Corporate Tax ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value)}
                    placeholder="e.g. 08AAAAA0000A1Z5"
                    className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] uppercase tracking-wider text-zinc-400">
                    Preferred Checkout Gateway
                  </label>
                  <select
                    value={gatewayRail}
                    onChange={(e) =>
                      setGatewayRail(e.target.value === "stripe" ? "stripe" : "razorpay")
                    }
                    className="w-full rounded-lg border border-[#262932] bg-[#0D0E11] px-3 py-2 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
                  >
                    <option value="razorpay">Razorpay Payment Link (INR / UPI / Cards)</option>
                    <option value="stripe">Stripe Checkout Invoice (Global Cards)</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  className="btn-gold inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-mono font-bold cursor-pointer"
                >
                  <Receipt className="h-3.5 w-3.5" />
                  <span>Generate Invoice Dispatch</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyInvoiceRequest}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#262932] bg-[#0D0E11] px-4 py-2.5 text-xs font-mono text-zinc-300 hover:border-[#DFB842] cursor-pointer"
                >
                  {copiedSummary ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#10B981]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Summary</span>
                    </>
                  )}
                </button>
                <a
                  href={mailtoCheckoutHref}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#10B981]/50 bg-[#10B981]/15 px-4 py-2.5 text-xs font-mono font-bold text-[#10B981] hover:bg-[#10B981]/25 transition-colors"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Email {LEGAL.contactEmail}</span>
                </a>
              </div>

              {invoiceSent && (
                <div className="rounded-xl border border-[#10B981]/45 bg-[#0D0E11] p-4 space-y-2">
                  <div className="text-xs font-bold text-[#10B981] flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Invoice Request Ready for {orgName}</span>
                  </div>
                  <pre className="text-[11px] text-zinc-300 whitespace-pre-wrap leading-relaxed">
                    {invoiceRequestText}
                  </pre>
                </div>
              )}
            </form>
          )}

          {/* MODE 3: VERIFY EXISTING FIRESTORE LICENSE */}
          {mode === "verify" && (
            <form onSubmit={handleVerifyFirestoreLicense} className="space-y-4 font-mono text-xs">
              <div className="rounded-xl border border-[#262932] bg-[#0D0E11] p-5 space-y-3">
                <div className="text-sm font-bold text-[#FAF8F5] font-display">
                  Verify Approved Organization Domain License
                </div>
                <p className="text-xs font-sans text-zinc-400 leading-relaxed">
                  If your firm or organization already holds an approved ASJi One enterprise license
                  in Firestore, enter your licensed domain below to unlock full PDF/DOCX exports and
                  unredacted statutory clauses.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <input
                    type="text"
                    value={licenseDomainInput}
                    onChange={(e) => setLicenseDomainInput(e.target.value)}
                    placeholder="e.g. yourcompany.com"
                    className="flex-1 rounded-lg border border-[#262932] bg-[#15171C] px-3.5 py-2.5 text-xs text-[#FAF8F5] focus:outline-none focus:border-[#DFB842]"
                  />
                  <button
                    type="submit"
                    disabled={verifyingLicense}
                    className="btn-gold inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {verifyingLicense ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    )}
                    <span>Verify &amp; Unlock</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
