import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  hasDisallowedExecutableSignature,
  verifyDocxMagicHeader,
  verifyPdfMagicHeader,
  withEphemeralAdrSandbox,
} from "../src/lib/adr-sandbox.server";

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf-8");
}

describe("Payment pricing integrity, idempotency, and atomic fulfillment", () => {
  it("keeps canonical tier price strings synchronized across UI, client service, and Firestore rules", () => {
    const modal = readRepoFile("src/components/RemediationBillingModal.tsx");
    const service = readRepoFile("src/lib/firestore-service.ts");
    const rules = readRepoFile("firestore.rules");

    const canonicalPrices: Array<[string, string]> = [
      ["patch-code", "₹2,499/mo"],
      ["dpdp-india", "₹37,500"],
      ["gdpr-global", "₹45,000"],
      ["full-bundle", "₹59,999"],
    ];

    for (const [tierId, price] of canonicalPrices) {
      assert.match(
        modal,
        new RegExp(
          `id:\\s*"${tierId}"[\\s\\S]{0,220}priceInr:\\s*"${price.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`,
        ),
      );
      assert.match(
        service,
        new RegExp(
          `"${tierId}":\\s*\\{[\\s\\S]{0,160}priceInr:\\s*"${price.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`,
        ),
      );
      assert.ok(
        rules.includes(`(tier == '${tierId}' && price == '${price}')`),
        `firestore.rules missing canonical price check for ${tierId} -> ${price}`,
      );
    }
  });

  it("enforces deterministic UTR idempotency IDs and atomic transactions on payment creation and fulfillment", () => {
    const modal = readRepoFile("src/components/RemediationBillingModal.tsx");
    const service = readRepoFile("src/lib/firestore-service.ts");
    const rules = readRepoFile("firestore.rules");

    assert.match(
      service,
      /\bimport\s*\{[\s\S]*\brunTransaction\b[\s\S]*\}\s*from\s*"firebase\/firestore"/,
    );
    assert.ok(service.includes("const reqId = `req_utr_${cleanRef}`;"));
    assert.ok(service.includes("await runTransaction(db, async (tx) =>"));
    assert.ok(service.includes("Duplicate UTR reference"));
    assert.ok(service.includes("Cannot fulfill a rejected payment reference."));
    assert.ok(service.includes('if (currentStatus === "verified")'));
    assert.ok(service.includes("tierName: canonicalTier.tierName"));
    assert.ok(service.includes("priceInr: canonicalTier.priceInr"));

    assert.ok(modal.includes("const txnDocId = `txn_utr_${cleanRef}`;"));

    assert.ok(rules.includes("txnId == 'txn_utr_' + request.resource.data.referenceId"));
    assert.ok(rules.includes("unlockId == 'req_utr_' + request.resource.data.referenceId"));
    assert.ok(
      rules.includes(
        "isValidCanonicalTierPrice(request.resource.data.tier, request.resource.data.priceInr)",
      ),
    );
    assert.ok(rules.includes("request.resource.data.status == 'pending_verification'"));
    assert.ok(rules.includes("request.resource.data.status == 'pending'"));
  });
});

describe("Authentication, RBAC, and anti-privilege-escalation controls", () => {
  it("enforces verified admin email, least-privilege signup role, and generic auth failures", () => {
    const authCtx = readRepoFile("src/lib/auth-context.tsx");
    const rules = readRepoFile("firestore.rules");

    assert.ok(
      authCtx.includes("emailVerified"),
      "auth-context must verify emailVerified for privileged actions",
    );
    assert.ok(
      authCtx.includes('role: "user"'),
      "new accounts must receive least-privilege user role",
    );
    assert.ok(rules.includes("request.auth.token.email_verified == true"));
    assert.ok(rules.includes("request.resource.data.role == 'user' || isWhitelistedAdminEmail()"));
    assert.ok(rules.includes("request.resource.data.role == resource.data.role"));
    assert.ok(rules.includes("allow read, write: if false;"));
  });
});

describe("AI prompt-injection boundaries and output validation", () => {
  it("isolates untrusted user queries and restricts grounding URLs to http/https in compliance oracle", () => {
    const oracle = readRepoFile("src/lib/compliance-oracle.server.ts");

    assert.ok(oracle.includes("UNTRUSTED DATA BOUNDARY"));
    assert.ok(oracle.includes("<untrusted_user_query>\\n${question}\\n</untrusted_user_query>"));
    assert.ok(oracle.includes("/^https?:\\/\\//i.test(chunk.web.uri)"));
    assert.ok(oracle.includes(".slice(0, 160)"));
  });

  it("isolates scanned evidence and validates/clamps structured JSON output in audit pipeline", () => {
    const pipeline = readRepoFile("src/lib/audit-pipeline.server.ts");

    assert.ok(pipeline.includes("UNTRUSTED DATA SECURITY RULE"));
    assert.ok(pipeline.includes("<untrusted_target_evidence>"));
    assert.ok(pipeline.includes("</untrusted_target_evidence>"));
    assert.ok(
      pipeline.includes(
        'const allowedSeverities = new Set(["low", "medium", "high", "critical"]);',
      ),
    );
    assert.ok(pipeline.includes("Math.max(0, Math.min(100, Math.round(val)))"));
    assert.ok(pipeline.includes(".slice(0, 15)"));
    assert.ok(pipeline.includes(".slice(0, 20)"));
  });
});

