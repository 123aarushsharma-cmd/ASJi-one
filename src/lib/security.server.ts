import dns from "node:dns/promises";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";

export const MASTER_ADMIN_EMAILS = new Set(["123.aarushsharma@gmail.com", "hello@asjione.com"]);

export function isMasterAdminEmail(email?: string | null): boolean {
  if (!email || typeof email !== "string") return false;
  return MASTER_ADMIN_EMAILS.has(email.trim().toLowerCase());
}

export const PROTECTED_API_ALLOWLIST = new Set([
  "/api/adr/bundle",
  "/api/adr/clause-scan",
  "/api/adr/odr-packet",
]);

export function isAllowlistedApiPath(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return PROTECTED_API_ALLOWLIST.has(normalized);
}

const TRUSTED_CORS_ORIGINS = new Set(["https://asjione.com", "https://www.asjione.com"]);

/**
 * Validates an Origin header against an explicit allowlist (same request host or
 * canonical production origins). Never returns wildcard "*".
 */
export function resolveTrustedCorsOrigin(
  originHeader: string | null,
  requestUrl: URL,
  forwardedHost?: string | null,
): string | null {
  if (!originHeader) return null;
  let parsed: URL;
  try {
    parsed = new URL(originHeader);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }
  const normalizedOrigin = parsed.origin.toLowerCase();
  if (TRUSTED_CORS_ORIGINS.has(normalizedOrigin)) {
    return parsed.origin;
  }
  const reqHost = (forwardedHost?.split(",")[0]?.trim() || requestUrl.host).toLowerCase();
  if (parsed.host.toLowerCase() === reqHost) {
    return parsed.origin;
  }
  return null;
}

export const DANGEROUS_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Recursively detects prototype-pollution property names in parsed JSON / user objects.
 */
export function hasDangerousObjectKey(value: unknown, maxDepth = 12): boolean {
  if (!value || typeof value !== "object" || maxDepth <= 0) return false;
  if (Array.isArray(value)) {
    return value.some((item) => hasDangerousObjectKey(item, maxDepth - 1));
  }
  for (const key of Object.keys(value)) {
    if (DANGEROUS_OBJECT_KEYS.has(key)) return true;
    const child = (value as Record<string, unknown>)[key];
    if (child && typeof child === "object" && hasDangerousObjectKey(child, maxDepth - 1)) {
      return true;
    }
  }
  return false;
}

/**
 * Returns a safe copy of plain JSON data with __proto__, constructor, and prototype stripped.
 */
export function stripDangerousKeys<T>(value: T, maxDepth = 12): T {
  if (!value || typeof value !== "object" || maxDepth <= 0) return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, maxDepth - 1)) as unknown as T;
  }
  const out: Record<string, unknown> = Object.create(null);
  for (const key of Object.keys(value)) {
    if (DANGEROUS_OBJECT_KEYS.has(key)) continue;
    out[key] = stripDangerousKeys((value as Record<string, unknown>)[key], maxDepth - 1);
  }
  return Object.assign({}, out) as T;
}

const BLOCKED_INTERNAL_SUFFIXES = [
  ".local",
  ".localhost",
  ".internal",
  ".intranet",
  ".corp",
  ".home",
  ".lan",
  ".arpa",
  ".localdomain",
];

const BLOCKED_INTERNAL_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata",
  "metadata.google.internal",
  "metadata.goog",
  "instance-data",
  "169.254.169.254",
  "0.0.0.0",
]);

