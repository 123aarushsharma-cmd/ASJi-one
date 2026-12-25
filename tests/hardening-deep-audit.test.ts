import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { normalizeTargetKey } from "../src/lib/db.server";
import {
  hasDangerousObjectKey,
  releaseConcurrencySlot,
  resolveTrustedCorsOrigin,
  stripDangerousKeys,
  tryAcquireConcurrencySlot,
  validateFirebaseJwtClaims,
} from "../src/lib/security.server";

const ROOT = process.cwd();
const DEV_URL = process.env.TEST_APP_URL || "http://127.0.0.1:3000";

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), "utf-8");
}

function makeFakeJwt(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  sig = "c2lnbmF0dXJl",
): string {
  const b64 = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj), "utf-8").toString("base64url");
  return `${b64(header)}.${b64(payload)}.${sig}`;
}

describe("JWT algorithm allowlist and claim pre-validation", () => {
  const projectId = "demo-asji-project";
  const now = 1_800_000_000;
  const validPayload = {
    iss: `https://securetoken.google.com/${projectId}`,
    aud: projectId,
    sub: "user_abc123",
    exp: now + 3600,
    iat: now - 10,
    auth_time: now - 10,
  };

  it("accepts structurally valid RS256 Firebase claims", () => {
    const token = makeFakeJwt({ alg: "RS256", typ: "JWT" }, validPayload);
    const claims = validateFirebaseJwtClaims(token, projectId, now);
    assert.ok(claims);
    assert.equal(claims.sub, "user_abc123");
    assert.equal(claims.aud, projectId);
  });

  it("rejects alg=none, HS256, wrong issuer/audience, expired tokens, future iat, and poisoned payloads", () => {
    assert.equal(
      validateFirebaseJwtClaims(makeFakeJwt({ alg: "none" }, validPayload), projectId, now),
      null,
    );
    assert.equal(
      validateFirebaseJwtClaims(makeFakeJwt({ alg: "HS256" }, validPayload), projectId, now),
      null,
    );
    assert.equal(
      validateFirebaseJwtClaims(
        makeFakeJwt({ alg: "RS256" }, { ...validPayload, iss: "https://evil.example/iss" }),
        projectId,
        now,
      ),
      null,
    );
    assert.equal(
      validateFirebaseJwtClaims(
        makeFakeJwt({ alg: "RS256" }, { ...validPayload, aud: "wrong-project" }),
        projectId,
        now,
      ),
      null,
    );
    assert.equal(
      validateFirebaseJwtClaims(
        makeFakeJwt({ alg: "RS256" }, { ...validPayload, exp: now - 120 }),
        projectId,
        now,
      ),
      null,
    );
    assert.equal(
      validateFirebaseJwtClaims(
        makeFakeJwt({ alg: "RS256" }, { ...validPayload, iat: now + 120 }),
        projectId,
        now,
      ),
      null,
    );
    assert.equal(
      validateFirebaseJwtClaims(
        makeFakeJwt({ alg: "RS256" }, { ...validPayload, sub: "" }),
        projectId,
        now,
      ),
      null,
    );

    const poisonedPayloadStr = JSON.stringify(validPayload).replace(
      "{",
      '{"__proto__":{"isAdmin":true},',
    );
    const poisonedToken = `${Buffer.from('{"alg":"RS256"}').toString("base64url")}.${Buffer.from(poisonedPayloadStr).toString("base64url")}.sig`;
    assert.equal(validateFirebaseJwtClaims(poisonedToken, projectId, now), null);
  });
});

describe("Prototype-pollution guards & safe target keys", () => {
  it("detects and strips __proto__, constructor, and prototype keys recursively", () => {
    const poisoned = JSON.parse(
      '{"safe":1,"__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"bad":1}},"ok":"yes"},"arr":[{"prototype":"x","name":"a"}]}',
    ) as Record<string, unknown>;

    assert.equal(hasDangerousObjectKey(poisoned), true);
    const clean = stripDangerousKeys(poisoned) as Record<string, unknown>;
    assert.equal(hasDangerousObjectKey(clean), false);
    assert.equal(clean.safe, 1);
    assert.equal(({} as Record<string, unknown>).polluted, undefined);
    assert.equal(Object.prototype.hasOwnProperty.call(clean, "__proto__"), false);
    assert.deepEqual(clean.nested, { ok: "yes" });
    assert.deepEqual(clean.arr, [{ name: "a" }]);
  });

  it("blocks dangerous property names in normalizeTargetKey", () => {
    assert.equal(normalizeTargetKey("__proto__"), "");
    assert.equal(normalizeTargetKey("constructor"), "");
    assert.equal(normalizeTargetKey("prototype"), "");
    assert.equal(normalizeTargetKey("https://www.Example.com/path"), "example.com");
  });
});

describe("CORS allowlist & concurrency limiter", () => {
  it("allows only exact trusted origins and rejects wildcards, spoofs, and null origins", () => {
    const reqUrl = new URL("https://preview.asji.local/api/adr/bundle");
    assert.equal(resolveTrustedCorsOrigin("https://asjione.com", reqUrl), "https://asjione.com");
    assert.equal(
      resolveTrustedCorsOrigin("https://www.asjione.com", reqUrl),
      "https://www.asjione.com",
    );
    assert.equal(
      resolveTrustedCorsOrigin("https://preview.asji.local", reqUrl),
      "https://preview.asji.local",
    );
    assert.equal(resolveTrustedCorsOrigin("https://evil.example", reqUrl), null);
    assert.equal(resolveTrustedCorsOrigin("https://asjione.com.evil.example", reqUrl), null);
    assert.equal(resolveTrustedCorsOrigin("null", reqUrl), null);
    assert.equal(resolveTrustedCorsOrigin("javascript:alert(1)", reqUrl), null);
  });

  it("enforces bounded concurrency slots and releases cleanly", () => {
    const key = `test-slot-${Date.now()}`;
    assert.equal(tryAcquireConcurrencySlot(key, 2), true);
    assert.equal(tryAcquireConcurrencySlot(key, 2), true);
    assert.equal(tryAcquireConcurrencySlot(key, 2), false);
    releaseConcurrencySlot(key);
    assert.equal(tryAcquireConcurrencySlot(key, 2), true);
    releaseConcurrencySlot(key);
    releaseConcurrencySlot(key);
  });
});

