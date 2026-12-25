import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { formatSafeAdrApiError, withEphemeralAdrSandbox } from "@/lib/adr-sandbox.server";
import { processOdrPacketServer } from "@/lib/adr-processor.server";
import { requireAdminApiRequest } from "@/lib/security.server";

function extractNoticeFilesFromFormData(formData: FormData): File[] {
  const files: File[] = [];
  for (const [, value] of formData.entries()) {
    if (value && typeof value === "object" && "arrayBuffer" in value && "name" in value) {
      files.push(value as File);
    }
  }
  return files;
}

export const Route = createFileRoute("/api/adr/odr-packet")({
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
          let claimantName: string | undefined;
          let claimantEmail: string | undefined;
          let claimantUdyamReg: string | undefined;
          let respondentName: string | undefined;
          let respondentEmail: string | undefined;
          let disputeCategory: string | undefined;
          let claimAmountInr: number | undefined;
          let settledAmountInr: number | undefined;
          let seatCity: string | undefined;
          let neutralName: string | undefined;
          let settlementTermsSummary: string | undefined;
          let bulkNoticesText: string | undefined;

          const parseBoundedInr = (val: unknown): number | undefined => {
            if (val === undefined || val === null || val === "") return undefined;
            const n = Number(val);
            if (!Number.isFinite(n) || n < 0 || n > 1e12) {
              throw new Error("Amount parameter must be a finite non-negative number.");
            }
            return n;
          };

          if (contentType.includes("multipart/form-data")) {
            const fd = await request.formData();
            files = extractNoticeFilesFromFormData(fd);
            const str = (k: string) => (fd.get(k) ? String(fd.get(k)) : undefined);
            claimantName = str("claimantName");
            claimantEmail = str("claimantEmail");
            claimantUdyamReg = str("claimantUdyamReg");
            respondentName = str("respondentName");
            respondentEmail = str("respondentEmail");
            disputeCategory = str("disputeCategory");
            claimAmountInr = parseBoundedInr(fd.get("claimAmountInr"));
            settledAmountInr = parseBoundedInr(fd.get("settledAmountInr"));
            seatCity = str("seatCity");
            neutralName = str("neutralName");
            settlementTermsSummary = str("settlementTermsSummary");
            bulkNoticesText = str("bulkNoticesText");
          } else {
            const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
            const str = (k: string) =>
              typeof body[k] === "string" ? (body[k] as string) : undefined;
            claimantName = str("claimantName");
            claimantEmail = str("claimantEmail");
            claimantUdyamReg = str("claimantUdyamReg");
            respondentName = str("respondentName");
            respondentEmail = str("respondentEmail");
            disputeCategory = str("disputeCategory");
            claimAmountInr = parseBoundedInr(body.claimAmountInr);
            settledAmountInr = parseBoundedInr(body.settledAmountInr);
            seatCity = str("seatCity");
            neutralName = str("neutralName");
            settlementTermsSummary = str("settlementTermsSummary");
            bulkNoticesText =
              typeof body.bulkNoticesText === "string"
                ? body.bulkNoticesText
                : Array.isArray(body.notices)
                  ? JSON.stringify(body.notices)
                  : undefined;
          }

          const { result, purgeReceipt } = await withEphemeralAdrSandbox(
            files,
            { allowedExtensions: [".pdf", ".docx", ".txt", ".csv", ".json", ".md"] },
            async ({ stagedFiles }) =>
              processOdrPacketServer({
                claimantName,
                claimantEmail,
                claimantUdyamReg,
                respondentName,
                respondentEmail,
                disputeCategory,
                claimAmountInr,
                settledAmountInr,
                seatCity,
                neutralName,
                settlementTermsSummary,
                bulkNoticesText,
                stagedFiles,
              }),
          );

          return new Response(
            JSON.stringify({
              ok: true,
              endpoint: "/api/adr/odr-packet",
              sandboxPurge: purgeReceipt,
              packet: result,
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
          const safe = formatSafeAdrApiError(err, "Failed to generate ODR settlement packet.");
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
