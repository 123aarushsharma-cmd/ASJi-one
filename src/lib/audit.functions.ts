import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { validateAuditInput } from "./audit-input";
import type {
  AuditReport,
  GroundingInfo,
  GroundingSource,
  JurisdictionVerdictItem,
  CrossBorderAnalysis,
  RadarTerminalData,
} from "./audit-types";

export type {
  AuditReport,
  GroundingInfo,
  GroundingSource,
  JurisdictionVerdictItem,
  CrossBorderAnalysis,
  RadarTerminalData,
};

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{6,64}$/;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function assertNoDangerousKeys(val: unknown, depth = 8): void {
  if (!val || typeof val !== "object" || depth <= 0) return;
  if (Array.isArray(val)) {
    for (const item of val) assertNoDangerousKeys(item, depth - 1);
    return;
  }
  for (const key of Object.keys(val)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error("Invalid property name in request payload.");
    }
    assertNoDangerousKeys((val as Record<string, unknown>)[key], depth - 1);
  }
}

const optionalIdTokenSchema = z.string().trim().min(20).max(4096).optional();

const adminTokenPayloadSchema = z
  .object({
    idToken: optionalIdTokenSchema,
  })
  .strict();

const auditByIdPayloadSchema = z
  .object({
    id: z.string().regex(SAFE_ID_REGEX, "Invalid audit record identifier."),
    idToken: optionalIdTokenSchema,
  })
  .strict();

const auditCompliancePayloadSchema = z
  .object({
    input: z.string().min(1).max(8500),
    scanMode: z.enum(["deep-grounded", "fast-lite"]).optional(),
    politechMode: z.boolean().optional(),
    adminIdToken: optionalIdTokenSchema,
  })
  .strict();

const oracleHistoryItemSchema = z
  .object({
    role: z.enum(["user", "model"]),
    parts: z.array(z.string().trim().min(1).max(1500)).max(3),
  })
  .strict();

const askOraclePayloadSchema = z
  .object({
    question: z.string().trim().min(1, "Question string is required.").max(1500),
    history: z.array(oracleHistoryItemSchema).max(10).optional(),
    idToken: optionalIdTokenSchema,
  })
  .strict();

async function resolveRequestIdToken(explicitToken?: string): Promise<string | null> {
  if (explicitToken && explicitToken.trim().length >= 20 && explicitToken.length <= 4096) {
    return explicitToken.trim();
  }
  try {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const authHeader = getRequestHeader("authorization");
    if (authHeader && /^Bearer\s+/i.test(authHeader)) {
      const token = authHeader.replace(/^Bearer\s+/i, "").trim();
      if (token.length >= 20 && token.length <= 4096) return token;
    }
  } catch {
    // ignore outside request context
  }
  return null;
}

async function resolveClientIpKey(prefix: string): Promise<string> {
  try {
    const { getRequestHeaders } = await import("@tanstack/react-start/server");
    const { getClientIpFromRequest } = await import("./security.server");
    const reqHeaders = getRequestHeaders();
    const ip = getClientIpFromRequest(
      new Request("http://localhost", { headers: reqHeaders as HeadersInit }),
    );
    return `${prefix}:${ip}`;
  } catch {
    // ignore header lookup fallback
  }
  return `${prefix}:local-client`;
}

async function markTooManyRequests(retryAfterSec: number): Promise<void> {
  try {
    const { setResponseHeader, setResponseStatus } = await import("@tanstack/react-start/server");
    setResponseStatus(429);
    setResponseHeader("Retry-After", String(retryAfterSec));
  } catch {
    // ignore outside request context
  }
}