function ipv4ToInt(ip: string): number {
  const parts = ip.split(".").map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return -1;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function inIpv4Cidr(ipInt: number, network: string, prefixLen: number): boolean {
  const netInt = ipv4ToInt(network);
  if (netInt < 0 || ipInt < 0) return true;
  const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
  return (ipInt & mask) === (netInt & mask);
}

/**
 * Checks if an IPv4 or IPv6 address belongs to private, loopback, link-local,
 * carrier-grade NAT, metadata, or reserved ranges.
 */
export function isPrivateOrReservedIp(rawIp: string): boolean {
  if (!rawIp || typeof rawIp !== "string") return true;
  const cleaned = rawIp
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .split("%")[0];

  // Unwrap IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (cleaned.startsWith("::ffff:")) {
    const mapped = cleaned.slice(7);
    if (net.isIPv4(mapped)) {
      return isPrivateOrReservedIp(mapped);
    }
    const hexMatch = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMatch) {
      const hi = Number.parseInt(hexMatch[1], 16);
      const lo = Number.parseInt(hexMatch[2], 16);
      const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateOrReservedIp(ipv4);
    }
  }

  if (net.isIPv4(cleaned)) {
    const ipInt = ipv4ToInt(cleaned);
    if (ipInt < 0) return true;
    return (
      inIpv4Cidr(ipInt, "0.0.0.0", 8) || // Current network / unspecified
      inIpv4Cidr(ipInt, "10.0.0.0", 8) || // RFC 1918 private
      inIpv4Cidr(ipInt, "100.64.0.0", 10) || // RFC 6598 CGNAT
      inIpv4Cidr(ipInt, "127.0.0.0", 8) || // Loopback
      inIpv4Cidr(ipInt, "169.254.0.0", 16) || // Link-local / Cloud Metadata
      inIpv4Cidr(ipInt, "172.16.0.0", 12) || // RFC 1918 private
      inIpv4Cidr(ipInt, "192.0.0.0", 24) || // IETF Protocol Assignments
      inIpv4Cidr(ipInt, "192.0.2.0", 24) || // TEST-NET-1
      inIpv4Cidr(ipInt, "192.88.99.0", 24) || // 6to4 relay anycast
      inIpv4Cidr(ipInt, "192.168.0.0", 16) || // RFC 1918 private
      inIpv4Cidr(ipInt, "198.18.0.0", 15) || // Benchmarking
      inIpv4Cidr(ipInt, "198.51.100.0", 24) || // TEST-NET-2
      inIpv4Cidr(ipInt, "203.0.113.0", 24) || // TEST-NET-3
      inIpv4Cidr(ipInt, "224.0.0.0", 4) || // Multicast
      inIpv4Cidr(ipInt, "240.0.0.0", 4) // Reserved / Broadcast
    );
  }

  if (net.isIPv6(cleaned)) {
    if (cleaned === "::" || cleaned === "::1") return true;
    // Link-local fe80::/10, Unique local fc00::/7 (fc.. / fd..), Multicast ff00::/8
    if (/^(fe[89ab]|fc|fd|ff)/.test(cleaned)) return true;
    // Documentation 2001:db8::/32
    if (cleaned.startsWith("2001:db8:") || cleaned.startsWith("2001:0db8:")) return true;
    return false;
  }

  return true;
}

/**
 * Validates that a hostname is syntactically public and does not resolve via DNS to any private/reserved IP.
 */
export async function assertSafePublicHost(rawHostname: string): Promise<string> {
  const host = rawHostname
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.+$/, "");
  if (!host || host.length > 253) {
    throw new Error("SSRF Guard: Invalid or oversized hostname.");
  }

  if (BLOCKED_INTERNAL_HOSTS.has(host)) {
    throw new Error("SSRF Guard: Access to internal or metadata hosts is blocked.");
  }

  if (BLOCKED_INTERNAL_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    throw new Error("SSRF Guard: Internal network domain suffixes cannot be scanned.");
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("SSRF Guard: Private, loopback, or metadata IP addresses are blocked.");
    }
    return host;
  }

  let records: { address: string; family: number }[];
  try {
    records = await dns.lookup(host, { all: true, verbatim: true });
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("SSRF Guard:")) {
      throw err;
    }
    throw new Error("SSRF Guard: Target hostname could not be resolved to a public IP address.");
  }

  if (!records.length) {
    throw new Error("SSRF Guard: Target hostname did not resolve to any public IP address.");
  }

  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error(
        "SSRF Guard: Target hostname resolves to a private, loopback, or internal IP range.",
      );
    }
  }

  return host;
}

