import { useState, type ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { LegalModal } from "@/components/LegalModal";

interface PageShellProps {
  children: ReactNode;
  safeHarborDisclaimer?: string;
}

export function PageShell({ children, safeHarborDisclaimer }: PageShellProps) {
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalModalTitle, setLegalModalTitle] = useState("");
  const [legalModalContent, setLegalModalContent] = useState("");

  return (
    <div className="min-h-[calc(100vh-3rem)] bg-transparent text-[#FAF8F5] flex flex-col selection:bg-[#C59B27]/30 selection:text-[#FAF8F5]">
      <div className="flex-1 w-full">{children}</div>
      <Footer
        safeHarborDisclaimer={safeHarborDisclaimer}
        onOpenLegalModal={(title, content) => {
          setLegalModalTitle(title);
          setLegalModalContent(content);
          setLegalModalOpen(true);
        }}
      />
      <LegalModal
        isOpen={legalModalOpen}
        onClose={() => setLegalModalOpen(false)}
        title={legalModalTitle}
        content={legalModalContent}
      />
    </div>
  );
}
