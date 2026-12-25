import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { AuditReport } from "./audit-types";
import { DANGEROUS_OBJECT_KEYS, stripDangerousKeys } from "./security.server";

export type StoredAuditRecord = {
  id: string;
  visitorId: string;
  savedAt: string;
  target: string;
  targetKey: string;
  score: number;
  report: AuditReport;
};

const DB_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DB_DIR, "scans_db.json");

// In-memory cache map for instant lookup and stability across serverless function instances
const memoryAuditCache = new Map<string, AuditReport>();

export function normalizeTargetKey(target: string): string {
  if (!target || typeof target !== "string") return "";
  let key = target.toLowerCase().trim();
  key = key.replace(/^https?:\/\//i, "");
  key = key.replace(/^www\./i, "");
  key = key.split("/")[0];
  key = key.split("?")[0];
  key = key.split("#")[0];
  key = key.split(":")[0]; // strip port
  key = key.split(" ")[0]; // strip trailing descriptions
  key = key.trim().slice(0, 253);
  if (!key || DANGEROUS_OBJECT_KEYS.has(key)) return "";
  return key;
}

const SAFE_AUDIT_ID_RE = /^[a-zA-Z0-9_-]{6,64}$/;
const SAFE_VISITOR_ID_RE = /^[a-zA-Z0-9_.:@-]{3,128}$/;

export interface RecordAccessContext {
  visitorId?: string;
  isAdmin?: boolean;
}

function normalizeOwnerId(visitorId?: string): string {
  if (!visitorId || typeof visitorId !== "string") return "";
  const trimmed = visitorId.trim();
  return SAFE_VISITOR_ID_RE.test(trimmed) ? trimmed : "";
}

function cacheKeyFor(visitorId: string, targetKey: string): string {
  return `${visitorId}::${targetKey}`;
}

function canAccessRecord(record: StoredAuditRecord, access?: RecordAccessContext): boolean {
  if (!access) return false;
  if (access.isAdmin === true) return true;
  const ownerId = normalizeOwnerId(access.visitorId);
  if (!ownerId) return false;
  return record.visitorId === ownerId;
}

function ensureDbFile(): StoredAuditRecord[] {
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true, mode: 0o700 });
    }
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify([]), { encoding: "utf-8", mode: 0o600 });
      return [];
    }
    const content = fs.readFileSync(DB_FILE, "utf-8");
    const parsed = JSON.parse(content) as unknown;
    if (!Array.isArray(parsed)) return [];
    const rawRecords = stripDangerousKeys(parsed) as StoredAuditRecord[];

    // Deduplicate strictly within the same owner (visitorId + targetKey) to isolate accounts
    const seen = new Set<string>();
    const deduplicatedRecords: StoredAuditRecord[] = [];
    let hadDuplicates = false;

    for (const r of rawRecords) {
      if (!r || typeof r !== "object") continue;
      const key = normalizeTargetKey(r.targetKey || r.target || r.report?.target);
      const ownerId = normalizeOwnerId(r.visitorId) || "default-visitor";
      if (!key) continue;
      const compositeKey = cacheKeyFor(ownerId, key);
      if (seen.has(compositeKey)) {
        hadDuplicates = true;
        continue;
      }
      seen.add(compositeKey);
      const normalizedRecord: StoredAuditRecord = {
        ...r,
        visitorId: ownerId,
        targetKey: key,
        target: r.target || key,
      };
      deduplicatedRecords.push(normalizedRecord);
      if (r.report) {
        memoryAuditCache.set(compositeKey, r.report);
      }
    }

    if (hadDuplicates || deduplicatedRecords.length !== rawRecords.length) {
      writeDbFile(deduplicatedRecords);
    }

    return deduplicatedRecords;
  } catch {
    return [];
  }
}

