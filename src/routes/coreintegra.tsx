import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { CoreIntegraPage } from "@/components/pages/CoreIntegraPage";
import { RemediationBillingModal } from "@/components/RemediationBillingModal";

export const Route = createFileRoute("/coreintegra")({
  head: () => ({
    meta: [
      { title: "CoreIntegra PRO — RoPA, Consent & DSR Workspace | ASJi One" },
      {
        name: "description",
        content:
          "Enterprise privacy operations workspace with RoPA registries, consent ledger schemas, DSR ticket tracking, and breach SOPs.",
      },
    ],
  }),
  component: CoreIntegraRoutePage,
});

function CoreIntegraRoutePage() {
  const [unlockOpen, setUnlockOpen] = useState(false);

  return (
    <PageShell>
      <main className="w-full py-6 sm:py-10">
        <CoreIntegraPage onOpenUnlockModal={() => setUnlockOpen(true)} />
      </main>

      <RemediationBillingModal
        isOpen={unlockOpen}
        onClose={() => setUnlockOpen(false)}
        onUnlockSuccess={() => setUnlockOpen(false)}
        report={null}
        frameworkId="ind-dpdp"
        initialTier="full-bundle"
      />
    </PageShell>
  );
}
