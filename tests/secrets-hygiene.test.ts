import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const ROOT = process.cwd();

const CONFIDENTIAL_SECRET_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: "OpenAI/Anthropic-style secret key", regex: /\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}\b/ },
  { label: "GitHub token", regex: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/ },
  { label: "AWS access key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { label: "Slack token", regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { label: "Razorpay key", regex: /\brzp_(?:test|live)_[A-Za-z0-9]{10,}\b/ },
  { label: "Stripe secret key", regex: /\bsk_(?:test|live)_[A-Za-z0-9]{16,}\b/ },
  { label: "PEM private key", regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/ },
  {
    label: "Hardcoded JWT",
    regex: /\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}\b/,
  },
  { label: "Service account JSON marker", regex: /"type"\s*:\s*"service_account"/ },
  { label: "Client secret literal", regex: /"client_secret"\s*:\s*"[^"]{8,}"/ },
];

const SERVER_ONLY_ENV_NAMES = [
  "GEMINI_API_KEY",
  "LOVABLE_API_KEY",
  "STRIPE_SECRET_KEY",
  "RAZORPAY_KEY_SECRET",
];

const REMOVED_EXTERNAL_ENV_NAMES = [
  "FIREBASE_WEB_API_KEY",
  "VITE_FIREBASE_API_KEY",
  "PUPPETEER_SERVICE_URL",
  "RENDER_SERVICE_URL",
  "HEADLESS_CHROME_URL",
];

function walkFiles(dir: string, exts: Set<string>, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (
        entry.name === "node_modules" ||
        entry.name === ".git" ||
        entry.name === ".tanstack" ||
        entry.name === ".aistudio"
      ) {
        continue;
      }
      walkFiles(full, exts, out);
    } else if (entry.isFile() && exts.has(path.extname(entry.name))) {
      out.push(full);
    }
  }
  return out;
}