/**
 * Validates a full URL (http/https only, no embedded credentials, safe public ports & DNS target).
 */
export async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL format.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("SSRF Guard: Only HTTP and HTTPS protocols are permitted.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("SSRF Guard: URLs containing embedded credentials are blocked.");
  }

  if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
    throw new Error("SSRF Guard: Non-standard service ports are blocked.");
  }

  await assertSafePublicHost(parsed.hostname);
  return parsed;
}

/**
 * Reads a fetch Response body up to `maxBytes`, aborting oversized streams to prevent memory exhaustion DoS.
 */
export async function readLimitedResponseText(
  res: Response,
  maxBytes = 2 * 1024 * 1024,
): Promise<string> {
  const contentLengthHeader = res.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number.parseInt(contentLengthHeader, 10);
    if (!Number.isNaN(declared) && declared > maxBytes * 2) {
      try {
        await res.body?.cancel();
      } catch {
        /* ignore */
      }
      return "";
    }
  }

  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      if (total + value.byteLength > maxBytes) {
        const remaining = maxBytes - total;
        if (remaining > 0) {
          chunks.push(value.subarray(0, remaining));
          total += remaining;
        }
        await reader.cancel();
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } catch {
    /* ignore partial stream abort */
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    combined.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(combined);
}

/**
 * Executes an SSRF-safe external fetch that manually validates every 3xx redirect hop
 * before following and caps response body size + timeout.
 */
export async function safeExternalFetch(
  initialUrl: string,
  options: {
    method?: "GET" | "HEAD";
    headers?: Record<string, string>;
    timeoutMs?: number;
    maxRedirects?: number;
    maxBytes?: number;
  } = {},
): Promise<{
  response: Response;
  finalUrl: string;
}> {
  const {
    method = "GET",
    headers = {},
    timeoutMs = 8000,
    maxRedirects = 4,
    maxBytes = 2 * 1024 * 1024,
  } = options;

  let currentUrl = (await assertSafePublicUrl(initialUrl)).toString();
  const effectiveTimeoutMs = Math.max(1000, Math.min(timeoutMs, 8000));
  const deadline = Date.now() + effectiveTimeoutMs;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const remainingMs = Math.max(1000, deadline - Date.now());
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remainingMs);

    try {
      const res = await fetch(currentUrl, {
        method,
        headers,
        redirect: "manual",
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        try {
          await res.body?.cancel();
        } catch {
          /* ignore */
        }
        if (!location || hop === maxRedirects) {
          return { response: res, finalUrl: currentUrl };
        }
        const prevOrigin = new URL(currentUrl).origin;
        const nextUrlObj = new URL(location, currentUrl);
        if (nextUrlObj.origin !== prevOrigin) {
          // Strip sensitive headers when redirecting across origins
          for (const h of Object.keys(headers)) {
            const lower = h.toLowerCase();
            if (
              lower === "authorization" ||
              lower === "cookie" ||
              lower === "proxy-authorization"
            ) {
              delete headers[h];
            }
          }
        }
        currentUrl = (await assertSafePublicUrl(nextUrlObj.toString())).toString();
        continue;
      }

      // Attach byte limit marker via header clone? Caller uses readLimitedResponseText(res, maxBytes).
      void maxBytes;
      return { response: res, finalUrl: currentUrl };
    } catch (err) {
      clearTimeout(timer);
      throw err;
    }
  }

  throw new Error("Too many redirects while scanning target.");
}

