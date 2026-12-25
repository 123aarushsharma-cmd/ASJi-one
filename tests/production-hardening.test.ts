import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { formatSafeAdrApiError } from "../src/lib/adr-sandbox.server";
import { validateAuditInput } from "../src/lib/audit-input";

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf-8");
}

describe("Regex complexity bounds, safe errors, mass-assignment prevention, and prod config", () => {
  it("rejects oversized inputs before regex validation in audit-input.ts", () => {
    const oversized = "a".repeat(20_000);
    const start = Date.now();
    const res = validateAuditInput(oversized);
    const elapsedMs = Date.now() - start;
    assert.equal(res.ok, false);
    assert.ok(elapsedMs < 50, `Expected fast rejection for oversized input, took ${elapsedMs}ms`);

    const auditInputSrc = readRepoFile("src/lib/audit-input.ts");
    assert.ok(auditInputSrc.includes("if (raw.length > 12_000)"));
    assert.ok(auditInputSrc.includes("<[^>]{0,2000}>"));

    const locScanner = readRepoFile("src/lib/localization-scanner.ts");
    assert.ok(locScanner.includes("escapeRegExp"));
    assert.ok(locScanner.includes("fullContent.slice(0, 200_000)"));
  });

  it("sanitizes unexpected internal errors in ADR API responses while returning safe 400 validation errors", () => {
    const validationErr = new Error(
      'File "evil.exe" rejected due to disallowed executable signature.',
    );
    const safeValidation = formatSafeAdrApiError(validationErr, "Fallback.");
    assert.equal(safeValidation.status, 400);
    assert.ok(safeValidation.message.includes("disallowed executable signature"));

    const internalErr = new Error("ENOENT: no such file or directory, open '/var/secret/key.pem'");
    const safeInternal = formatSafeAdrApiError(internalErr, "Request failed.");
    assert.equal(safeInternal.status, 500);
    assert.equal(safeInternal.message, "Request failed.");
    assert.ok(!safeInternal.message.includes("/var/secret"));

    for (const relPath of [
      "src/routes/api/adr/bundle.ts",
      "src/routes/api/adr/clause-scan.ts",
      "src/routes/api/adr/odr-packet.ts",
    ]) {
      const src = readRepoFile(relPath);
      assert.ok(src.includes("formatSafeAdrApiError"), `${relPath} must use formatSafeAdrApiError`);
    }
  });

  it("enforces explicit field allowlists in saveUserAudit and saveUserNotice (no raw spreads)", () => {
    const fsSvc = readRepoFile("src/lib/firestore-service.ts");
    assert.ok(!fsSvc.includes("...audit,"), "saveUserAudit must not spread raw audit object");
    assert.ok(!fsSvc.includes("...notice,"), "saveUserNotice must not spread raw notice object");
    assert.ok(fsSvc.includes('domain: String(audit.domain || "").slice(0, 255)'));
    assert.ok(fsSvc.includes('title: String(notice.title || "").slice(0, 250)'));
    assert.ok(fsSvc.includes('content: String(notice.content || "").slice(0, 60000)'));
  });

  it("enforces complete defense-in-depth headers in vercel.json and CI dependency scanning workflow", () => {
    const vercel = readRepoFile("vercel.json");
    for (const header of [
      "Strict-Transport-Security",
      "X-Content-Type-Options",
      "X-Frame-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "X-Permitted-Cross-Domain-Policies",
      "Cross-Origin-Opener-Policy",
      "Cross-Origin-Resource-Policy",
      "X-XSS-Protection",
      "Content-Security-Policy",
      "frame-ancestors 'none'",
    ]) {
      assert.ok(vercel.includes(header), `vercel.json missing ${header}`);
    }

    const workflow = readRepoFile(".github/workflows/security-scan.yml");
    assert.ok(workflow.includes("npm install --legacy-peer-deps"));
    assert.ok(workflow.includes("npx tsx --test tests/*.test.ts"));
    assert.ok(workflow.includes("npm run build"));
    assert.ok(workflow.includes('node-version: "20"'));
    assert.ok(workflow.includes("permissions:\n  contents: read"));
  });
});