describe("Secrets & credential hygiene", () => {
  it("contains no hardcoded confidential keys or tokens in source, public assets, or configs", () => {
    const textExts = new Set([
      ".ts",
      ".tsx",
      ".js",
      ".mjs",
      ".cjs",
      ".json",
      ".txt",
      ".xml",
      ".svg",
    ]);
    const candidates = [
      ...walkFiles(path.join(ROOT, "src"), textExts),
      ...walkFiles(path.join(ROOT, "public"), textExts),
      ...[
        "firebase-applet-config.json",
        "firebase-blueprint.json",
        "start.mjs",
        "vite.config.ts",
        "vercel.json",
        "package.json",
      ]
        .map((p) => path.join(ROOT, p))
        .filter((p) => fs.existsSync(p)),
    ];

    const findings: string[] = [];
    for (const filePath of candidates) {
      const content = fs.readFileSync(filePath, "utf-8");
      const rel = path.relative(ROOT, filePath);
      for (const rule of CONFIDENTIAL_SECRET_PATTERNS) {
        if (rule.regex.test(content)) {
          findings.push(`${rel}: matched ${rule.label}`);
        }
      }
    }

    assert.deepEqual(findings, []);
  });

  it("removes external Firebase, Render, and Headless Chrome env dependencies completely", () => {
    const srcFiles = walkFiles(path.join(ROOT, "src"), new Set([".ts", ".tsx", ".js", ".mjs"]));
    const filesToCheck = [...srcFiles, path.join(ROOT, ".env.example")];
    const findings: string[] = [];
    for (const filePath of filesToCheck) {
      const content = fs.readFileSync(filePath, "utf-8");
      const rel = path.relative(ROOT, filePath);
      for (const envName of REMOVED_EXTERNAL_ENV_NAMES) {
        if (content.includes(envName)) {
          findings.push(`${rel}: still references removed env ${envName}`);
        }
      }
    }
    assert.deepEqual(findings, []);
  });

  it("keeps server-only environment variable names out of client source files", () => {
    const clientFiles = walkFiles(
      path.join(ROOT, "src"),
      new Set([".ts", ".tsx", ".js", ".mjs"]),
    ).filter((filePath) => !filePath.endsWith(".server.ts"));

    const findings: string[] = [];
    for (const filePath of clientFiles) {
      const content = fs.readFileSync(filePath, "utf-8");
      const rel = path.relative(ROOT, filePath);
      for (const envName of SERVER_ONLY_ENV_NAMES) {
        if (content.includes(envName)) {
          findings.push(`${rel}: references server-only env ${envName}`);
        }
      }
    }

    assert.deepEqual(findings, []);
  });

  it("enforces mandatory production security controls (SSRF, 8s timeout, 2MB cap, 429 rate limit, XSS, headers)", () => {
    const securityServer = fs.readFileSync(path.join(ROOT, "src/lib/security.server.ts"), "utf-8");
    assert.ok(
      securityServer.includes("Target hostname could not be resolved to a public IP address."),
      "SSRF guard must fail closed when DNS lookup fails",
    );
    assert.ok(
      securityServer.includes("Math.min(timeoutMs, 8000)"),
      "safeExternalFetch must enforce an 8-second max timeout",
    );
    assert.ok(
      securityServer.includes("2 * 1024 * 1024"),
      "scanner fetch must enforce a 2 MB response body cap",
    );

    const auditFns = fs.readFileSync(path.join(ROOT, "src/lib/audit.functions.ts"), "utf-8");
    assert.ok(
      auditFns.includes("checkRateLimit(clientKey, 6, 60_000)"),
      "live scanner must limit callers to 6 scans per minute per IP",
    );
    assert.ok(auditFns.includes("setResponseStatus(429)"), "rate limit must return HTTP 429");

    const vercelCfg = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf-8")) as {
      headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
    };
    const headerMap = new Map(
      (vercelCfg.headers?.[0]?.headers ?? []).map((h) => [h.key.toLowerCase(), h.value]),
    );
    assert.equal(
      headerMap.get("strict-transport-security"),
      "max-age=63072000; includeSubDomains; preload",
    );
    assert.equal(headerMap.get("x-content-type-options"), "nosniff");
    assert.equal(headerMap.get("x-frame-options"), "DENY");
    assert.equal(headerMap.get("referrer-policy"), "strict-origin-when-cross-origin");
    assert.ok(headerMap.has("permissions-policy"));

    const serverEntry = fs.readFileSync(path.join(ROOT, "src/server.ts"), "utf-8");
    assert.ok(serverEntry.includes('"X-Frame-Options", "DENY"'));

    const srcFiles = walkFiles(path.join(ROOT, "src"), new Set([".ts", ".tsx", ".js", ".mjs"]));
    const unsafeSinks = srcFiles.filter((filePath) =>
      fs.readFileSync(filePath, "utf-8").includes("dangerouslySetInnerHTML"),
    );
    assert.deepEqual(unsafeSinks, [], "src/ must contain no dangerouslySetInnerHTML sinks");
  });

  it("prevents accidental commits of .env files, keys, and local databases in .gitignore", () => {
    const gitignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf-8");
    for (const requiredEntry of [".env", ".env.*", "!.env.example", "*.pem", "*.key", ".data/"]) {
      assert.ok(gitignore.includes(requiredEntry), `.gitignore must include ${requiredEntry}`);
    }
  });

  it("keeps .env.example strictly as blank placeholders without real secret values", () => {
    const envExample = fs.readFileSync(path.join(ROOT, ".env.example"), "utf-8");
    const nonEmptyVars = envExample
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .filter((line) => {
        const eqIdx = line.indexOf("=");
        return eqIdx !== -1 && line.slice(eqIdx + 1).trim().length > 0;
      });

    assert.deepEqual(nonEmptyVars, []);
  });

  it("disables production sourcemaps and blocks sensitive files in vite.config.ts", () => {
    const viteCfg = fs.readFileSync(path.join(ROOT, "vite.config.ts"), "utf-8");
    assert.ok(
      viteCfg.includes("sourcemap: false"),
      "vite.config.ts must disable production sourcemaps",
    );
    for (const denied of [
      '".env"',
      '".env.*"',
      '"**/firebase-applet-config.json"',
      '"**/.data/**"',
    ]) {
      assert.ok(viteCfg.includes(denied), `vite.config.ts server.fs.deny must include ${denied}`);
    }
  });

  it("redacts user email and UID from Firestore error serialization", () => {
    const errHelper = fs.readFileSync(path.join(ROOT, "src/lib/firestore-errors.ts"), "utf-8");
    assert.ok(!errHelper.includes("auth.currentUser?.email,"), "must not log user email");
    assert.ok(!errHelper.includes("auth.currentUser?.uid"), "must not log user UID");
    assert.ok(!errHelper.includes("providerData"), "must not log providerData");
  });

  it("exposes no confidential keys, server env names, unused oAuthClientId, or sourcemaps in static build", () => {
    const staticDir = path.join(ROOT, ".vercel/output/static");
    if (!fs.existsSync(staticDir)) return;

    const mapFiles = walkFiles(staticDir, new Set([".map"]));
    assert.deepEqual(mapFiles, [], "production static build must not emit .map files");

    const assets = walkFiles(staticDir, new Set([".js", ".mjs", ".css", ".html", ".json", ".txt"]));
    const findings: string[] = [];
    for (const filePath of assets) {
      const content = fs.readFileSync(filePath, "utf-8");
      const rel = path.relative(ROOT, filePath);
      for (const rule of CONFIDENTIAL_SECRET_PATTERNS) {
        if (rule.regex.test(content)) {
          findings.push(`${rel}: matched ${rule.label}`);
        }
      }
      for (const envName of [...SERVER_ONLY_ENV_NAMES, ...REMOVED_EXTERNAL_ENV_NAMES]) {
        if (content.includes(envName)) {
          findings.push(`${rel}: leaked server env name ${envName}`);
        }
      }
      if (content.includes("g88u6p77q17qmo3oeo8r79sn313usf16")) {
        findings.push(`${rel}: bundled unused oAuthClientId`);
      }
    }

    assert.deepEqual(findings, []);
  });
});

