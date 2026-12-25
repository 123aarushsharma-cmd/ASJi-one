import { createFileRoute } from "@tanstack/react-router";
import { PageShell } from "@/components/PageShell";
import { AboutPage } from "@/components/pages/AboutPage";
import { StatutoryGrievanceNotice } from "@/components/StatutoryGrievanceNotice";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About & Firm Desk — ASJi Web and Legal Solution" },
      {
        name: "description",
        content:
          "Meet ASJi Web and Legal Solution leadership, practice pillars, grievance redressal desk, and compliance architecture.",
      },
    ],
  }),
  component: AboutRoutePage,
});

function AboutRoutePage() {
  return (
    <PageShell>
      <main className="w-full py-6 sm:py-10 space-y-12">
        <AboutPage />
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
          <StatutoryGrievanceNotice />
        </div>
      </main>
    </PageShell>
  );
}
