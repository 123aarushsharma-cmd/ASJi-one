import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Lock,
  X,
  Mail,
  Copy,
  Check,
  ShieldCheck,
  Phone,
  Crown,
  FileCheck2,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "sonner";

interface CoreIntegraLicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  requestedAction?: string;
  onOpenUnlockModal?: () => void;
}

export function CoreIntegraLicenseModal({
  isOpen,
  onClose,
  requestedAction = "Export Governance Pack & Executive Dossier",
  onOpenUnlockModal,
}: CoreIntegraLicenseModalProps) {
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText("hello@asjione.com");
      setCopiedEmail(true);
      toast.success("Copied hello@asjione.com to clipboard");
      setTimeout(() => setCopiedEmail(false), 2200);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-[#050608]/88 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="coreintegra-license-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-lg rounded-2xl border border-[#DFB842]/55 bg-[#090B0E] p-6 sm:p-8 shadow-[0_28px_80px_-15px_rgba(223,184,66,0.28)] overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#DFB842]/80 to-transparent"
            />

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Enterprise License Modal"
              className="absolute top-4 right-4 rounded-lg border border-[#262932] bg-[#15171C] p-1.5 text-zinc-400 hover:text-[#FAF8F5] hover:border-[#DFB842]/50 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="space-y-5">
              <div className="flex items-start gap-3.5 pr-8">
                <div className="h-11 w-11 shrink-0 rounded-xl border border-[#DFB842]/50 bg-[#DFB842]/12 flex items-center justify-center">
                  <Lock className="h-5 w-5 text-[#DFB842]" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded border border-[#DFB842]/40 bg-[#DFB842]/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[#DFB842]">
                    <Crown className="h-3 w-3" />
                    <span>CoreIntegra Enterprise Vault</span>
                  </div>
                  <h2
                    id="coreintegra-license-title"
                    className="mt-2 font-display text-xl sm:text-2xl font-bold text-[#FAF8F5] leading-snug"
                  >
                    ASJi Enterprise License Required
                  </h2>
                  <p className="mt-1 text-xs font-mono text-[#DFB842]">Contact hello@asjione.com</p>
                </div>
              </div>

              <div className="rounded-xl border border-[#262932] bg-[#111318] p-4 space-y-2.5">
                <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-zinc-400">
                  Restricted Action Attempted
                </div>
                <div className="flex items-center gap-2 text-xs font-mono text-[#FAF8F5]">
                  <FileCheck2 className="h-4 w-4 text-[#DFB842] shrink-0" />
                  <span>{requestedAction}</span>
                </div>
                <p className="text-xs font-sans text-zinc-400 leading-relaxed">
                  Public access to CoreIntegra is strictly restricted to interactive governance
                  preview. Full Governance Pack exports, executive A4 letterhead PDF dossiers, SQL
                  ledger schemas, and automated remediation code patches require an active ASJi
                  Enterprise Domain License.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] font-mono">
                {[
                  "Custom RoPA & Flow Registry Export",
                  "Eighth-Schedule Consent SQL Schema",
                  "Sec. 11–13 DSR SLA Ledger Exports",
                  "72h DPBI & CERT-In Breach Dossier PDF",
                ].map((item) => (
                  <div
                    key={item}
                    className="flex items-center gap-2 rounded-lg border border-[#262932] bg-[#15171C]/80 px-3 py-2 text-zinc-300"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#10B981] shrink-0" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-[#DFB842]/35 bg-gradient-to-br from-[#DFB842]/10 via-[#15171C] to-[#090B0E] p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#DFB842]">
                      ASJi Web &amp; Legal Solution — Licensing Desk
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs font-mono text-[#FAF8F5]">
                      <Mail className="h-3.5 w-3.5 text-[#DFB842]" />
                      <span>hello@asjione.com</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] font-mono text-zinc-400">
                      <Phone className="h-3 w-3 text-[#DFB842]" />
                      <span>+91 82908 41179 · Jaipur, Rajasthan, India</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFB842]/50 bg-[#090B0E] px-3 py-1.5 text-[11px] font-mono text-[#DFB842] hover:bg-[#DFB842]/15 transition-colors cursor-pointer shrink-0"
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#10B981]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Email</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
                {onOpenUnlockModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenUnlockModal();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DFB842]/45 bg-[#15171C] px-4 py-2.5 text-xs font-mono font-semibold text-[#DFB842] hover:bg-[#DFB842]/12 transition-colors cursor-pointer"
                  >
                    <span>Unlock via UTR / Pricing</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                )}
                <a
                  href={`mailto:hello@asjione.com?subject=${encodeURIComponent(
                    "CoreIntegra Enterprise License Request — ASJi One",
                  )}&body=${encodeURIComponent(
                    `Hello ASJi Web & Legal Solution Team,\n\nWe request an Enterprise License for CoreIntegra Governance Suite (${requestedAction}).\n\nOrganization:\nTarget Domain:\nContact Number:`,
                  )}`}
                  className="btn-gold inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-mono font-bold cursor-pointer"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>Email hello@asjione.com</span>
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
