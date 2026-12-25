import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { PricingPage } from "@/components/pages/PricingPage";
import { RemediationBillingModal } from "@/components/RemediationBillingModal";

type BillingTier = "patch-code" | "dpdp-india" | "gdpr-global" | "full-bundle";
type NavTab = "scanner" | "atlas" | "politech" | "coreintegra" | "adr" | "pricing" | "about";

const TAB_TO_ROUTE: Record<
  NavTab,
  "/" | "/atlas" | "/politech" | "/coreintegra" | "/adr" | "/pricing" | "/about"
> = {
  scanner: "/",
  atlas: "/atlas",
  politech: "/politech",
  coreintegra: "/coreintegra",
  adr: "/adr",
  pricing: "/pricing",
  about: "/about",
};

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing & Retainers — ASJi One" },
      {
        name: "description",
        content:
          "Transparent pricing for technical compliance remediation, CoreIntegra PRO sprints, ADR Suite automation, and PoliTech campaigns.",
      },
    ],
  }),
  component: PricingRoutePage,
});

function PricingRoutePage() {
  const navigate = useNavigate();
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
        <PricingPage
          onOpenUnlockModal={handleOpenUnlockModal}
          setActiveTab={(tab) => navigate({ to: TAB_TO_ROUTE[tab] })}
        />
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