describe("Static & live deep-audit invariants", () => {
  it("enforces strict zod schemas, CSPRNG, redirect guards, cookie attributes, and server timeouts", () => {
    const auditFn = readRepoFile("src/lib/audit.functions.ts");
    const fsSvc = readRepoFile("src/lib/firestore-service.ts");
    const guard = readRepoFile("src/components/SovereignInspectionGuard.tsx");
    const patches = readRepoFile("src/lib/remediation-patches.ts");
    const recon = readRepoFile("src/lib/network-recon.server.ts");
    const pipeline = readRepoFile("src/lib/audit-pipeline.server.ts");
    const startMjs = readRepoFile("start.mjs");
    const sidebar = readRepoFile("src/components/ui/sidebar.tsx");
    const authCtx = readRepoFile("src/lib/auth-context.tsx");
    const security = readRepoFile("src/lib/security.server.ts");
    const bundle = readRepoFile("src/routes/api/adr/bundle.ts");

    assert.ok(auditFn.includes('import { z } from "zod";'));
    assert.ok(auditFn.includes(".strict()"));
    assert.ok(auditFn.includes("assertNoDangerousKeys(data)"));

    assert.ok(!fsSvc.includes("Math.random()"), "firestore-service must use CSPRNG");
    assert.ok(fsSvc.includes("globalThis.crypto.getRandomValues"));
    assert.ok(fsSvc.includes("Math.max(1, Math.min(200"));

    assert.ok(!guard.includes("Math.random()"), "SovereignInspectionGuard must use CSPRNG");
    assert.ok(guard.includes("globalThis.crypto.getRandomValues"));

    assert.ok(!patches.includes("Math.random()"), "remediation-patches must use CSPRNG");
    assert.ok(patches.includes("globalThis.crypto.getRandomValues"));

    assert.ok(recon.includes("ALLOWED_DOH_TYPES"));
    assert.ok(recon.includes('redirect: "error"'));
    assert.ok(recon.includes("readLimitedResponseText(res, 256 * 1024)"));

    assert.ok(pipeline.includes('redirect: "error"'));
    assert.ok(pipeline.includes("gatewayController.abort(), 12000"));

    assert.ok(startMjs.includes("server.headersTimeout = 10_000"));
    assert.ok(startMjs.includes("server.requestTimeout = 30_000"));
    assert.ok(startMjs.includes("server.keepAliveTimeout = 5_000"));
    assert.ok(startMjs.includes("server.maxHeadersCount = 64"));
    assert.ok(startMjs.includes("shell: false"));

    assert.ok(sidebar.includes("SameSite=Lax"));
    assert.ok(sidebar.includes("; Secure"));

    assert.ok(authCtx.includes("await cred.user.getIdToken(true);"));

    assert.match(
      security,
      /lower === "authorization"[\s\S]{0,40}lower === "cookie"[\s\S]{0,60}lower === "proxy-authorization"/,
    );
    assert.ok(security.includes('redirect: "error"'));
    assert.ok(security.includes("user.localId !== claims.sub"));

    assert.ok(bundle.includes("hasDangerousObjectKey"));
  });

  it("rejects untrusted cross-origin OPTIONS preflight and never reflects untrusted origins", async () => {
    const serverEntry = (await import("../src/server")).default;
    const evilPreflight = await serverEntry.fetch(
      new Request("https://asjione.com/api/adr/bundle", {
        method: "OPTIONS",
        headers: {
          Origin: "https://evil.example",
          "Access-Control-Request-Method": "POST",
        },
      }),
      {},
      {},
    );
    assert.equal(evilPreflight.status, 403);
    assert.equal(evilPreflight.headers.get("access-control-allow-origin"), null);

    const trustedPreflight = await serverEntry.fetch(
      new Request("https://asjione.com/api/adr/bundle", {
        method: "OPTIONS",
        headers: {
          Origin: "https://asjione.com",
          "Access-Control-Request-Method": "POST",
        },
      }),
      {},
      {},
    );
    assert.equal(trustedPreflight.status, 204);
    assert.equal(
      trustedPreflight.headers.get("access-control-allow-origin"),
      "https://asjione.com",
    );
    assert.equal(trustedPreflight.headers.get("access-control-allow-credentials"), null);

    const badContentLen = await serverEntry.fetch(
      new Request("https://asjione.com/", {
        method: "POST",
        headers: { "Content-Length": "not-a-number" },
      }),
      {},
      {},
    );
    assert.equal(badContentLen.status, 400);

    // Live dev server check when running (Vite may short-circuit OPTIONS with 204, must never allow evil origin)
    try {
      const liveRes = await fetch(`${DEV_URL}/api/adr/bundle`, {
        method: "OPTIONS",
        headers: {
          Origin: "https://evil.example",
          "Access-Control-Request-Method": "POST",
        },
        signal: AbortSignal.timeout(1500),
      });
      assert.notEqual(liveRes.headers.get("access-control-allow-origin"), "*");
      assert.notEqual(liveRes.headers.get("access-control-allow-origin"), "https://evil.example");
    } catch {
      // No local dev server running (e.g. CI environment); in-process serverEntry.fetch checks above already verified CORS.
    }
  });
});
