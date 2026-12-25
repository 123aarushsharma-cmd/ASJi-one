import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { PoliTechPage } from "@/components/pages/PoliTechPage";
import { RemediationBillingModal } from "@/components/RemediationBillingModal";

type BillingTier = "patch-code" | "dpdp-india" | "gdpr-global" | "full-bundle";

export const Route = createFileRoute("/politech")({
  head: () => ({
    meta: [
      { title: "PoliTech — Electoral & Campaign Privacy Compliance | ASJi One" },
      {
        name: "description",
        content:
          "Multilingual voter data consent notices, political ad-disclosure templates, and compliance workflows for campaign committees.",
      },
    ],
  }),
  component: PoliTechRoutePage,
});

function PoliTechRoutePage() {
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [initialTier, setInitialTier] = useState<BillingTier>("full-bundle");

  const handleOpenUnlockModal = (tier?: string) => {
    const resolved: BillingTier =
      tier === "patch-code" ||
      tier === "dpdp-india" ||
      tier === "gdpr-global" ||
      tier === "full-bundle"
        ? tier
        : "full-bundle";
    setInitialTier(resolved);
    setUnlockOpen(true);
  };

  return (
    <PageShell>
      <main className="w-full py-6 sm:py-10">
        <PoliTechPage onOpenUnlockModal={handleOpenUnlockModal} isUnlocked={false} />
      </main>

      <RemediationBillingModal
        isOpen={unlockOpen}
        onClose={() => setUnlockOpen(false)}
        onUnlockSuccess={() => setUnlockOpen(false)}
        report={null}
        frameworkId="ind-dpdp"
        initialTier={initialTier}
      />
    </PageShell>
  );
}