export const auditCompliance = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    assertNoDangerousKeys(data);
    const parsed = auditCompliancePayloadSchema.parse(data);
    const result = validateAuditInput(parsed.input);
    if (!result.ok) throw new Error(result.error);
    return {
      input: parsed.input.trim(),
      scanMode: parsed.scanMode ?? ("deep-grounded" as const),
      politechMode: parsed.politechMode ?? false,
      adminIdToken: parsed.adminIdToken,
    };
  })
  .handler(async ({ data }): Promise<AuditReport> => {
    const { checkRateLimit, verifyFirebaseAdminIdToken } = await import("./security.server");
    const token = await resolveRequestIdToken(data.adminIdToken);
    const isVerifiedAdmin = token ? Boolean(await verifyFirebaseAdminIdToken(token)) : false;

    if (!isVerifiedAdmin) {
      const clientKey = await resolveClientIpKey("live-scan");
      const rl = checkRateLimit(clientKey, 6, 60_000);
      if (!rl.allowed) {
        await markTooManyRequests(rl.retryAfterSec);
        throw new Error(
          `429 Too Many Requests: Rate limit exceeded (max 6 live scans per minute per IP). Please retry in ${rl.retryAfterSec}s.`,
        );
      }
    }

    const { runAuditPipeline } = await import("./audit-pipeline.server");
    return runAuditPipeline(data.input, data.scanMode, {
      politechMode: data.politechMode,
    });
  });

export const getSavedAudits = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    assertNoDangerousKeys(data);
    return adminTokenPayloadSchema.parse(data ?? {});
  })
  .handler(async ({ data }) => {
    const token = await resolveRequestIdToken(data.idToken);
    if (!token) {
      throw new Error("Unauthorized: Master Administrator verification token required.");
    }
    const { verifyFirebaseAdminIdToken } = await import("./security.server");
    const adminUser = await verifyFirebaseAdminIdToken(token);
    if (!adminUser) {
      throw new Error("Forbidden: Verified Master Administrator clearance required.");
    }
    const { listAuditsFromDb } = await import("./db.server");
    return listAuditsFromDb("default-visitor", { isAdmin: true, visitorId: adminUser.uid });
  });

export const getAuditById = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    assertNoDangerousKeys(data);
    return auditByIdPayloadSchema.parse(data);
  })
  .handler(async ({ data }) => {
    const token = await resolveRequestIdToken(data.idToken);
    if (!token) {
      throw new Error("Unauthorized: Master Administrator verification token required.");
    }
    const { verifyFirebaseAdminIdToken } = await import("./security.server");
    const adminUser = await verifyFirebaseAdminIdToken(token);
    if (!adminUser) {
      throw new Error("Forbidden: Verified Master Administrator clearance required.");
    }
    const { getAuditFromDb } = await import("./db.server");
    return getAuditFromDb(data.id, { isAdmin: true, visitorId: adminUser.uid });
  });

export const purgeDatabase = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    assertNoDangerousKeys(data);
    return adminTokenPayloadSchema.parse(data ?? {});
  })
  .handler(async ({ data }) => {
    const token = await resolveRequestIdToken(data.idToken);
    if (!token) {
      throw new Error("Unauthorized: Master Administrator verification token required.");
    }
    const { verifyFirebaseAdminIdToken } = await import("./security.server");
    const adminUser = await verifyFirebaseAdminIdToken(token);
    if (!adminUser) {
      throw new Error(
        "Forbidden: Verified Master Administrator clearance required to purge records.",
      );
    }
    const { purgeAllAuditsFromDb } = await import("./db.server");
    return purgeAllAuditsFromDb();
  });

export const askAiOracle = createServerFn({ method: "POST" })
  .validator((data: unknown) => {
    assertNoDangerousKeys(data);
    const parsed = askOraclePayloadSchema.parse(data);
    return {
      question: parsed.question,
      history: parsed.history ?? [],
      idToken: parsed.idToken,
    };
  })
  .handler(async ({ data }) => {
    const token = await resolveRequestIdToken(data.idToken);
    if (!token) {
      throw new Error("Unauthorized: Verified sign-in required for oracle queries.");
    }
    const { checkRateLimit, verifyFirebaseIdToken } = await import("./security.server");
    const verifiedUser = await verifyFirebaseIdToken(token);
    if (!verifiedUser || !verifiedUser.emailVerified) {
      throw new Error("Forbidden: Verified account required for oracle queries.");
    }

    const clientKey = await resolveClientIpKey(`oracle:${verifiedUser.uid}`);
    const rl = checkRateLimit(clientKey, 8, 60_000);
    if (!rl.allowed) {
      await markTooManyRequests(rl.retryAfterSec);
      throw new Error(
        `429 Too Many Requests: Rate limit exceeded. Please retry in ${rl.retryAfterSec}s.`,
      );
    }

    const { askComplianceOracle } = await import("./compliance-oracle.server");
    return askComplianceOracle(data.question, data.history);
  });
