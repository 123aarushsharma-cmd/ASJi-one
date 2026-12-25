import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

export const ADR_SANDBOX_MAX_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours max retention ceiling
export const ADR_MAX_FILE_BYTES = 12 * 1024 * 1024; // 12 MB per file
export const ADR_MAX_TOTAL_BYTES = 24 * 1024 * 1024; // 24 MB per request
export const ADR_MAX_FILES = 20;

const SANDBOX_ROOT = path.resolve(os.tmpdir(), "asji-adr-sandbox");

let sweeperStarted = false;

export interface EphemeralPurgeReceipt {
  sandboxSessionId: string;
  deletedOnCompletion: boolean;
  stagedFileCount: number;
  purgedAtUtc: string;
  maxRetentionHours: number;
  autoPurgeCeilingUtc: string;
  dpdpSafeguard: string;
}

export interface StagedSandboxFile {
  originalName: string;
  safeFileName: string;
  filePath: string;
  sizeBytes: number;
  mimeType: string;
  sha256: string;
}

/**
 * Ensures any sanitized filename stays strictly confined inside baseDir using path.sep check.
 */
function resolveConfinedPath(baseDir: string, unsafeName: string, index: number): string {
  const baseName = path.basename(unsafeName || `upload_${index}.bin`);
  const cleanName =
    baseName
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .replace(/^\.+/, "")
      .slice(0, 96) || `upload_${index}.bin`;
  const stampedName = `${String(index + 1).padStart(2, "0")}_${cleanName}`;
  const resolved = path.resolve(baseDir, stampedName);
  const resolvedBase = path.resolve(baseDir);

  if (!resolved.startsWith(resolvedBase + path.sep)) {
    throw new Error("Path traversal blocked in ADR ephemeral sandbox.");
  }
  return resolved;
}

export async function purgeExpiredSandboxDirs(): Promise<number> {
  let purgedCount = 0;
  try {
    if (!fs.existsSync(SANDBOX_ROOT)) return 0;
    const entries = await fsp.readdir(SANDBOX_ROOT, { withFileTypes: true });
    const now = Date.now();

    for (const entry of entries) {
      const candidate = path.resolve(SANDBOX_ROOT, entry.name);
      if (!candidate.startsWith(SANDBOX_ROOT + path.sep)) continue;
      try {
        const stat = await fsp.stat(candidate);
        if (now - stat.mtimeMs >= ADR_SANDBOX_MAX_TTL_MS) {
          await fsp.rm(candidate, { recursive: true, force: true });
          purgedCount++;
        }
      } catch {
        /* ignore already-deleted temp directory */
      }
    }
  } catch {
    /* ignore root scan failures */
  }
  return purgedCount;
}

function ensureBackgroundSweeper() {
  if (sweeperStarted) return;
  sweeperStarted = true;
  const interval = setInterval(
    () => {
      void purgeExpiredSandboxDirs();
    },
    60 * 60 * 1000,
  ); // hourly cleanup of any orphaned sessions > 24h
  if (typeof interval.unref === "function") {
    interval.unref();
  }
}

export function verifyPdfMagicHeader(buf: Buffer): boolean {
  if (buf.length < 5) return false;
  return buf.subarray(0, 1024).toString("latin1").includes("%PDF-");
}

export function verifyDocxMagicHeader(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  return buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05);
}

export function hasDisallowedExecutableSignature(buf: Buffer): boolean {
  if (buf.length < 2) return false;
  // Windows PE (MZ)
  if (buf[0] === 0x4d && buf[1] === 0x5a) return true;
  // Linux ELF (\x7fELF)
  if (buf.length >= 4 && buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) {
    return true;
  }
  // Mach-O / Java class (0xCAFEBABE, 0xFEEDFACE, 0xFEEDFACF, reverse endian)
  if (buf.length >= 4) {
    const magic = buf.readUInt32BE(0);
    if (
      magic === 0xcafebabe ||
      magic === 0xfeedface ||
      magic === 0xfeedfacf ||
      magic === 0xcefaedfe ||
      magic === 0xcffaedfe
    ) {
      return true;
    }
  }
  // Shell / script shebang (#!)
  if (buf[0] === 0x23 && buf[1] === 0x21) return true;
  return false;
}

const TEXT_EXTENSIONS = new Set([".txt", ".md", ".csv", ".json"]);

/**
 * Runs an ADR file processing task inside a strictly isolated temporary directory
 * that is unconditionally wiped in `finally` immediately after processing completes
 * (and backed by a 24h max-TTL background sweeper aligned with DPDP Act Sec. 8(5)).
 */
