import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { formatSafeAdrApiError, withEphemeralAdrSandbox } from "@/lib/adr-sandbox.server";
import { processDisputeClauseScan } from "@/lib/adr-processor.server";
import { requireAdminApiRequest } from "@/lib/security.server";

function extractFirstFileFromFormData(formData: FormData): File[] {
  const files: File[] = [];
  for (const [, value] of formData.entries()) {
    if (value && typeof value === "object" && "arrayBuffer" in value && "name" in value) {
      files.push(value as File);
      break; // Contract scanner inspects primary uploaded contract
    }
  }
  return files;
}

export const Route = createFileRoute("/api/adr/clause-scan")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = await requireAdminApiRequest(request);
        if (!auth.ok) {
          return new Response(JSON.stringify({ ok: false, error: auth.error }), {
            status: auth.status,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": "no-store, private",
            },
          });
        }
        try {
          const contentType = (request.headers.get("content-type") || "").toLowerCase();

          let files: File[] = [];
          let pastedText: string | undefined;
          let principalInr: number | undefined;
          let daysOverdue: number | undefined;
          let rbiBankRatePct: number | undefined;

          const parseBoundedNumber = (val: unknown, max: number): number | undefined => {
            if (val === undefined || val === null || val === "") return undefined;
            const n = Number(val);
            if (!Number.isFinite(n) || n < 0 || n > max) {
              throw new Error("Numeric parameter is out of allowed bounds.");
            }
            return n;
          };

          if (contentType.includes("multipart/form-data")) {
            const fd = await request.formData();
            files = extractFirstFileFromFormData(fd);
            pastedText = fd.get("text")
              ? String(fd.get("text"))
              : fd.get("clauseText")
                ? String(fd.get("clauseText"))
                : undefined;
            principalInr = parseBoundedNumber(fd.get("principalInr"), 1e12);
            daysOverdue = parseBoundedNumber(fd.get("daysOverdue"), 36500);
            rbiBankRatePct = parseBoundedNumber(fd.get("rbiBankRatePct"), 100);
          } else {
            const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
            pastedText =
              typeof body.clauseText === "string"
                ? body.clauseText
                : typeof body.text === "string"
                  ? body.text
                  : undefined;
            principalInr = parseBoundedNumber(body.principalInr, 1e12);
            daysOverdue = parseBoundedNumber(body.daysOverdue, 36500);
            rbiBankRatePct = parseBoundedNumber(body.rbiBankRatePct, 100);
          }

          const { result, purgeReceipt } = await withEphemeralAdrSandbox(
            files,
            { allowedExtensions: [".pdf", ".docx", ".txt", ".md"] },
            async ({ stagedFiles }) =>
              processDisputeClauseScan({
                stagedFiles,
                pastedText,
                principalInr,
                daysOverdue,
                rbiBankRatePct,
              }),
          );

          return new Response(
            JSON.stringify({
              ok: true,
              endpoint: "/api/adr/clause-scan",
              sandboxPurge: purgeReceipt,
              analysis: result,
            }),
            {
              status: 200,
              headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "no-store, private",
              },
            },
          );
        } catch (err) {
          const safe = formatSafeAdrApiError(err, "Failed to scan contract dispute clause.");
          return new Response(JSON.stringify({ ok: false, error: safe.message }), {
            status: safe.status,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": "no-store, private",
            },
          });
        }
      },
    },
  },
});