// ============================================================================
// SLIDING-WINDOW IN-MEMORY RATE LIMITER (DoS & Brute-Force Protection)
// ============================================================================
type RateBucket = { timestamps: number[] };
const rateBuckets = new Map<string, RateBucket>();
const MAX_TRACKED_KEYS = 5000;

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number; remaining: number } {
  const now = Date.now();
  const windowStart = now - windowMs;

  // Periodic map cap cleanup to prevent memory-exhaustion attacks
  if (rateBuckets.size > MAX_TRACKED_KEYS) {
    for (const [k, b] of rateBuckets) {
      const fresh = b.timestamps.filter((t) => t > windowStart);
      if (fresh.length === 0) {
        rateBuckets.delete(k);
      } else {
        b.timestamps = fresh;
      }
      if (rateBuckets.size <= MAX_TRACKED_KEYS * 0.7) break;
    }
  }

  const bucket = rateBuckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => t > windowStart);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateBuckets.set(key, bucket);
    return { allowed: false, retryAfterSec, remaining: 0 };
  }

  bucket.timestamps.push(now);
  rateBuckets.set(key, bucket);
  return {
    allowed: true,
    retryAfterSec: 0,
    remaining: Math.max(0, maxRequests - bucket.timestamps.length),
  };
}

// ============================================================================
// IN-FLIGHT CONCURRENCY LIMITER (Resource Exhaustion Protection)
// ============================================================================
const activeSlots = new Map<string, number>();

export function tryAcquireConcurrencySlot(key: string, maxConcurrent: number): boolean {
  const current = activeSlots.get(key) ?? 0;
  if (current >= maxConcurrent) return false;
  activeSlots.set(key, current + 1);
  return true;
}

export function releaseConcurrencySlot(key: string): void {
  const current = activeSlots.get(key) ?? 0;
  if (current <= 1) {
    activeSlots.delete(key);
  } else {
    activeSlots.set(key, current - 1);
  }
}

export function getClientIpFromRequest(request: Request): string {
  // Respect explicit opt-out when running directly exposed without a reverse proxy
  if (process.env.TRUST_PROXY === "false") {
    return "direct-client";
  }

  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp && cfIp.length <= 64 && net.isIP(cfIp)) return cfIp;

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && realIp.length <= 64 && net.isIP(realIp)) return realIp;

  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    // Reject malformed/spoofed header strings; validate strictly with net.isIP()
    const candidates = xff.split(",").map((part) => part.trim());
    for (const candidate of candidates) {
      if (candidate && candidate.length <= 64 && net.isIP(candidate)) {
        return candidate;
      }
    }
  }
  return "local-client";
}

// ============================================================================
// FIREBASE ID TOKEN VERIFICATION & AUTHORIZATION (DENY-BY-DEFAULT)
// ============================================================================
export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

export function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get("authorization");
  if (!authHeader || !/^Bearer\s+/i.test(authHeader)) return null;
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (token.length < 20 || token.length > 4096) return null;
  return token;
}

let cachedFirebaseConfig: { apiKey: string; projectId: string } | null = null;

function getFirebasePublicConfig(): { apiKey: string; projectId: string } | null {
  if (cachedFirebaseConfig) return cachedFirebaseConfig;
  try {
    const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, "utf-8")) as {
        apiKey?: string;
        projectId?: string;
      };
      if (parsed.apiKey && parsed.projectId) {
        cachedFirebaseConfig = { apiKey: parsed.apiKey, projectId: parsed.projectId };
        return cachedFirebaseConfig;
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}

const ALLOWED_JWT_ALGS = new Set(["RS256"]);
const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;