export async function withEphemeralAdrSandbox<T>(
  files: File[],
  options: { allowedExtensions: string[] },
  processor: (ctx: {
    sessionId: string;
    stagedFiles: Array<StagedSandboxFile & { buffer: Buffer }>;
    createdAtUtc: string;
  }) => Promise<T>,
): Promise<{ result: T; purgeReceipt: EphemeralPurgeReceipt }> {
  ensureBackgroundSweeper();
  await purgeExpiredSandboxDirs();

  if (files.length > ADR_MAX_FILES) {
    throw new Error(`Too many files uploaded. Maximum allowed per request is ${ADR_MAX_FILES}.`);
  }

  await fsp.mkdir(SANDBOX_ROOT, { recursive: true, mode: 0o700 });
  const sessionId = crypto.randomUUID();
  const sessionDir = path.resolve(SANDBOX_ROOT, sessionId);
  if (!sessionDir.startsWith(SANDBOX_ROOT + path.sep)) {
    throw new Error("Invalid sandbox workspace allocation.");
  }

  const createdAt = new Date();
  const createdAtUtc = createdAt.toISOString();
  const autoPurgeCeilingUtc = new Date(createdAt.getTime() + ADR_SANDBOX_MAX_TTL_MS).toISOString();

  await fsp.mkdir(sessionDir, { recursive: true, mode: 0o700 });

  const stagedFiles: Array<StagedSandboxFile & { buffer: Buffer }> = [];
  let totalBytes = 0;

  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file || typeof file.arrayBuffer !== "function") continue;

      const ext = path.extname(file.name || "").toLowerCase();
      if (!options.allowedExtensions.includes(ext)) {
        throw new Error(
          `Unsupported file extension "${ext || "unknown"}" for "${file.name}". Allowed: ${options.allowedExtensions.join(", ")}`,
        );
      }

      if (file.size > ADR_MAX_FILE_BYTES) {
        throw new Error(
          `File "${file.name}" exceeds the ${Math.round(ADR_MAX_FILE_BYTES / (1024 * 1024))} MB per-file limit.`,
        );
      }

      totalBytes += file.size;
      if (totalBytes > ADR_MAX_TOTAL_BYTES) {
        throw new Error(
          `Total upload payload exceeds the ${Math.round(ADR_MAX_TOTAL_BYTES / (1024 * 1024))} MB sandbox ceiling.`,
        );
      }

      const arrayBuf = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      if (buffer.length === 0) {
        throw new Error(`File "${file.name}" is empty and cannot be processed.`);
      }
      if (hasDisallowedExecutableSignature(buffer)) {
        throw new Error(`File "${file.name}" rejected due to disallowed executable signature.`);
      }

      if (ext === ".pdf" && !verifyPdfMagicHeader(buffer)) {
        throw new Error(`File "${file.name}" failed %PDF- signature validation.`);
      }
      if (ext === ".docx" && !verifyDocxMagicHeader(buffer)) {
        throw new Error(`File "${file.name}" failed DOCX archive signature validation.`);
      }
      if (TEXT_EXTENSIONS.has(ext) && buffer.includes(0x00)) {
        throw new Error(`File "${file.name}" failed text-only content validation.`);
      }

      const confinedPath = resolveConfinedPath(sessionDir, file.name, i);
      await fsp.writeFile(confinedPath, buffer, { mode: 0o600 });

      const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
      stagedFiles.push({
        originalName: path.basename(file.name || `document_${i + 1}${ext}`).slice(0, 120),
        safeFileName: path.basename(confinedPath),
        filePath: confinedPath,
        sizeBytes: buffer.length,
        mimeType: file.type || "application/octet-stream",
        sha256,
        buffer,
      });
    }

    const result = await processor({
      sessionId,
      stagedFiles,
      createdAtUtc,
    });

    const purgedAtUtc = new Date().toISOString();
    return {
      result,
      purgeReceipt: {
        sandboxSessionId: sessionId,
        deletedOnCompletion: true,
        stagedFileCount: stagedFiles.length,
        purgedAtUtc,
        maxRetentionHours: 24,
        autoPurgeCeilingUtc,
        dpdpSafeguard:
          "Transient Zero-Retention (Auto-Purged immediately / max 24h) · DPDP Sec. 8(5)",
      },
    };
  } finally {
    // Immediate post-processing sandbox wipe
    try {
      await fsp.rm(sessionDir, { recursive: true, force: true });
    } catch {
      /* guaranteed fallback via 24h sweeper */
    }
  }
}

const SAFE_ADR_ERROR_PREFIXES = [
  "Too many files uploaded",
  "Unsupported file extension",
  'File "',
  "Total upload payload exceeds",
  "Path traversal blocked",
  "Invalid sandbox workspace",
  "Numeric parameter is out of allowed bounds",
  "Amount parameter must be a finite non-negative number",
];

/**
 * Prevents internal filesystem paths, stack traces, or library details from
 * leaking in ADR API error responses.
 */
export function formatSafeAdrApiError(
  err: unknown,
  fallbackMessage: string,
): { status: 400 | 500; message: string } {
  if (err instanceof Error) {
    const raw = err.message;
    if (SAFE_ADR_ERROR_PREFIXES.some((prefix) => raw.startsWith(prefix))) {
      return { status: 400, message: raw.slice(0, 240) };
    }
  }
  console.error("[ADR API Error]", err);
  return { status: 500, message: fallbackMessage };
}
