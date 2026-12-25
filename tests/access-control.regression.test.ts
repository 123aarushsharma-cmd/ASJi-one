import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import {
  assertSafePublicHost,
  assertSafePublicUrl,
  extractBearerToken,
  getClientIpFromRequest,
  isAllowlistedApiPath,
  isMasterAdminEmail,
  requireAdminApiRequest,
  verifyFirebaseAdminIdToken,
  verifyFirebaseIdToken,
} from "../src/lib/security.server";

const BASE_URL = process.env.TEST_BASE_URL || "http://127.0.0.1:3000";

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf-8");
}

describe("Access control policy unit tests", () => {
  it("allowlists only exact known API paths (deny-by-default)", () => {
    assert.equal(isAllowlistedApiPath("/api/adr/bundle"), true);
    assert.equal(isAllowlistedApiPath("/api/adr/clause-scan"), true);
    assert.equal(isAllowlistedApiPath("/api/adr/odr-packet"), true);
    assert.equal(isAllowlistedApiPath("/api/adr/bundle/"), true);

    assert.equal(isAllowlistedApiPath("/api"), false);
    assert.equal(isAllowlistedApiPath("/api/users"), false);
    assert.equal(isAllowlistedApiPath("/api/admin"), false);
    assert.equal(isAllowlistedApiPath("/api/internal/config"), false);
    assert.equal(isAllowlistedApiPath("/api/adr/bundle/extra"), false);
    assert.equal(isAllowlistedApiPath("/api/adr/../admin"), false);
  });

  it("matches only canonical master admin emails", () => {
    assert.equal(isMasterAdminEmail("123.aarushsharma@gmail.com"), true);
    assert.equal(isMasterAdminEmail("HELLO@ASJIONE.COM"), true);
    assert.equal(isMasterAdminEmail("asji.online@gmail.com"), false);
    assert.equal(isMasterAdminEmail("attacker@example.com"), false);
    assert.equal(isMasterAdminEmail(""), false);
    assert.equal(isMasterAdminEmail(null), false);
  });

  it("rejects missing, non-Bearer, short, and oversized Authorization headers", () => {
    assert.equal(extractBearerToken(new Request("http://localhost/api/adr/bundle")), null);
    assert.equal(
      extractBearerToken(
        new Request("http://localhost/api/adr/bundle", {
          headers: { authorization: "Basic dXNlcjpwYXNz" },
        }),
      ),
      null,
    );
    assert.equal(
      extractBearerToken(
        new Request("http://localhost/api/adr/bundle", {
          headers: { authorization: "Bearer short" },
        }),
      ),
      null,
    );
    assert.equal(
      extractBearerToken(
        new Request("http://localhost/api/adr/bundle", {
          headers: { authorization: `Bearer ${"a".repeat(5000)}` },
        }),
      ),
      null,
    );
  });

  it("rejects forged and malformed Firebase ID tokens", async () => {
    assert.equal(await verifyFirebaseIdToken(undefined), null);
    assert.equal(await verifyFirebaseIdToken(""), null);
    assert.equal(await verifyFirebaseIdToken("not-a-valid-token"), null);
    assert.equal(
      await verifyFirebaseAdminIdToken("eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.forged.signature"),
      null,
    );

    const missingAuth = await requireAdminApiRequest(
      new Request("http://localhost/api/adr/bundle", { method: "POST" }),
    );
    assert.equal(missingAuth.ok, false);
    if (!missingAuth.ok) assert.equal(missingAuth.status, 401);

    const forgedAuth = await requireAdminApiRequest(
      new Request("http://localhost/api/adr/bundle", {
        method: "POST",
        headers: {
          authorization: "Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.forged.signature12345",
        },
      }),
    );
    assert.equal(forgedAuth.ok, false);
    if (!forgedAuth.ok) assert.equal(forgedAuth.status, 401);
  });

  it("sanitizes spoofed non-IP forwarding headers", () => {
    const req = new Request("http://localhost/", {
      headers: {
        "x-forwarded-for": "not-an-ip, 203.0.113.9",
      },
    });
    assert.equal(getClientIpFromRequest(req), "203.0.113.9");

    const badReq = new Request("http://localhost/", {
      headers: {
        "x-forwarded-for": "spoofed-value-123",
        "x-real-ip": "invalid",
      },
    });
    assert.equal(getClientIpFromRequest(badReq), "local-client");
  });

  it("blocks internal, metadata, credentialed, and non-standard-port SSRF URLs", async () => {
    await assert.rejects(() => assertSafePublicHost("localhost"));
    await assert.rejects(() => assertSafePublicHost("127.0.0.1"));
    await assert.rejects(() => assertSafePublicHost("169.254.169.254"));
    await assert.rejects(() => assertSafePublicHost("metadata.google.internal"));
    await assert.rejects(() => assertSafePublicHost("10.0.0.1"));
    await assert.rejects(() => assertSafePublicHost("::1"));
    await assert.rejects(() => assertSafePublicUrl("file:///etc/passwd"));
    await assert.rejects(() => assertSafePublicUrl("http://user:pass@example.com"));
    await assert.rejects(() => assertSafePublicUrl("http://example.com:6379/"));
  });
});