function writeDbFile(records: StoredAuditRecord[]): void {
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true, mode: 0o700 });
    }
    const tmpFile = `${DB_FILE}.${crypto.randomBytes(4).toString("hex")}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(records, null, 2), { encoding: "utf-8", mode: 0o600 });
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.error("Failed to write scans_db.json", err);
  }
}

export async function saveAuditToDb(
  report: AuditReport,
  rawTarget?: string,
  visitorId = "default-visitor",
): Promise<{ id: string; savedAt: string }> {
  const safeOwnerId = normalizeOwnerId(visitorId) || "default-visitor";
  const records = ensureDbFile();
  const savedAt = new Date().toISOString();
  const primaryKey = normalizeTargetKey(rawTarget || report.target);
  const secondaryKey = normalizeTargetKey(report.target);
  const targetKey = primaryKey || secondaryKey;

  // Owner-scoped deduplication: never overwrite another account's record
  const existingIdx = records.findIndex((r) => {
    if (r.visitorId !== safeOwnerId) return false;
    const rKey =
      r.targetKey || normalizeTargetKey(r.target) || normalizeTargetKey(r.report?.target);
    return rKey === targetKey || rKey === primaryKey || rKey === secondaryKey;
  });

  let id: string;
  let updatedRecords: StoredAuditRecord[];

  if (existingIdx !== -1) {
    id = records[existingIdx].id;
    const existing = records[existingIdx];
    const updatedRecord: StoredAuditRecord = {
      ...existing,
      visitorId: safeOwnerId,
      savedAt,
      target: report.target || existing.target,
      targetKey,
      score: report.score,
      report,
    };
    const withoutExisting = records.filter((_, idx) => idx !== existingIdx);
    updatedRecords = [updatedRecord, ...withoutExisting];
  } else {
    id = "scan_" + crypto.randomBytes(8).toString("hex");
    const newRecord: StoredAuditRecord = {
      id,
      visitorId: safeOwnerId,
      savedAt,
      target: report.target || targetKey,
      targetKey,
      score: report.score,
      report,
    };
    updatedRecords = [newRecord, ...records];
  }

  if (targetKey) memoryAuditCache.set(cacheKeyFor(safeOwnerId, targetKey), report);
  if (primaryKey) memoryAuditCache.set(cacheKeyFor(safeOwnerId, primaryKey), report);
  if (secondaryKey) memoryAuditCache.set(cacheKeyFor(safeOwnerId, secondaryKey), report);

  writeDbFile(updatedRecords.slice(0, 100));

  return { id, savedAt };
}

export async function findRecentAuditByTarget(
  rawTarget: string,
  maxAgeHours = 0, // 0 means lifetime permanent caching
  visitorId = "default-visitor",
): Promise<AuditReport | null> {
  const safeOwnerId = normalizeOwnerId(visitorId);
  if (!safeOwnerId) return null;
  const searchKey = normalizeTargetKey(rawTarget);
  if (!searchKey) return null;

  const ck = cacheKeyFor(safeOwnerId, searchKey);
  if (memoryAuditCache.has(ck)) {
    return memoryAuditCache.get(ck)!;
  }

  const records = ensureDbFile();

  for (const r of records) {
    if (r.visitorId !== safeOwnerId) continue;
    const recordKey =
      r.targetKey || normalizeTargetKey(r.target) || normalizeTargetKey(r.report?.target);
    if (recordKey === searchKey) {
      if (maxAgeHours > 0) {
        const cutoff = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000).getTime();
        const recordTime = new Date(r.savedAt).getTime();
        if (recordTime < cutoff) continue;
      }
      memoryAuditCache.set(ck, r.report);
      return r.report;
    }
  }

  return null;
}

export async function getAuditFromDb(
  id: string,
  access?: RecordAccessContext,
): Promise<AuditReport | null> {
  if (!SAFE_AUDIT_ID_RE.test(id)) return null;
  if (!access) return null;
  const records = ensureDbFile();
  const found = records.find((r) => r.id === id);
  if (!found || !canAccessRecord(found, access)) return null;
  return found.report;
}

export async function listAuditsFromDb(
  visitorId = "default-visitor",
  access?: RecordAccessContext,
): Promise<{ id: string; target: string; score: number; savedAt: string }[]> {
  const resolvedAccess: RecordAccessContext | undefined =
    access ?? (normalizeOwnerId(visitorId) ? { visitorId } : undefined);
  if (!resolvedAccess) return [];

  const records = ensureDbFile();
  const seen = new Set<string>();
  const list: { id: string; target: string; score: number; savedAt: string }[] = [];

  for (const r of records) {
    if (!canAccessRecord(r, resolvedAccess)) continue;
    const key = r.targetKey || normalizeTargetKey(r.target) || normalizeTargetKey(r.report?.target);
    const dedupeKey = cacheKeyFor(r.visitorId, key);
    if (!key || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    list.push({
      id: r.id,
      target: r.targetKey || r.target,
      score: r.score,
      savedAt: r.savedAt,
    });
  }

  return list.slice(0, 50);
}

export async function purgeAuditFromDb(id: string, access?: RecordAccessContext): Promise<boolean> {
  if (!SAFE_AUDIT_ID_RE.test(id)) return false;
  if (!access) return false;
  const records = ensureDbFile();
  const found = records.find((r) => r.id === id);
  if (!found || !canAccessRecord(found, access)) return false;

  const filtered = records.filter((r) => r.id !== id);
  memoryAuditCache.delete(cacheKeyFor(found.visitorId, found.targetKey));
  writeDbFile(filtered);
  return true;
}

export async function purgeAllAuditsFromDb(): Promise<{ count: number }> {
  const records = ensureDbFile();
  const count = records.length;

  // Secure overwrite / zero-fill before replacing file
  try {
    if (fs.existsSync(DB_FILE)) {
      const stats = fs.statSync(DB_FILE);
      if (stats.size > 0) {
        const zeroBuffer = Buffer.alloc(stats.size, 0);
        fs.writeFileSync(DB_FILE, zeroBuffer, { mode: 0o600 });
      }
    }
  } catch {
    // ignore secure wipe errors
  }

  memoryAuditCache.clear();
  writeDbFile([]);
  return { count };
}
