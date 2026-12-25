import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import type { AuditReport } from "../src/lib/audit-types";
import {
  findRecentAuditByTarget,
  getAuditFromDb,
  listAuditsFromDb,
  purgeAuditFromDb,
  saveAuditToDb,
} from "../src/lib/db.server";

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf-8");
}

function makeSampleReport(target: string, score: number, summary: string): AuditReport {
  return {
    target,
    score,
    summary,
    framework: "ind-dpdp",
    criticalLeaks: [],
    remediationSteps: [],
    scannedAtUtc: new Date().toISOString(),
  } as AuditReport;
}

describe("Cross-account isolation & object-level authorization (db.server.ts)", () => {
  it("isolates records by ownerId across save, get, list, cache lookup, and delete", async () => {
    const sharedDomain = `isolation-${Date.now()}.example`;
    const accountA = "acct_alpha_iso_test";
    const accountB = "acct_beta_iso_test";

    let idA = "";
    let idB = "";

    try {
      const savedA = await saveAuditToDb(
        makeSampleReport(sharedDomain, 42, "Account A confidential report"),
        sharedDomain,
        accountA,
      );
      idA = savedA.id;

      // Account B saving the same target domain must NOT overwrite Account A's record
      const savedB = await saveAuditToDb(
        makeSampleReport(sharedDomain, 91, "Account B confidential report"),
        sharedDomain,
        accountB,
      );
      idB = savedB.id;
      assert.notEqual(idA, idB, "Distinct accounts scanning the same domain must get distinct IDs");

      // Fail-closed: missing access context returns null / false
      assert.equal(
        await getAuditFromDb(idA),
        null,
        "getAuditFromDb must deny calls without access context",
      );
      assert.equal(
        await purgeAuditFromDb(idA),
        false,
        "purgeAuditFromDb must deny calls without access context",
      );

      // Cross-account read must be denied
      assert.equal(
        await getAuditFromDb(idA, { visitorId: accountB }),
        null,
        "Account B must not read Account A's audit record",
      );
      assert.equal(
        await getAuditFromDb(idB, { visitorId: accountA }),
        null,
        "Account A must not read Account B's audit record",
      );

      // Same-account read must succeed with isolated data
      const readA = await getAuditFromDb(idA, { visitorId: accountA });
      assert.ok(readA);
      assert.equal(readA.score, 42);
      assert.equal(readA.summary, "Account A confidential report");

      const readB = await getAuditFromDb(idB, { visitorId: accountB });
      assert.ok(readB);
      assert.equal(readB.score, 91);
      assert.equal(readB.summary, "Account B confidential report");

      // Cache lookup must be owner-scoped
      const cachedA = await findRecentAuditByTarget(sharedDomain, 0, accountA);
      const cachedB = await findRecentAuditByTarget(sharedDomain, 0, accountB);
      assert.equal(cachedA?.score, 42);
      assert.equal(cachedB?.score, 91);
      assert.equal(await findRecentAuditByTarget(sharedDomain, 0, "acct_gamma_iso_test"), null);

      // Listing must only return the requesting account's records and block wildcard "all"
      const listA = await listAuditsFromDb(accountA);
      assert.ok(listA.some((r) => r.id === idA));
      assert.ok(!listA.some((r) => r.id === idB));

      const listB = await listAuditsFromDb(accountB);
      assert.ok(listB.some((r) => r.id === idB));
      assert.ok(!listB.some((r) => r.id === idA));

      const wildcardAttempt = await listAuditsFromDb("all");
      assert.equal(
        wildcardAttempt.length,
        0,
        'Passing "all" as visitorId must not bypass owner filtering',
      );

      // Cross-account delete must be denied and preserve victim record
      assert.equal(
        await purgeAuditFromDb(idA, { visitorId: accountB }),
        false,
        "Account B must not delete Account A's record",
      );
      assert.ok(
        await getAuditFromDb(idA, { visitorId: accountA }),
        "Account A's record must still exist after rejected cross-account delete",
      );

      // Admin context can read both records
      assert.ok(await getAuditFromDb(idA, { isAdmin: true }));
      assert.ok(await getAuditFromDb(idB, { isAdmin: true }));

      // Owner can delete their own record
      assert.equal(await purgeAuditFromDb(idA, { visitorId: accountA }), true);
      assert.equal(await getAuditFromDb(idA, { visitorId: accountA }), null);
      idA = "";
    } finally {
      if (idA) await purgeAuditFromDb(idA, { isAdmin: true });
      if (idB) await purgeAuditFromDb(idB, { isAdmin: true });
    }
  });

  it("rejects malformed or traversal record identifiers", async () => {
    assert.equal(await getAuditFromDb("../secret", { isAdmin: true }), null);
    assert.equal(await getAuditFromDb("a", { isAdmin: true }), null);
    assert.equal(await purgeAuditFromDb("../../.env", { isAdmin: true }), false);
    assert.deepEqual(await listAuditsFromDb(""), []);
    assert.deepEqual(await listAuditsFromDb("bad/id"), []);
  });
});

describe("Object-level authorization invariants (rules & data services)", () => {
  it("enforces dual path + document-field ownership in firestore.rules", () => {
    const rules = readRepoFile("firestore.rules");

    assert.ok(
      rules.includes(
        "allow get, delete: if isOwner(userId) && isValidId(userId) && (resource == null || resource.data.uid == request.auth.uid);",
      ),
      "users/{userId} must verify both path UID and doc uid field",
    );
    assert.ok(
      rules.includes("allow list: if isOwner(userId) && resource.data.userId == request.auth.uid;"),
      "users/{userId}/audits and notices must enforce doc userId match on list",
    );
    assert.ok(
      rules.includes("allow list: if isOwner(userId) && resource.data.uid == request.auth.uid;"),
      "users/{userId}/consents must enforce doc uid match on list",
    );
    assert.ok(
      rules.includes("resource == null || resource.data.domain == domain"),
      "licenses/{domain} get must verify doc domain matches path domain",
    );
    assert.ok(
      rules.includes("resource == null || resource.data.audit_ref_id == scanId"),
      "audit_scans/{scanId} get must verify doc audit_ref_id matches path scanId",
    );
    assert.ok(
      rules.includes("isValidDomainId(request.resource.data.domain)"),
      "transactions/audit_scans/payment_unlocks must validate domain format",
    );
  });

  it("enforces owner verification and ID validation in client Firestore services and auth-context", () => {
    const fsSvc = readRepoFile("src/lib/firestore-service.ts");
    assert.ok(fsSvc.includes("function assertCurrentOwner(userId: string)"));
    assert.ok(fsSvc.includes('where("userId", "==", userId)'));
    assert.ok(fsSvc.includes("SAFE_AUDIT_REF_RE.test(clean)"));
    assert.ok(fsSvc.includes("if (!lawId || !SAFE_DOC_ID_RE.test(lawId)) return null;"));
    assert.ok(
      fsSvc.includes("Forbidden: Cannot submit a payment request on behalf of another user."),
    );

    const authCtx = readRepoFile("src/lib/auth-context.tsx");
    assert.ok(authCtx.includes('where("userId", "==", uid)'));
    assert.ok(authCtx.includes('where("uid", "==", uid)'));
  });
});