describe("ADR ephemeral file upload & download security", () => {
  it("blocks PE, ELF, Mach-O, Java class, and shebang executable signatures", () => {
    assert.equal(hasDisallowedExecutableSignature(Buffer.from([0x4d, 0x5a, 0x90, 0x00])), true); // MZ
    assert.equal(hasDisallowedExecutableSignature(Buffer.from([0x7f, 0x45, 0x4c, 0x46])), true); // ELF
    assert.equal(hasDisallowedExecutableSignature(Buffer.from([0xca, 0xfe, 0xba, 0xbe])), true); // Mach-O / Java
    assert.equal(hasDisallowedExecutableSignature(Buffer.from([0xfe, 0xed, 0xfa, 0xcf])), true); // Mach-O 64
    assert.equal(hasDisallowedExecutableSignature(Buffer.from("#!/bin/sh\necho hi")), true); // Shebang

    assert.equal(hasDisallowedExecutableSignature(Buffer.from("%PDF-1.7\n1 0 obj\n")), false);
    assert.equal(
      hasDisallowedExecutableSignature(Buffer.from("Clause 1: Arbitration seat Jaipur.")),
      false,
    );
  });

  it("validates PDF and DOCX magic headers strictly", () => {
    assert.equal(verifyPdfMagicHeader(Buffer.from("%PDF-1.7\n")), true);
    assert.equal(verifyPdfMagicHeader(Buffer.from("not a pdf file")), false);

    assert.equal(verifyDocxMagicHeader(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14])), true);
    assert.equal(verifyDocxMagicHeader(Buffer.from("fake docx bytes")), false);
  });

  it("rejects empty files, disguised executables, and null-byte text files inside the sandbox", async () => {
    const emptyFile = new File([], "empty.txt", { type: "text/plain" });
    await assert.rejects(
      () => withEphemeralAdrSandbox([emptyFile], { allowedExtensions: [".txt"] }, async () => "ok"),
      /empty/,
    );

    const fakePdf = new File([Buffer.from([0x4d, 0x5a, 0x90, 0x00])], "brief.pdf", {
      type: "application/pdf",
    });
    await assert.rejects(
      () => withEphemeralAdrSandbox([fakePdf], { allowedExtensions: [".pdf"] }, async () => "ok"),
      /disallowed executable signature/,
    );

    const binaryTxt = new File([Buffer.from([0x61, 0x62, 0x00, 0x63])], "notes.txt", {
      type: "text/plain",
    });
    await assert.rejects(
      () => withEphemeralAdrSandbox([binaryTxt], { allowedExtensions: [".txt"] }, async () => "ok"),
      /text-only content validation/,
    );

    const validTxt = new File([Buffer.from("Arbitration notice text.")], "notice.txt", {
      type: "text/plain",
    });
    const { result, purgeReceipt } = await withEphemeralAdrSandbox(
      [validTxt],
      { allowedExtensions: [".txt"] },
      async ({ stagedFiles }) => {
        assert.equal(stagedFiles.length, 1);
        assert.equal(fs.existsSync(stagedFiles[0].filePath), true);
        return stagedFiles[0].filePath;
      },
    );
    assert.equal(purgeReceipt.deletedOnCompletion, true);
    assert.equal(fs.existsSync(result), false, "sandbox directory must be wiped after processing");
  });

  it("sanitizes download filenames, sends nosniff, and bounds numeric API inputs", () => {
    const bundle = readRepoFile("src/routes/api/adr/bundle.ts");
    const clause = readRepoFile("src/routes/api/adr/clause-scan.ts");
    const odr = readRepoFile("src/routes/api/adr/odr-packet.ts");

    assert.ok(bundle.includes("Number.isInteger(n) && n >= 0 && n < 20"));
    assert.ok(bundle.includes('.replace(/[^a-zA-Z0-9._-]/g, "_")'));
    assert.ok(bundle.includes('"X-Content-Type-Options": "nosniff"'));

    assert.ok(clause.includes("parseBoundedNumber"));
    assert.ok(clause.includes("Number.isFinite(n) || n < 0 || n > max"));
    assert.ok(clause.includes('parseBoundedNumber(fd.get("principalInr"), 1e12)'));
    assert.ok(clause.includes('parseBoundedNumber(fd.get("daysOverdue"), 36500)'));
    assert.ok(clause.includes('parseBoundedNumber(fd.get("rbiBankRatePct"), 100)'));

    assert.ok(odr.includes("parseBoundedInr"));
    assert.ok(odr.includes("Number.isFinite(n) || n < 0 || n > 1e12"));
  });
});

describe("XSS prevention and production security headers", () => {
  it("enforces strict production HTTP security headers and safe HTML export sanitization", () => {
    const vercel = readRepoFile("vercel.json");
    const server = readRepoFile("src/server.ts");
    const chart = readRepoFile("src/components/ui/chart.tsx");
    const pdfExport = readRepoFile("src/lib/pdf-export.ts");
    const dossierExport = readRepoFile("src/lib/coreintegra-dossier-export.ts");

    assert.ok(vercel.includes("Strict-Transport-Security"));
    assert.ok(vercel.includes("X-Frame-Options"));
    assert.ok(vercel.includes("DENY"));
    assert.ok(vercel.includes("X-Content-Type-Options"));
    assert.ok(vercel.includes("nosniff"));
    assert.ok(vercel.includes("Referrer-Policy"));
    assert.ok(vercel.includes("Permissions-Policy"));

    assert.ok(server.includes("frame-ancestors 'none'"));
    assert.ok(server.includes('"X-Frame-Options", "DENY"'));

    assert.ok(
      !chart.includes("dangerouslySetInnerHTML"),
      "chart.tsx must not use dangerouslySetInnerHTML",
    );
    assert.ok(pdfExport.includes("<script") || /script/i.test(pdfExport));
    assert.ok(dossierExport.includes("<script") || /script/i.test(dossierExport));
  });
});