describe("Live scanner security controls", () => {
  it("blocks private, loopback, metadata, IPv6, and unresolvable hostnames in SSRF guard", async () => {
    const { assertSafePublicUrl } = await import("../src/lib/security.server");
    const blockedUrls = [
      "http://127.0.0.1/",
      "http://10.0.0.1/",
      "http://172.16.0.1/",
      "http://192.168.1.1/",
      "http://169.254.169.254/latest/meta-data/",
      "http://[::1]/",
      "http://localhost/",
      "https://this-domain-definitely-does-not-exist-asji-test.invalid/",
    ];
    for (const url of blockedUrls) {
      await assert.rejects(() => assertSafePublicUrl(url), /SSRF Guard:/);
    }
  });

  it("enforces max 6 requests per minute per key in rate limiter", async () => {
    const { checkRateLimit } = await import("../src/lib/security.server");
    const testKey = `unit-scan-limit:${Date.now()}`;
    for (let i = 0; i < 6; i++) {
      assert.equal(checkRateLimit(testKey, 6, 60_000).allowed, true);
    }
    const blocked = checkRateLimit(testKey, 6, 60_000);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSec >= 1);
  });

  it("caps response body reads at 2 MB", async () => {
    const { readLimitedResponseText } = await import("../src/lib/security.server");
    const bigBytes = new Uint8Array(2 * 1024 * 1024 + 50_000);
    bigBytes.fill(0x41);
    const res = new Response(bigBytes, { status: 200 });
    const text = await readLimitedResponseText(res, 2 * 1024 * 1024);
    assert.equal(text.length, 2 * 1024 * 1024);
  });

  it("rejects XSS payloads in scanner input validation", async () => {
    const { validateAuditInput } = await import("../src/lib/audit-input");
    for (const payload of [
      "<script>alert(1)</script>",
      "javascript:alert(1)",
      "<img src=x onerror=alert(1)>",
    ]) {
      const result = validateAuditInput(payload);
      assert.equal(result.ok, false);
    }
  });

  it("validates country origin and Cloudflare URLs via strict URL hostname parsing (no substring bypasses)", async () => {
    const { detectDomainOriginCountry } = await import("../src/lib/country-origin");
    assert.equal(detectDomainOriginCountry("https://gov.uk").jurisdictionCode, "GB");
    assert.equal(detectDomainOriginCountry("https://bbc.co.uk").jurisdictionCode, "GB");
    assert.equal(detectDomainOriginCountry("https://evil.com/co.uk").jurisdictionCode, "GLOBAL");
    assert.equal(
      detectDomainOriginCountry("https://bbc.co.uk.attacker.com").jurisdictionCode,
      "GLOBAL",
    );
    assert.equal(detectDomainOriginCountry("javascript:alert('co.uk')").jurisdictionCode, "GLOBAL");

    const { isResponseBlocked } = await import("../src/lib/network-recon.server");
    const legitimateChallenge = isResponseBlocked(
      200,
      `<html><head></head><body>${"x".repeat(1300)}<script src="https://challenges.cloudflare.com/turnstile/v0/api.js"></script></body></html>`,
      {},
    );
    assert.equal(legitimateChallenge.isBlocked, true);
    assert.equal(legitimateChallenge.isWafBlocked, true);

    const spoofedQuery = isResponseBlocked(
      200,
      `<html><head></head><body>${"x".repeat(1300)}<a href="https://evil.com/?q=challenges.cloudflare.com">test</a></body></html>`,
      {},
    );
    assert.equal(spoofedQuery.isBlocked, false);
  });

  it("enforces strict TLS certificate validation and Cheerio HTML parsing in server scanners", () => {
    const reconServer = fs.readFileSync(
      path.join(ROOT, "src/lib/network-recon.server.ts"),
      "utf-8",
    );
    assert.ok(
      reconServer.includes("rejectUnauthorized: true"),
      "TLS inspector must enforce rejectUnauthorized: true",
    );
    assert.ok(
      !reconServer.includes("rejectUnauthorized: false"),
      "TLS inspector must never disable certificate verification",
    );
    assert.ok(
      !reconServer.includes("NODE_TLS_REJECT_UNAUTHORIZED"),
      "TLS inspector must never override NODE_TLS_REJECT_UNAUTHORIZED",
    );

    const auditServer = fs.readFileSync(path.join(ROOT, "src/lib/audit.server.ts"), "utf-8");
    assert.ok(
      auditServer.includes('import * as cheerio from "cheerio";'),
      "audit.server.ts must use Cheerio DOM parser instead of HTML regex stripping",
    );
    assert.ok(
      !auditServer.includes("<script[\\s\\S]*?<\\/script>"),
      "audit.server.ts must not strip <script> tags with regex",
    );
  });
});
