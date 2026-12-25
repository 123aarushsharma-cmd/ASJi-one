import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { formatSafeAdrApiError, withEphemeralAdrSandbox } from "@/lib/adr-sandbox.server";
import { processArbitrationEBundle } from "@/lib/adr-processor.server";
import { hasDangerousObjectKey, requireAdminApiRequest } from "@/lib/security.server";

function extractFilesFromFormData(formData: FormData): File[] {
  const collected: File[] = [];
  for (const [, value] of formData.entries()) {
    if (value && typeof value === "object" && "arrayBuffer" in value && "name" in value) {
      collected.push(value as File);
    }
  }
  return collected;
}

export const Route = createFileRoute("/api/adr/bundle")({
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
          let caseTitle = "Commercial Arbitration E-Bundle";
          let seatJurisdiction = "Jaipur, Rajasthan (Arbitration & Conciliation Act, 1996)";
          let orderMode: "chronological" | "custom" = "chronological";
          let tribunalNoticeDateIso: string | undefined;
          let pleadingsCompletedIso: string | undefined;
          let awardDateIso: string | undefined;
          let supplementalEntriesText: string | undefined;
          let exhibitTags: string[] | undefined;
          let exhibitOrderIndices: number[] | undefined;
          let responseMode: "json" | "pdf" = "json";

          if (contentType.includes("multipart/form-data")) {
            const fd = await request.formData();
            files = extractFilesFromFormData(fd);
            caseTitle = String(fd.get("caseTitle") || caseTitle);
            seatJurisdiction = String(fd.get("seatJurisdiction") || seatJurisdiction);
            orderMode =
              String(fd.get("orderMode") || "chronological") === "custom"
                ? "custom"
                : "chronological";
            tribunalNoticeDateIso = fd.get("tribunalNoticeDateIso")
              ? String(fd.get("tribunalNoticeDateIso"))
              : undefined;
            pleadingsCompletedIso = fd.get("pleadingsCompletedIso")
              ? String(fd.get("pleadingsCompletedIso"))
              : undefined;
            awardDateIso = fd.get("awardDateIso") ? String(fd.get("awardDateIso")) : undefined;
            supplementalEntriesText = fd.get("supplementalEntriesText")
              ? String(fd.get("supplementalEntriesText"))
              : undefined;
            responseMode = String(fd.get("responseMode") || "json") === "pdf" ? "pdf" : "json";

            const tagsRaw = fd.get("exhibitTags");
            if (tagsRaw && typeof tagsRaw === "string" && tagsRaw.length <= 4096) {
              try {
                const parsedTags = JSON.parse(tagsRaw) as unknown;
                if (Array.isArray(parsedTags) && !hasDangerousObjectKey(parsedTags)) {
                  exhibitTags = parsedTags
                    .filter((t): t is string => typeof t === "string")
                    .slice(0, 20)
                    .map((t) => t.slice(0, 80));
                }
              } catch {
                exhibitTags = tagsRaw
                  .split(",")
                  .map((s) => s.trim().slice(0, 80))
                  .filter(Boolean)
                  .slice(0, 20);
              }
            }
            const orderRaw = fd.get("exhibitOrderIndices");
            if (orderRaw && typeof orderRaw === "string" && orderRaw.length <= 1024) {
              try {
                const parsedOrder = JSON.parse(orderRaw) as unknown;
                if (Array.isArray(parsedOrder) && !hasDangerousObjectKey(parsedOrder)) {
                  exhibitOrderIndices = parsedOrder
                    .slice(0, 20)
                    .map((n) => Number(n))
                    .filter((n) => Number.isInteger(n) && n >= 0 && n < 20);
                }
              } catch {
                /* ignore malformed order hint */
              }
            }
          } else {
            const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
            caseTitle = typeof body.caseTitle === "string" ? body.caseTitle : caseTitle;
            seatJurisdiction =
              typeof body.seatJurisdiction === "string" ? body.seatJurisdiction : seatJurisdiction;
            orderMode = body.orderMode === "custom" ? "custom" : "chronological";
            tribunalNoticeDateIso =
              typeof body.tribunalNoticeDateIso === "string"
                ? body.tribunalNoticeDateIso
                : undefined;
            pleadingsCompletedIso =
              typeof body.pleadingsCompletedIso === "string"
                ? body.pleadingsCompletedIso
                : undefined;
            awardDateIso = typeof body.awardDateIso === "string" ? body.awardDateIso : undefined;
            supplementalEntriesText =
              typeof body.supplementalEntriesText === "string"
                ? body.supplementalEntriesText
                : typeof body.rawText === "string"
                  ? body.rawText
                  : undefined;
            if (Array.isArray(body.exhibitTags)) {
              exhibitTags = body.exhibitTags.map(String);
            }
            if (Array.isArray(body.exhibitOrderIndices)) {
              exhibitOrderIndices = body.exhibitOrderIndices
                .map((n) => Number(n))
                .filter((n) => Number.isInteger(n) && n >= 0 && n < 20);
            }
            responseMode = body.responseMode === "pdf" ? "pdf" : "json";
          }

          const { result, purgeReceipt } = await withEphemeralAdrSandbox(
            files,
            { allowedExtensions: [".pdf"] },
            async ({ stagedFiles }) =>
              processArbitrationEBundle(stagedFiles, {
                caseTitle,
                seatJurisdiction,
                orderMode,
                tribunalNoticeDateIso,
                pleadingsCompletedIso,
                awardDateIso,
                supplementalEntriesText,
                exhibitTags,
                exhibitOrderIndices,
              }),
          );

          if (responseMode === "pdf") {
            const pdfBuffer = Buffer.from(result.mergedPdfBase64, "base64");
            const safeDownloadName =
              `${result.bundleRefId}_Bates_EBUNDLE.pdf`.replace(/[^a-zA-Z0-9._-]/g, "_") ||
              "ASJi_Bates_EBUNDLE.pdf";
            return new Response(pdfBuffer, {
              status: 200,
              headers: {
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${safeDownloadName}"`,
                "X-Content-Type-Options": "nosniff",
                "X-ASJi-Sandbox-Purged": String(purgeReceipt.deletedOnCompletion),
                "Cache-Control": "no-store, private",
              },
            });
          }

          return new Response(
            JSON.stringify({
              ok: true,
              endpoint: "/api/adr/bundle",
              sandboxPurge: purgeReceipt,
              bundle: result,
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
          const safe = formatSafeAdrApiError(err, "Failed to compile Arbitration E-Bundle.");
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