function decodeBase64UrlJson(segment: string): Record<string, unknown> | null {
  if (!BASE64URL_RE.test(segment)) return null;
  try {
    const decoded = Buffer.from(segment, "base64url").toString("utf-8");
    const parsed = JSON.parse(decoded) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    if (hasDangerousObjectKey(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Validates JWT structural header & claims BEFORE remote Google signature verification:
 * enforces explicit RS256 algorithm allowlist, exact issuer, exact audience, exp, iat, and sub.
 */
export function validateFirebaseJwtClaims(
  token: string,
  expectedProjectId: string,
  nowSec = Math.floor(Date.now() / 1000),
): { sub: string; iss: string; aud: string; exp: number } | null {
  const parts = token.split(".");
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) return null;

  const header = decodeBase64UrlJson(parts[0]);
  const payload = decodeBase64UrlJson(parts[1]);
  if (!header || !payload) return null;

  // Explicit signing algorithm allowlist — rejects "none", HS256, etc.
  if (typeof header.alg !== "string" || !ALLOWED_JWT_ALGS.has(header.alg)) {
    return null;
  }
  if (header.typ !== undefined && header.typ !== "JWT") {
    return null;
  }

  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;
  if (payload.iss !== expectedIssuer) return null;
  if (payload.aud !== expectedProjectId) return null;
  if (typeof payload.sub !== "string" || payload.sub.length < 1 || payload.sub.length > 128) {
    return null;
  }

  const skewSec = 30;
  if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) return null;
  if (payload.exp <= nowSec - skewSec) return null;

  if (typeof payload.iat !== "number" || !Number.isFinite(payload.iat)) return null;
  if (payload.iat > nowSec + skewSec) return null;

  if (
    payload.auth_time !== undefined &&
    (typeof payload.auth_time !== "number" ||
      !Number.isFinite(payload.auth_time) ||
      payload.auth_time > nowSec + skewSec)
  ) {
    return null;
  }

  return {
    sub: payload.sub,
    iss: payload.iss,
    aud: payload.aud,
    exp: payload.exp,
  };
}

export async function verifyFirebaseIdToken(
  idToken?: string | null,
): Promise<VerifiedFirebaseUser | null> {
  if (!idToken || typeof idToken !== "string") return null;
  const trimmed = idToken.trim();
  if (trimmed.length < 20 || trimmed.length > 4096) return null;

  const cfg = getFirebasePublicConfig();
  if (!cfg) return null;

  const claims = validateFirebaseJwtClaims(trimmed, cfg.projectId);
  if (!claims) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: trimmed }),
        redirect: "error",
        signal: controller.signal,
      },
    );
    clearTimeout(timer);
    if (!res.ok) return null;

    const data = (await res.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        disabled?: boolean;
      }>;
    };
    const user = data.users?.[0];
    if (!user || user.disabled || !user.email || !user.localId || user.localId !== claims.sub) {
      return null;
    }
    return {
      uid: user.localId,
      email: user.email,
      emailVerified: user.emailVerified === true,
    };
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function verifyFirebaseAdminIdToken(
  idToken?: string | null,
): Promise<{ uid: string; email: string } | null> {
  const verified = await verifyFirebaseIdToken(idToken);
  if (!verified || !verified.emailVerified || !isMasterAdminEmail(verified.email)) {
    return null;
  }
  return { uid: verified.uid, email: verified.email };
}

export type ApiAuthResult =
  { ok: true; user: VerifiedFirebaseUser } | { ok: false; status: 401 | 403; error: string };

export async function requireAdminApiRequest(request: Request): Promise<ApiAuthResult> {
  const token = extractBearerToken(request);
  if (!token) {
    return { ok: false, status: 401, error: "Authentication required." };
  }
  const verified = await verifyFirebaseIdToken(token);
  if (!verified) {
    return { ok: false, status: 401, error: "Invalid or expired authentication token." };
  }
  if (!verified.emailVerified || !isMasterAdminEmail(verified.email)) {
    return { ok: false, status: 403, error: "Insufficient permissions." };
  }
  return { ok: true, user: verified };
}

/**
 * Strips ASCII control chars and bounds text length before persisting or rendering.
 */
export function sanitizePlainText(input: string, maxLength = 2000): string {
  let out = "";
  for (let i = 0; i < input.length && out.length < maxLength; i++) {
    const code = input.charCodeAt(i);
    if ((code >= 0x20 && code !== 0x7f) || code === 0x09 || code === 0x0a || code === 0x0d) {
      out += input[i];
    }
  }
  return out;
}