let liveServerAvailablePromise: Promise<boolean> | undefined;

function isLiveServerAvailable(): Promise<boolean> {
  if (!liveServerAvailablePromise) {
    liveServerAvailablePromise = fetch(`${BASE_URL}/.well-known/security.txt`, {
      signal: AbortSignal.timeout(1000),
    })
      .then((res) => res.ok)
      .catch(() => false);
  }
  return liveServerAvailablePromise;
}

async function sendAppRequest(pathName: string, init?: RequestInit): Promise<Response> {
  if (await isLiveServerAvailable()) {
    return fetch(`${BASE_URL}${pathName}`, init);
  }
  const serverEntry = (await import("../src/server")).default;
  return serverEntry.fetch(new Request(`http://127.0.0.1:3000${pathName}`, init), {}, {});
}

describe("Live HTTP deny-by-default regression tests", () => {
  it("returns 401 for unauthenticated POST requests to all /api/adr/* endpoints", async () => {
    for (const route of ["/api/adr/bundle", "/api/adr/clause-scan", "/api/adr/odr-packet"]) {
      const res = await sendAppRequest(route, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      assert.equal(res.status, 401, `${route} must return 401 when unauthenticated`);
      const cc = res.headers.get("cache-control") || "";
      assert.ok(cc.includes("no-store"), `${route} should set no-store Cache-Control`);
    }
  });

  it("returns 401 for forged Bearer tokens on /api/adr/* endpoints", async () => {
    const res = await sendAppRequest("/api/adr/clause-scan", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: "Bearer eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.invalid.sig000000000",
      },
      body: JSON.stringify({ clauseText: "test" }),
    });
    assert.equal(res.status, 401);
  });

  it("returns 403 for unknown /api/* routes (deny-by-default)", async () => {
    for (const route of ["/api", "/api/users", "/api/admin/export", "/api/does-not-exist"]) {
      const resGet = await sendAppRequest(route);
      assert.equal(resGet.status, 403, `GET ${route} must be denied by default with 403`);
    }
    const resPost = await sendAppRequest("/api/internal/admin", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(resPost.status, 403);
  });

  it("returns 405 for unsupported HTTP methods on API and root routes", async () => {
    const getAdrApi = await sendAppRequest("/api/adr/bundle", { method: "GET" });
    assert.equal(getAdrApi.status, 405);

    const putAdrApi = await sendAppRequest("/api/adr/bundle", { method: "PUT" });
    assert.equal(putAdrApi.status, 405);

    const delRoot = await sendAppRequest("/", { method: "DELETE" });
    assert.equal(delRoot.status, 405);
  });

  it("rejects cross-origin and cross-site POST requests with 403", async () => {
    const crossOrigin = await sendAppRequest("/", {
      method: "POST",
      headers: {
        origin: "https://evil.example",
        "content-type": "application/json",
      },
      body: JSON.stringify({}),
    });
    assert.equal(crossOrigin.status, 403);

    const crossSite = await sendAppRequest("/", {
      method: "POST",
      headers: {
        "sec-fetch-site": "cross-site",
        "content-type": "application/json",
      },
      body: JSON.stringify({}),
    });
    assert.equal(crossSite.status, 403);
  });

  it("blocks direct HTTP access to sensitive repo, config, source, and traversal paths", async () => {
    const blocked = [
      "/.env",
      "/firestore.rules",
      "/storage.rules",
      "/firebase-blueprint.json",
      "/package.json",
      "/bun.lock",
      "/.data/scans_db.json",
      "/src/lib/security.server.ts",
      "/tests/access-control.regression.test.ts",
    ];
    for (const p of blocked) {
      const res = await sendAppRequest(p);
      assert.equal(res.status, 403, `Sensitive path ${p} must return 403`);
    }

    if (await isLiveServerAvailable()) {
      const traversalRes = await fetch(`${BASE_URL}/%2e%2e/etc/passwd`);
      assert.ok(
        traversalRes.status === 403 || traversalRes.status === 404,
        `Encoded traversal path must be denied (403/404), got ${traversalRes.status}`,
      );
    } else {
      const traversalRes = await sendAppRequest("/..%2fetc%2fpasswd");
      assert.equal(traversalRes.status, 403);
    }
  });

  it("keeps public routes accessible without sign-in walls", async () => {
    const routes = (await isLiveServerAvailable())
      ? ["/", "/adr", "/sitemap.xml", "/.well-known/security.txt"]
      : ["/.well-known/security.txt", "/.well-known/dnt-policy.txt"];
    for (const route of routes) {
      const res = await sendAppRequest(route);
      assert.equal(res.status, 200, `Public route ${route} should remain accessible`);
    }
  });
});

