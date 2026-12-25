import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { WorldLawsAtlas } from "@/components/WorldLawsAtlas";
import { SovereignLegalMatrix } from "@/components/SovereignLegalMatrix";
import { RemediationBillingModal } from "@/components/RemediationBillingModal";

export const Route = createFileRoute("/atlas")({
  head: () => ({
    meta: [
      { title: "15-Law Global Privacy Atlas — ASJi One" },
      {
        name: "description",
        content:
          "Compare statutory obligations, fine ceilings, breach deadlines, and official regulators across 15 sovereign privacy jurisdictions.",
      },
    ],
  }),
  component: AtlasRoutePage,
});

function AtlasRoutePage() {
  const navigate = useNavigate();
  const [selectedFramework, setSelectedFramework] = useState<string>("ind-dpdp");
  const [unlockOpen, setUnlockOpen] = useState(false);

  return (
    <PageShell>
      <main className="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-14">
        <header className="max-w-3xl space-y-3">
          <p className="font-mono text-xs font-medium tracking-[0.14em] text-[#C9A227]">
            Regulatory Reference
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#FAF8F5] [text-wrap:balance]">
            15-Law Global Privacy Atlas
          </h1>
          <p className="text-sm sm:text-base text-zinc-400 leading-relaxed">
            Explore statutory authorities, penalty ceilings, DPO rules, and breach notification
            timelines across India, Europe, the UK, the Americas, the Middle East, and APAC.
          </p>
        </header>

        <WorldLawsAtlas
          selectedFramework={selectedFramework}
          onSelectFramework={(fw) => {
            setSelectedFramework(fw);
            navigate({ to: "/" });
          }}
        />

        <SovereignLegalMatrix
          selectedFramework={selectedFramework}
          isUnlocked={false}
          onOpenRemediationModal={() => setUnlockOpen(true)}
        />
      </main>

      <RemediationBillingModal
        isOpen={unlockOpen}
        onClose={() => setUnlockOpen(false)}
        onUnlockSuccess={() => setUnlockOpen(false)}
        report={null}
        frameworkId={selectedFramework}
        initialTier="gdpr-global"
      />
    </PageShell>
  );
}