describe("Static Firestore, Storage, and Auth security invariants", () => {
  it("enforces deny-by-default and least-privilege rules in firestore.rules", () => {
    const rules = readRepoFile("firestore.rules");
    assert.ok(
      rules.includes("allow read, write: if false;"),
      "Missing global deny-by-default rule",
    );
    assert.ok(!rules.includes("asji.online@gmail.com"), "Stale admin email must be removed");
    assert.ok(
      rules.includes("request.auth.token.email_verified == true"),
      "Admin/verified email check missing",
    );
    assert.ok(
      rules.includes("match /licenses/{domain}") && rules.includes("allow list: if isAdmin();"),
      "licenses collection must restrict list to admins",
    );
    assert.ok(
      rules.includes("match /payment_unlocks/{unlockId}") &&
        rules.includes("allow list: if isAdmin();"),
      "payment_unlocks collection must restrict list to admins",
    );
    assert.ok(
      rules.includes("match /test/{testId}") &&
        rules.includes("allow get: if testId == 'connection';"),
      "test collection must not allow listing",
    );
    assert.ok(
      rules.includes("match /scan_rate_limits/{userId}") &&
        rules.includes("allow read, write: if false;"),
      "scan_rate_limits must not be client-writable",
    );
    assert.ok(
      rules.includes("match /chat_sessions/{sessionId}") &&
        rules.includes("allow read, write: if false;"),
      "unused chat_sessions must be denied by default",
    );
    assert.ok(
      !rules.includes("allow read, write: if true;"),
      "Wide-open read/write rules are forbidden",
    );
  });

  it("blocks SVG XSS and requires verified owner email in storage.rules", () => {
    const storageRules = readRepoFile("storage.rules");
    assert.ok(
      !storageRules.includes("image/.*"),
      "storage.rules must not allow image/.* (blocks image/svg+xml)",
    );
    assert.ok(
      storageRules.includes("request.auth.token.email_verified == true"),
      "storage.rules must verify email_verified",
    );
    assert.ok(
      storageRules.includes("allow read, write: if false;"),
      "storage.rules must keep deny-by-default fallback",
    );
  });

  it("enforces emailVerified before admin elevation and minimizes public unlock PII", () => {
    const authCtx = readRepoFile("src/lib/auth-context.tsx");
    assert.ok(
      !authCtx.includes(
        'role: "admin",\n        createdAt: serverTimestamp(),\n      });\n\n      let authorized',
      ),
      "adminSignUp must not write role: admin to users collection",
    );
    assert.ok(
      !authCtx.includes('providerId === "google.com"'),
      "auth-context must not bypass emailVerified using providerId heuristic",
    );

    const fsSvc = readRepoFile("src/lib/firestore-service.ts");
    const canonicalBlockMatch = fsSvc.match(
      /\/\/ 2\. (?:Atomically )?[Ww]rite canonical zero-PII verified domain unlock doc[\s\S]*?\/\/ 3\. (?:Atomically )?[Ss]ynchronize minimal zero-PII `licenses` doc[\s\S]*?\);/,
    );
    assert.ok(canonicalBlockMatch, "Could not locate canonical zero-PII write block");
    const canonicalBlock = canonicalBlockMatch[0];
    assert.ok(!canonicalBlock.includes("referenceId"), "Public unlock doc must not expose UTR");
    assert.ok(
      !canonicalBlock.includes("verifiedBy"),
      "Public unlock doc must not expose admin email",
    );
    assert.ok(
      !canonicalBlock.includes("issuedBy"),
      "Public license doc must not expose admin email",
    );
    assert.ok(!canonicalBlock.includes("orgName"), "Public license doc must not expose orgName");
    assert.ok(!canonicalBlock.includes("priceInr"), "Public license doc must not expose priceInr");
  });
});
