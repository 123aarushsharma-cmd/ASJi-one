import crypto from "node:crypto";
import { PDFArray, PDFDocument, PDFName, PDFPage, StandardFonts, rgb } from "pdf-lib";
import { extractText } from "unpdf";
import mammoth from "mammoth";
import {
  scanDisputeClauseAndMsme,
  type ClauseFinding,
  type MsmeInterestBreakdown,
} from "./adr-engine";
import type { EphemeralPurgeReceipt, StagedSandboxFile } from "./adr-sandbox.server";

// ============================================================================
// PDF SAFE TEXT & DATE EXTRACTION HELPERS
// ============================================================================

function toPdfSafeText(input: string, maxLen = 400): string {
  const replaced = input
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2192/g, "->")
    .replace(/\u20B9/g, "INR ")
    .replace(/\u00B7/g, "|")
    .replace(/[^\x20-\xFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return replaced.length > maxLen ? `${replaced.slice(0, maxLen - 3)}...` : replaced;
}

const MONTH_MAP: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

function normalizeDateToken(raw: string): string | null {
  const trimmed = raw.trim();
  // YYYY-MM-DD
  let m = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    if (y >= 1990 && y <= 2099 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }
  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  m = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = Number(m[3]);
    if (y >= 1990 && y <= 2099 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }
  // 12 November 2025 or 12th Nov, 2025
  m = trimmed.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+),?\s+(\d{4})$/i);
  if (m) {
    const d = Number(m[1]);
    const mo = MONTH_MAP[m[2].toLowerCase()];
    const y = Number(m[3]);
    if (mo && y >= 1990 && y <= 2099 && d >= 1 && d <= 31) {
      return `${y}-${mo}-${String(d).padStart(2, "0")}`;
    }
  }
  // November 12, 2025
  m = trimmed.match(/^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i);
  if (m) {
    const mo = MONTH_MAP[m[1].toLowerCase()];
    const d = Number(m[2]);
    const y = Number(m[3]);
    if (mo && y >= 1990 && y <= 2099 && d >= 1 && d <= 31) {
      return `${y}-${mo}-${String(d).padStart(2, "0")}`;
    }
  }
  return null;
}

function addMonthsUtcIso(baseIso: string, months: number): string {
  const parsed = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return baseIso;
  parsed.setUTCMonth(parsed.getUTCMonth() + months);
  return parsed.toISOString().slice(0, 10);
}

function addDaysUtcIso(baseIso: string, days: number): string {
  const parsed = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return baseIso;
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

const MAX_DATE_SCAN_LINES = 600;
const MAX_DATE_SCAN_LINE_LEN = 500;
const MAX_EXTRACTED_PAGES = 100;
const MAX_EXTRACTED_TEXT_CHARS = 500_000;

function boundExtractedPages(rawPages: string[]): { fullText: string; pages: string[] } {
  const boundedPages: string[] = [];
  let totalChars = 0;

  for (const rawPage of rawPages) {
    if (boundedPages.length >= MAX_EXTRACTED_PAGES || totalChars >= MAX_EXTRACTED_TEXT_CHARS) {
      break;
    }
    const text = String(rawPage || "");
    const remaining = MAX_EXTRACTED_TEXT_CHARS - totalChars;
    const clipped = text.length > remaining ? text.slice(0, remaining) : text;
    boundedPages.push(clipped);
    totalChars += clipped.length;
  }

  return {
    pages: boundedPages.length > 0 ? boundedPages : [""],
    fullText: boundedPages.join("\n\n"),
  };
}

function extractDatedEventsFromPageText(
  pageText: string,
): Array<{ dateIso: string; event: string }> {
  const results: Array<{ dateIso: string; event: string }> = [];
  const seen = new Set<string>();
  const boundedPageText =
    pageText.length > MAX_EXTRACTED_TEXT_CHARS
      ? pageText.slice(0, MAX_EXTRACTED_TEXT_CHARS)
      : pageText;
  const lines = boundedPageText
    .split(/\r?\n/)
    .map((l) => l.trim().slice(0, MAX_DATE_SCAN_LINE_LEN))
    .filter((l) => l.length > 4)
    .slice(0, MAX_DATE_SCAN_LINES);

  const datePattern =
    /\b(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{1,2}(?:st|nd|rd|th)?\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?),?\s+\d{4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})\b/gi;

  for (const line of lines) {
    const matches = line.match(datePattern);
    if (!matches) continue;
    for (const token of matches) {
      const dateIso = normalizeDateToken(token);
      if (!dateIso) continue;
      const cleanedEvent = line
        .replace(/^\s*[-|•]+\s*/, "")
        .replace(/\s*\|\s*/g, " — ")
        .trim();
      const summary = cleanedEvent.length > 130 ? `${cleanedEvent.slice(0, 127)}...` : cleanedEvent;
      const key = `${dateIso}::${summary.slice(0, 50)}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push({ dateIso, event: summary });
      }
      if (results.length >= 12) return results;
    }
  }
  return results;
}

export async function extractDocumentTextFromSandboxFile(
  file: Pick<StagedSandboxFile, "originalName"> & { buffer: Buffer },
): Promise<{ fullText: string; pages: string[] }> {
  const lower = file.originalName.toLowerCase();

  if (lower.endsWith(".pdf")) {
    const extracted = await extractText(new Uint8Array(file.buffer), { mergePages: false });
    const rawPages = Array.isArray(extracted.text)
      ? extracted.text.map((p) => String(p || ""))
      : [String(extracted.text || "")];
    return boundExtractedPages(rawPages);
  }

  if (lower.endsWith(".docx")) {
    const res = await mammoth.extractRawText({ buffer: file.buffer });
    const raw = String(res.value || "").trim();
    return boundExtractedPages([raw]);
  }

  const utf8 = file.buffer.toString("utf-8").trim();
  return boundExtractedPages([utf8]);
}

// ============================================================================
// 1. /api/adr/bundle — REAL PDF MERGER, BATES STAMPING & CLICKABLE TOC
// ============================================================================

export interface BundleEndpointInput {
  caseTitle: string;
  seatJurisdiction: string;
  orderMode: "chronological" | "custom";
  tribunalNoticeDateIso?: string;
  pleadingsCompletedIso?: string;
  awardDateIso?: string;
  supplementalEntriesText?: string;
  exhibitTags?: string[];
  exhibitOrderIndices?: number[];
}

export interface CompiledExhibitIndexRow {
  exhibitTag: string;
  title: string;
  sourceFileName: string;
  detectedDateIso: string;
  pageCount: number;
  startPage: number;
  endPage: number;
  pageRange: string;
}

export interface BundleChronologyRow {
  dateIso: string;
  event: string;
  exhibitTag: string;
  pageReference: string;
  mergedPageNumber: number;
}

export interface StatutoryDeadlineSchedule {
  sec29A: {
    tribunalNoticeDateIso: string;
    pleadings6MoDeadlineIso: string;
    pleadingsCompletedIso: string;
    award12MoDeadlineIso: string;
    extended18MoConsentDeadlineIso: string;
    daysRemainingAward12Mo: number;
    statutoryCitation: string;
  };
  sec34: {
    awardReferenceDateIso: string;
    challenge3MoDeadlineIso: string;
    proviso30DayOuterLimitIso: string;
    statutoryCitation: string;
  };
}

export interface ServerBundleOutput {
  bundleRefId: string;
  caseTitle: string;
  seatJurisdiction: string;
  orderMode: "chronological" | "custom";
  totalPages: number;
  coverPagesCount: number;
  exhibitCount: number;
  index: CompiledExhibitIndexRow[];
  chronology: BundleChronologyRow[];
  statutoryDeadlines: StatutoryDeadlineSchedule;
  mergedPdfBase64: string;
  generatedAtUtc: string;
}

interface PreparedExhibit {
  originalIndex: number;
  exhibitTag: string;
  title: string;
  sourceFileName: string;
  detectedDateIso: string;
  pdfDoc: PDFDocument;
  pageCount: number;
  extractedPages: Array<{
    pageIndexZeroBased: number;
    events: Array<{ dateIso: string; event: string }>;
  }>;
}

function addGoToLinkAnnotation(
  doc: PDFDocument,
  sourcePage: PDFPage,
  targetPage: PDFPage,
  rect: [number, number, number, number],
) {
  const destArray = doc.context.obj([
    targetPage.ref,
    PDFName.of("XYZ"),
    null,
    targetPage.getHeight(),
    null,
  ]);
  const linkAnnot = doc.context.obj({
    Type: PDFName.of("Annot"),
    Subtype: PDFName.of("Link"),
    Rect: doc.context.obj(rect),
    Border: doc.context.obj([0, 0, 0]),
    Dest: destArray,
  });
  const linkRef = doc.context.register(linkAnnot);
  const existingAnnots = sourcePage.node.lookup(PDFName.of("Annots"));
  if (existingAnnots instanceof PDFArray) {
    existingAnnots.push(linkRef);
  } else {
    sourcePage.node.set(PDFName.of("Annots"), doc.context.obj([linkRef]));
  }
}

export async function processArbitrationEBundle(
  stagedPdfFiles: Array<StagedSandboxFile & { buffer: Buffer }>,
  input: BundleEndpointInput,
): Promise<ServerBundleOutput> {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const caseTitle = (input.caseTitle || "Commercial Arbitration E-Bundle").trim();
  const seatJurisdiction = (
    input.seatJurisdiction || "Jaipur, Rajasthan (Arbitration & Conciliation Act, 1996)"
  ).trim();
  const orderMode = input.orderMode === "custom" ? "custom" : "chronological";

  const pleadingsCompletedIso =
    normalizeDateToken(input.pleadingsCompletedIso || "") || addMonthsUtcIso(todayIso, 2);
  const tribunalNoticeDateIso =
    normalizeDateToken(input.tribunalNoticeDateIso || "") ||
    addMonthsUtcIso(pleadingsCompletedIso, -6);
  const pleadings6MoDeadlineIso = addMonthsUtcIso(tribunalNoticeDateIso, 6);
  const award12MoDeadlineIso = addMonthsUtcIso(pleadingsCompletedIso, 12);
  const extended18MoConsentDeadlineIso = addMonthsUtcIso(pleadingsCompletedIso, 18);
  const daysRemainingAward12Mo = Math.max(
    0,
    Math.ceil(
      (new Date(`${award12MoDeadlineIso}T00:00:00Z`).getTime() - now.getTime()) / 86_400_000,
    ),
  );

  const awardReferenceDateIso =
    normalizeDateToken(input.awardDateIso || "") || award12MoDeadlineIso;
  const challenge3MoDeadlineIso = addMonthsUtcIso(awardReferenceDateIso, 3);
  const proviso30DayOuterLimitIso = addDaysUtcIso(challenge3MoDeadlineIso, 30);

  const preparedExhibits: PreparedExhibit[] = [];

  if (stagedPdfFiles.length > 0) {
    for (let i = 0; i < stagedPdfFiles.length; i++) {
      const staged = stagedPdfFiles[i];
      const pdfDoc = await PDFDocument.load(staged.buffer, { ignoreEncryption: true });
      const { pages } = await extractDocumentTextFromSandboxFile(staged);
      const extractedPages = pages.map((txt, pIdx) => ({
        pageIndexZeroBased: pIdx,
        events: extractDatedEventsFromPageText(txt),
      }));

      const allDates = extractedPages
        .flatMap((p) => p.events.map((e) => e.dateIso))
        .sort((a, b) => a.localeCompare(b));
      const detectedDateIso =
        allDates[0] || normalizeDateToken(staged.originalName) || pleadingsCompletedIso;

      const customTag = input.exhibitTags?.[i]?.trim();
      const exhibitTag = customTag || `EXHIBIT C-${String(i + 1).padStart(2, "0")}`;

      preparedExhibits.push({
        originalIndex: i,
        exhibitTag,
        title: staged.originalName.replace(/\.pdf$/i, "").replace(/[_-]+/g, " "),
        sourceFileName: staged.originalName,
        detectedDateIso,
        pdfDoc,
        pageCount: pdfDoc.getPageCount(),
        extractedPages,
      });
    }
  } else {
    // Synthesize real PDF exhibits from supplemental lines if caller submitted structured lines without PDFs
    const lines = (input.supplementalEntriesText || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 4);

    if (lines.length === 0) {
      throw new Error(
        "Upload at least one PDF file or provide dated pleading/exhibit lines to compile the E-Bundle.",
      );
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const parts = line.split("|").map((p) => p.trim());
      const parsedDate =
        normalizeDateToken(parts[0] || "") ||
        extractDatedEventsFromPageText(line)[0]?.dateIso ||
        pleadingsCompletedIso;
      const desc = parts.length > 1 ? parts.slice(1).join(" - ") : line;

      const synthDoc = await PDFDocument.create();
      const font = await synthDoc.embedFont(StandardFonts.Helvetica);
      const bold = await synthDoc.embedFont(StandardFonts.HelveticaBold);
      const p = synthDoc.addPage([595.28, 841.89]); // A4
      p.drawText(toPdfSafeText(`EXHIBIT C-${String(i + 1).padStart(2, "0")} — RECORD ABSTRACT`), {
        x: 48,
        y: 740,
        size: 13,
        font: bold,
        color: rgb(0.1, 0.11, 0.14),
      });
      p.drawText(toPdfSafeText(`Matter: ${caseTitle}`), {
        x: 48,
        y: 716,
        size: 10,
        font,
        color: rgb(0.3, 0.32, 0.36),
      });
      p.drawText(toPdfSafeText(`Document Date: ${parsedDate}`), {
        x: 48,
        y: 696,
        size: 10,
        font: bold,
        color: rgb(0.55, 0.42, 0.08),
      });
      p.drawText(toPdfSafeText(desc, 160), {
        x: 48,
        y: 660,
        size: 10.5,
        font,
        color: rgb(0.12, 0.13, 0.16),
      });

      const exhibitTag =
        input.exhibitTags?.[i]?.trim() || `EXHIBIT C-${String(i + 1).padStart(2, "0")}`;
      preparedExhibits.push({
        originalIndex: i,
        exhibitTag,
        title: desc.length > 72 ? `${desc.slice(0, 69)}...` : desc,
        sourceFileName: `${exhibitTag}_Record.pdf`,
        detectedDateIso: parsedDate,
        pdfDoc: synthDoc,
        pageCount: 1,
        extractedPages: [{ pageIndexZeroBased: 0, events: [{ dateIso: parsedDate, event: desc }] }],
      });
    }
  }

  // Order exhibits in chronological or custom order
  const orderedExhibits = [...preparedExhibits];
  if (orderMode === "chronological") {
    orderedExhibits.sort((a, b) => {
      const cmp = a.detectedDateIso.localeCompare(b.detectedDateIso);
      return cmp !== 0 ? cmp : a.originalIndex - b.originalIndex;
    });
  } else if (Array.isArray(input.exhibitOrderIndices) && input.exhibitOrderIndices.length > 0) {
    const orderMap = new Map(input.exhibitOrderIndices.map((origIdx, pos) => [origIdx, pos]));
    orderedExhibits.sort(
      (a, b) =>
        (orderMap.get(a.originalIndex) ?? a.originalIndex) -
        (orderMap.get(b.originalIndex) ?? b.originalIndex),
    );
  }

  // Calculate exact cover pages needed before exhibits start
  const ROWS_PER_INDEX_PAGE = 14;
  const indexPagesNeeded = Math.max(1, Math.ceil(orderedExhibits.length / ROWS_PER_INDEX_PAGE));

  // Pre-collect chronology rows using tentative offset (cover page 1 + index pages + chronology pages)
  const rawChronologyPreview: Array<{
    exhibitIdx: number;
    pageOffsetInExhibit: number;
    dateIso: string;
    event: string;
    exhibitTag: string;
  }> = [];

  orderedExhibits.forEach((ex, exIdx) => {
    let addedForExhibit = false;
    ex.extractedPages.forEach((ep) => {
      ep.events.forEach((ev) => {
        addedForExhibit = true;
        rawChronologyPreview.push({
          exhibitIdx: exIdx,
          pageOffsetInExhibit: ep.pageIndexZeroBased,
          dateIso: ev.dateIso,
          event: ev.event,
          exhibitTag: ex.exhibitTag,
        });
      });
    });
    if (!addedForExhibit) {
      rawChronologyPreview.push({
        exhibitIdx: exIdx,
        pageOffsetInExhibit: 0,
        dateIso: ex.detectedDateIso,
        event: ex.title,
        exhibitTag: ex.exhibitTag,
      });
    }
  });

  rawChronologyPreview.sort((a, b) => a.dateIso.localeCompare(b.dateIso));
  const ROWS_PER_CHRONOLOGY_PAGE = 16;
  const chronologyPagesNeeded = Math.max(
    1,
    Math.ceil(rawChronologyPreview.length / ROWS_PER_CHRONOLOGY_PAGE),
  );
  const coverPagesCount = 1 + indexPagesNeeded + chronologyPagesNeeded; // Page 1 Cover/Deadlines + Index Pages + Chronology Pages

  // Build final merged PDF
  const mergedPdf = await PDFDocument.create();
  const fontRegular = await mergedPdf.embedFont(StandardFonts.Helvetica);
  const fontBold = await mergedPdf.embedFont(StandardFonts.HelveticaBold);

  const A4_WIDTH = 595.28;
  const A4_HEIGHT = 841.89;

  // 1. Create Cover Page + Placeholder Index Pages + Placeholder Chronology Pages
  const coverPage = mergedPdf.addPage([A4_WIDTH, A4_HEIGHT]);
  const indexPages: PDFPage[] = [];
  for (let i = 0; i < indexPagesNeeded; i++) {
    indexPages.push(mergedPdf.addPage([A4_WIDTH, A4_HEIGHT]));
  }
  const chronologyPages: PDFPage[] = [];
  for (let i = 0; i < chronologyPagesNeeded; i++) {
    chronologyPages.push(mergedPdf.addPage([A4_WIDTH, A4_HEIGHT]));
  }

  // 2. Append Exhibit Pages and track exact startPage / target PDFPage
  const compiledIndex: CompiledExhibitIndexRow[] = [];
  const exhibitStartTargetPage: PDFPage[] = [];
  const exhibitStartPageNumber: number[] = [];
  const exhibitPageTags: string[] = []; // per-page tag for Bates stamping (1-indexed via array)

  for (let p = 0; p < coverPagesCount; p++) {
    exhibitPageTags.push(
      p === 0 ? "COVER SHEET" : p <= indexPagesNeeded ? "HYPERLINKED INDEX" : "LIST OF DATES",
    );
  }

  let runningPage = coverPagesCount + 1;
  for (const ex of orderedExhibits) {
    const startPage = runningPage;
    const copiedPages = await mergedPdf.copyPages(ex.pdfDoc, ex.pdfDoc.getPageIndices());
    let firstTargetPage: PDFPage | null = null;
    for (const cp of copiedPages) {
      mergedPdf.addPage(cp);
      if (!firstTargetPage) firstTargetPage = cp;
      exhibitPageTags.push(ex.exhibitTag);
      runningPage++;
    }
    const endPage = runningPage - 1;
    if (firstTargetPage) {
      exhibitStartTargetPage.push(firstTargetPage);
      exhibitStartPageNumber.push(startPage);
    }
    compiledIndex.push({
      exhibitTag: ex.exhibitTag,
      title: ex.title,
      sourceFileName: ex.sourceFileName,
      detectedDateIso: ex.detectedDateIso,
      pageCount: copiedPages.length,
      startPage,
      endPage,
      pageRange: startPage === endPage ? `p. ${startPage}` : `pp. ${startPage}-${endPage}`,
    });
  }

  const totalPages = mergedPdf.getPageCount();
  const bundleHash = crypto
    .createHash("sha256")
    .update(`${caseTitle}:${totalPages}:${compiledIndex.map((x) => x.sourceFileName).join("|")}`)
    .digest("hex")
    .slice(0, 8)
    .toUpperCase();
  const bundleRefId = `ASJI-EBUN-${now.getUTCFullYear()}-${bundleHash}`;

  // 3. Draw Cover Page (Matte Onyx Header Band + Case Caption + Sec 29A / Sec 34 Statutory Clocks)
  coverPage.drawRectangle({
    x: 0,
    y: A4_HEIGHT - 135,
    width: A4_WIDTH,
    height: 135,
    color: rgb(0.051, 0.055, 0.067),
  });
  coverPage.drawText("ASJi ONE | TRUST INTELLIGENCE - ARBITRATION E-BUNDLE", {
    x: 44,
    y: A4_HEIGHT - 44,
    size: 9.5,
    font: fontBold,
    color: rgb(0.875, 0.722, 0.259),
  });
  coverPage.drawText(toPdfSafeText(caseTitle, 64), {
    x: 44,
    y: A4_HEIGHT - 74,
    size: 16,
    font: fontBold,
    color: rgb(0.98, 0.973, 0.961),
  });
  coverPage.drawText(toPdfSafeText(`Seat & Jurisdiction: ${seatJurisdiction}`, 82), {
    x: 44,
    y: A4_HEIGHT - 96,
    size: 10,
    font: fontRegular,
    color: rgb(0.82, 0.84, 0.88),
  });
  coverPage.drawText(
    toPdfSafeText(
      `Bundle Ref: ${bundleRefId}  |  Exhibits: ${compiledIndex.length}  |  Total Pages: ${totalPages}  |  Order: ${orderMode.toUpperCase()}`,
    ),
    {
      x: 44,
      y: A4_HEIGHT - 116,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.79, 0.64, 0.15),
    },
  );

  // Statutory Timeline Box on Cover Page
  coverPage.drawRectangle({
    x: 44,
    y: 455,
    width: A4_WIDTH - 88,
    height: 218,
    borderColor: rgb(0.788, 0.635, 0.153),
    borderWidth: 1,
    color: rgb(0.98, 0.975, 0.965),
  });
  coverPage.drawText("STATUTORY DEADLINE COMPUTATION (ARBITRATION & CONCILIATION ACT, 1996)", {
    x: 58,
    y: 650,
    size: 10,
    font: fontBold,
    color: rgb(0.051, 0.055, 0.067),
  });
  const statutoryLines = [
    `1. Sec. 23(4) Pleadings Completion Window (6 Months from Tribunal Notice ${tribunalNoticeDateIso}): ${pleadings6MoDeadlineIso}`,
    `2. Sec. 23(4) Recorded Pleadings Completion Date: ${pleadingsCompletedIso}`,
    `3. Sec. 29A(1) Mandatory 12-Month Award Deadline: ${award12MoDeadlineIso} (${daysRemainingAward12Mo} days remaining)`,
    `4. Sec. 29A(3) Mutual Consent Extension Ceiling (+6 Months = 18 Months): ${extended18MoConsentDeadlineIso}`,
    `5. Sec. 34(3) Award Challenge Window (3 Months from Award Ref ${awardReferenceDateIso}): ${challenge3MoDeadlineIso}`,
    `6. Sec. 34(3) Proviso Discretionary Condonation Outer Limit (+30 Days): ${proviso30DayOuterLimitIso}`,
  ];
  statutoryLines.forEach((line, idx) => {
    coverPage.drawText(toPdfSafeText(line, 96), {
      x: 58,
      y: 622 - idx * 24,
      size: 9,
      font: idx === 2 || idx === 4 ? fontBold : fontRegular,
      color: rgb(0.15, 0.16, 0.2),
    });
  });

  // Zero-Retention Security Box on Cover
  coverPage.drawRectangle({
    x: 44,
    y: 345,
    width: A4_WIDTH - 88,
    height: 82,
    borderColor: rgb(0.063, 0.725, 0.506),
    borderWidth: 1,
    color: rgb(0.94, 0.985, 0.965),
  });
  coverPage.drawText("DPDP ACT, 2023 SECTION 8(5) - EPHEMERAL SANDBOX VERIFICATION", {
    x: 58,
    y: 405,
    size: 9.5,
    font: fontBold,
    color: rgb(0.04, 0.45, 0.32),
  });
  coverPage.drawText(
    "Uploaded PDFs processed in isolated temporary sandbox & wiped immediately after compilation (max 24h ceiling).",
    {
      x: 58,
      y: 384,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.15, 0.25, 0.2),
    },
  );
  coverPage.drawText(
    toPdfSafeText(`Compiled UTC: ${now.toISOString()} | ASJi Web and Legal Solution (asjione.com)`),
    {
      x: 58,
      y: 364,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.25, 0.3, 0.28),
    },
  );

  // 4. Populate Clickable Hyperlinked Index Pages
  compiledIndex.forEach((row, idx) => {
    const pageIdx = Math.floor(idx / ROWS_PER_INDEX_PAGE);
    const rowOnPage = idx % ROWS_PER_INDEX_PAGE;
    const idxPage = indexPages[pageIdx];

    if (rowOnPage === 0) {
      idxPage.drawText(
        `CLICKABLE HYPERLINKED TABLE OF CONTENTS (INDEX) - PAGE ${pageIdx + 1} OF ${indexPagesNeeded}`,
        {
          x: 44,
          y: A4_HEIGHT - 68,
          size: 11,
          font: fontBold,
          color: rgb(0.051, 0.055, 0.067),
        },
      );
      idxPage.drawText(
        "Click any Exhibit row below to jump directly to its Bates-paginated section.",
        {
          x: 44,
          y: A4_HEIGHT - 84,
          size: 8.5,
          font: fontRegular,
          color: rgb(0.4, 0.42, 0.48),
        },
      );
      idxPage.drawRectangle({
        x: 44,
        y: A4_HEIGHT - 114,
        width: A4_WIDTH - 88,
        height: 22,
        color: rgb(0.051, 0.055, 0.067),
      });
      idxPage.drawText("EXHIBIT TAG      DATE         DOCUMENT TITLE", {
        x: 52,
        y: A4_HEIGHT - 107,
        size: 8.5,
        font: fontBold,
        color: rgb(0.875, 0.722, 0.259),
      });
      idxPage.drawText("BATES PAGES [CLICK]", {
        x: 452,
        y: A4_HEIGHT - 107,
        size: 8.5,
        font: fontBold,
        color: rgb(0.875, 0.722, 0.259),
      });
    }

    const rowTop = A4_HEIGHT - 122 - rowOnPage * 42;
    const rowBottom = rowTop - 36;
    idxPage.drawRectangle({
      x: 44,
      y: rowBottom,
      width: A4_WIDTH - 88,
      height: 36,
      borderColor: rgb(0.86, 0.87, 0.9),
      borderWidth: 0.6,
      color: rowOnPage % 2 === 0 ? rgb(0.985, 0.985, 0.99) : rgb(1, 1, 1),
    });

    idxPage.drawText(toPdfSafeText(row.exhibitTag, 16), {
      x: 52,
      y: rowBottom + 14,
      size: 8.5,
      font: fontBold,
      color: rgb(0.55, 0.42, 0.08),
    });
    idxPage.drawText(toPdfSafeText(row.detectedDateIso, 12), {
      x: 130,
      y: rowBottom + 14,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.3, 0.32, 0.36),
    });
    idxPage.drawText(toPdfSafeText(row.title, 44), {
      x: 196,
      y: rowBottom + 14,
      size: 8.5,
      font: fontBold,
      color: rgb(0.08, 0.25, 0.62), // Visual hyperlink blue
    });
    idxPage.drawText(toPdfSafeText(`${row.pageRange} ->`, 18), {
      x: 465,
      y: rowBottom + 14,
      size: 8.5,
      font: fontBold,
      color: rgb(0.08, 0.25, 0.62),
    });

    const targetPage = exhibitStartTargetPage[idx];
    if (targetPage) {
      addGoToLinkAnnotation(mergedPdf, idxPage, targetPage, [44, rowBottom, A4_WIDTH - 44, rowTop]);
    }
  });

  // 5. Build Chronology Table & Draw onto Chronology Pages
  const chronology: BundleChronologyRow[] = rawChronologyPreview.map((ev) => {
    const startPage = exhibitStartPageNumber[ev.exhibitIdx] || coverPagesCount + 1;
    const mergedPageNumber = startPage + ev.pageOffsetInExhibit;
    return {
      dateIso: ev.dateIso,
      event: ev.event,
      exhibitTag: ev.exhibitTag,
      pageReference: `p. ${mergedPageNumber}`,
      mergedPageNumber,
    };
  });

  chronology.forEach((cRow, idx) => {
    const pageIdx = Math.floor(idx / ROWS_PER_CHRONOLOGY_PAGE);
    const rowOnPage = idx % ROWS_PER_CHRONOLOGY_PAGE;
    const chrPage = chronologyPages[pageIdx];

    if (rowOnPage === 0) {
      chrPage.drawText(
        `LIST OF DATES (CHRONOLOGY TABLE) - PAGE ${pageIdx + 1} OF ${chronologyPagesNeeded}`,
        {
          x: 44,
          y: A4_HEIGHT - 68,
          size: 11,
          font: fontBold,
          color: rgb(0.051, 0.055, 0.067),
        },
      );
      chrPage.drawRectangle({
        x: 44,
        y: A4_HEIGHT - 102,
        width: A4_WIDTH - 88,
        height: 22,
        color: rgb(0.051, 0.055, 0.067),
      });
      chrPage.drawText(
        "DATE          EVENT SUMMARY                                              EXHIBIT / PAGE",
        {
          x: 52,
          y: A4_HEIGHT - 95,
          size: 8.5,
          font: fontBold,
          color: rgb(0.875, 0.722, 0.259),
        },
      );
    }

    const rowTop = A4_HEIGHT - 108 - rowOnPage * 38;
    const rowBottom = rowTop - 34;
    chrPage.drawRectangle({
      x: 44,
      y: rowBottom,
      width: A4_WIDTH - 88,
      height: 34,
      borderColor: rgb(0.87, 0.88, 0.91),
      borderWidth: 0.5,
      color: rowOnPage % 2 === 0 ? rgb(0.985, 0.985, 0.99) : rgb(1, 1, 1),
    });

    chrPage.drawText(toPdfSafeText(cRow.dateIso, 12), {
      x: 52,
      y: rowBottom + 12,
      size: 8.5,
      font: fontBold,
      color: rgb(0.55, 0.42, 0.08),
    });
    chrPage.drawText(toPdfSafeText(cRow.event, 58), {
      x: 118,
      y: rowBottom + 12,
      size: 8,
      font: fontRegular,
      color: rgb(0.12, 0.13, 0.16),
    });
    chrPage.drawText(toPdfSafeText(`${cRow.exhibitTag} (${cRow.pageReference})`, 22), {
      x: 442,
      y: rowBottom + 12,
      size: 8,
      font: fontBold,
      color: rgb(0.08, 0.25, 0.62),
    });
  });

  // 6. Apply Sequential Bates Pagination ("Page X of Y + Exhibit Tag") on EVERY PAGE
  const allPages = mergedPdf.getPages();
  for (let i = 0; i < allPages.length; i++) {
    const page = allPages[i];
    const pageNumber = i + 1;
    const { width, height } = page.getSize();
    const tag = exhibitPageTags[i] || "E-BUNDLE";
    const batesStamp = `${tag} | BATES ${String(pageNumber).padStart(4, "0")}`;
    const pageStamp = `Page ${pageNumber} of ${totalPages}`;

    // Top-right Bates header stamp badge
    page.drawRectangle({
      x: Math.max(24, width - 210),
      y: height - 24,
      width: 196,
      height: 16,
      color: rgb(0.051, 0.055, 0.067),
    });
    page.drawText(toPdfSafeText(batesStamp, 36), {
      x: Math.max(30, width - 204),
      y: height - 19,
      size: 7.5,
      font: fontBold,
      color: rgb(0.875, 0.722, 0.259),
    });

    // Bottom footer strip with Page X of Y + zero-retention audit marker
    page.drawRectangle({
      x: 16,
      y: 10,
      width: width - 32,
      height: 16,
      color: rgb(0.96, 0.965, 0.975),
      borderColor: rgb(0.82, 0.84, 0.88),
      borderWidth: 0.5,
    });
    page.drawText(toPdfSafeText(`${bundleRefId} | ${tag}`, 56), {
      x: 24,
      y: 15,
      size: 7.5,
      font: fontRegular,
      color: rgb(0.28, 0.3, 0.35),
    });
    page.drawText(toPdfSafeText(pageStamp, 24), {
      x: Math.max(200, width - 98),
      y: 15,
      size: 8,
      font: fontBold,
      color: rgb(0.051, 0.055, 0.067),
    });
  }

  const pdfBytes = await mergedPdf.save();
  const mergedPdfBase64 = Buffer.from(pdfBytes).toString("base64");

  return {
    bundleRefId,
    caseTitle,
    seatJurisdiction,
    orderMode,
    totalPages,
    coverPagesCount,
    exhibitCount: compiledIndex.length,
    index: compiledIndex,
    chronology,
    statutoryDeadlines: {
      sec29A: {
        tribunalNoticeDateIso,
        pleadings6MoDeadlineIso,
        pleadingsCompletedIso,
        award12MoDeadlineIso,
        extended18MoConsentDeadlineIso,
        daysRemainingAward12Mo,
        statutoryCitation:
          "Sec. 23(4) (6-month pleadings completion) & Sec. 29A(1)/(3) (12-month Award + 6-month consent extension), Arbitration & Conciliation Act, 1996",
      },
      sec34: {
        awardReferenceDateIso,
        challenge3MoDeadlineIso,
        proviso30DayOuterLimitIso,
        statutoryCitation:
          "Sec. 34(3) (3-month setting-aside challenge window + 30-day discretionary proviso), Arbitration & Conciliation Act, 1996",
      },
    },
    mergedPdfBase64,
    generatedAtUtc: now.toISOString(),
  };
}

// ============================================================================
// 2. /api/adr/clause-scan — FULL CONTRACT EXTRACTOR + MEDIATION ACT 2023 + PERKINS + MSME
// ============================================================================

export interface ServerClauseScanOutput {
  score: number;
  sourceFileName: string | null;
  detectedClauseExcerpt: string;
  seatStatus: "EXPLICIT" | "AMBIGUOUS / MISSING";
  appointmentHazard: "UNILATERAL HAZARD" | "BILATERAL / INSTITUTIONAL SAFE";
  flags: {
    unilateralAppointmentPerkinsHazard: boolean;
    missingOrAmbiguousSeatVsVenue: boolean;
    missingMediationAct2023Step: boolean;
    msmeSamadhaanExposure: boolean;
  };
  findings: ClauseFinding[];
  msmeInterest: MsmeInterestBreakdown;
  tieredModelClause: string;
  msefcSummaryNotice: string;
  scannedAtUtc: string;
}

function extractDisputeAndPaymentClauses(fullText: string): string {
  const chunks = fullText.split(/\n{2,}|(?=\b(?:Clause|Article|Section)\s+\d+)/i);
  const relevant = chunks.filter((chunk) =>
    /(arbitrat|dispute\s+resolution|jurisdiction|mediat|conciliat|seat\s+of|venue|msme|samadhaan|payment\s+terms|within\s+\d+\s*days)/i.test(
      chunk,
    ),
  );
  if (relevant.length > 0) {
    return relevant.join("\n\n").slice(0, 3500);
  }
  return fullText.slice(0, 2500);
}

export async function processDisputeClauseScan(input: {
  stagedFiles: Array<StagedSandboxFile & { buffer: Buffer }>;
  pastedText?: string;
  principalInr?: number;
  daysOverdue?: number;
  rbiBankRatePct?: number;
}): Promise<ServerClauseScanOutput> {
  let combinedText = (input.pastedText || "").trim();
  let sourceFileName: string | null = null;

  if (input.stagedFiles.length > 0) {
    const first = input.stagedFiles[0];
    sourceFileName = first.originalName;
    const extracted = await extractDocumentTextFromSandboxFile(first);
    if (extracted.fullText.trim()) {
      combinedText = combinedText
        ? `${extracted.fullText.trim()}\n\n${combinedText}`
        : extracted.fullText.trim();
    }
  }

  if (!combinedText || combinedText.length < 15) {
    throw new Error(
      "Provide contract text or upload a readable PDF/DOCX/TXT contract containing the dispute resolution or payment clause.",
    );
  }

  const detectedClauseExcerpt = extractDisputeAndPaymentClauses(combinedText);
  const lower = detectedClauseExcerpt.toLowerCase();

  // Base checks from shared deterministic engine
  const base = scanDisputeClauseAndMsme(
    detectedClauseExcerpt,
    input.principalInr ?? 1850000,
    input.daysOverdue ?? 118,
    input.rbiBankRatePct ?? 6.5,
  );

  let score = base.readinessScore;
  const findings = [...base.findings];

  // Check Mediation Act, 2023 pre-litigation mediation step
  const hasMediationStep =
    lower.includes("mediation act") ||
    lower.includes("pre-litigation mediation") ||
    lower.includes("mediation prior") ||
    lower.includes("institutional mediation") ||
    (lower.includes("mediation") && (lower.includes("negotiation") || lower.includes("30 days")));

  if (!hasMediationStep) {
    score -= 15;
    findings.push({
      id: "mediation-act-2023",
      title: "Missing Pre-Litigation Mediation Step (Mediation Act, 2023)",
      severity: "HIGH",
      statutoryRef:
        "Mediation Act, 2023 Sections 5, 6 & 20 (Institutional Pre-Litigation Mediation)",
      observation:
        "Clause escalates straight to arbitration or litigation without an enforceable, time-bound 30-day pre-litigation institutional mediation / ODR step under the Mediation Act, 2023.",
      remedy:
        "Insert a tiered 15-day executive negotiation -> 30-day institutional ODR/mediation gate before Section 21 arbitration invocation.",
    });
  } else {
    findings.push({
      id: "mediation-act-2023",
      title: "Pre-Litigation Mediation Tier Present (Mediation Act, 2023 Aligned)",
      severity: "PASS",
      statutoryRef: "Mediation Act, 2023 Sec. 5 & Sec. 27",
      observation:
        "Clause contains a structured pre-arbitral negotiation/mediation tier supporting enforceable mediated settlement.",
      remedy: "Specify institutional ODR mediator empanelment and a strict 30-day cap.",
    });
  }

  const finalScore = Math.max(5, Math.min(100, score));

  const tieredModelClause = `ENFORCEABLE TIERED DISPUTE RESOLUTION CLAUSE (ASJi STANDARD)
(Negotiation -> Institutional ODR / Mediation Act, 2023 -> Neutral Arbitration)

1. Tier 1 — Good-Faith Executive Negotiation (15 Days): Any dispute, difference, or payment claim arising out of or in connection with this Agreement (including its existence, validity, or breach) shall first be notified in writing and discussed in good faith by authorised senior representatives of both Parties within fifteen (15) days of notice.

2. Tier 2 — Institutional ODR / Pre-Litigation Mediation (Mediation Act, 2023 — 30 Days): If unresolved within fifteen (15) days, the Parties shall refer the dispute to time-bound online/institutional mediation administered by a recognized Mediation Service Provider under Sections 5 and 20 of the Mediation Act, 2023. Proceedings shall conclude within thirty (30) days, and any executed Mediated Settlement Agreement shall be final and enforceable as a decree/order under Section 27 of the Mediation Act, 2023.

3. Tier 3 — Binding Neutral Arbitration (Arbitration & Conciliation Act, 1996): Disputes not resolved via Tier 2 shall be referred to final arbitration by a sole independent Arbitrator appointed mutually within thirty (30) days of a Section 21 Notice, or failing consensus, by a recognized arbitral institution / Hon'ble High Court under Section 11. Neither Party (nor its Managing Director or affiliate) shall exercise unilateral appointment rights, ensuring strict compliance with Section 12(5) and Perkins Eastman / CORE (2024).

4. Juridical Seat, Governing Law & MSME Statutory Carve-Out: The exclusive juridical seat of arbitration shall be Jaipur, Rajasthan, India, governed by the laws of India with courts at the seat exercising exclusive supervisory jurisdiction under Section 20. Where the Supplier holds valid Udyam MSME Registration, statutory payment ceilings (45 days under Sec. 15) and compound interest at 3x RBI Bank Rate with monthly rests (Sec. 16) plus MSEFC Samadhaan rights under Section 18 of the MSMED Act, 2006 shall apply notwithstanding any contrary term.`;

  const unilateralFlag = findings.some(
    (f) => f.id === "unilateral-appointment" && f.severity !== "PASS",
  );
  const seatFlag = findings.some((f) => f.id === "seat-ambiguity" && f.severity !== "PASS");
  const msmeFlag = findings.some((f) => f.id === "msme-override" && f.severity !== "PASS");

  return {
    score: finalScore,
    sourceFileName,
    detectedClauseExcerpt,
    seatStatus: base.seatStatus,
    appointmentHazard: base.appointmentHazard,
    flags: {
      unilateralAppointmentPerkinsHazard: unilateralFlag,
      missingOrAmbiguousSeatVsVenue: seatFlag,
      missingMediationAct2023Step: !hasMediationStep,
      msmeSamadhaanExposure: msmeFlag,
    },
    findings,
    msmeInterest: base.msmeInterest,
    tieredModelClause,
    msefcSummaryNotice: base.msefcSummaryNotice,
    scannedAtUtc: new Date().toISOString(),
  };
}

// ============================================================================
// 3. /api/adr/odr-packet — DPDP PII REDACTION + MEDIATION ACT 2023 SETTLEMENT PACKET
// ============================================================================

export interface PiiRedactionResult {
  redactedText: string;
  aadhaarCount: number;
  panCount: number;
  bankAccountCount: number;
  ifscCount: number;
  totalRedacted: number;
}

export function redactIndianPiiForDpdp(raw: string): PiiRedactionResult {
  let aadhaarCount = 0;
  let panCount = 0;
  let bankAccountCount = 0;
  let ifscCount = 0;

  let text = raw;

  // 1. PAN: ABCDE1234F
  text = text.replace(/\b([A-Z]{5})(\d{4})([A-Z])\b/g, (_match, _p1, digits, suffix) => {
    panCount++;
    return `[REDACTED-PAN-*****${digits.slice(-2)}${suffix}]`;
  });

  // 2. IFSC Code: e.g., HDFC0001234, SBIN0004321
  text = text.replace(/\b([A-Z]{4}0[A-Z0-9]{6})\b/g, () => {
    ifscCount++;
    return "[REDACTED-IFSC]";
  });

  // 3. Aadhaar (12 digits with spaces/hyphens or contiguous, avoiding 13+ bank accounts first by matching context or 4-4-4)
  text = text.replace(/\b(\d{4})[\s-](\d{4})[\s-](\d{4})\b/g, (_match, _g1, _g2, g3) => {
    aadhaarCount++;
    return `[REDACTED-AADHAAR-****-${g3}]`;
  });
  text = text.replace(
    /((?:aadhaar|uidai|aadhar)\s*(?:no\.?|number|#|id)?\s*[:=-]?\s*)(\d{12})\b/gi,
    (_match, prefix, digits) => {
      aadhaarCount++;
      return `${prefix}[REDACTED-AADHAAR-****-${digits.slice(-4)}]`;
    },
  );

  // 4. Bank Account Numbers (contextual or standalone 11-18 digit accounts; or labelled 9-18 digit accounts)
  text = text.replace(
    /((?:a\/c|acct|account|bank\s*(?:no\.?|number)?|escrow)\s*(?:no\.?|number|#)?\s*[:=-]?\s*)(\d{9,18})\b/gi,
    (_match, prefix, digits) => {
      bankAccountCount++;
      return `${prefix}[REDACTED-BANK-****${digits.slice(-4)}]`;
    },
  );
  // Catch standalone contiguous 12-18 digit numbers not inside REDACTED brackets
  text = text.replace(/\b(\d{12,18})\b/g, (digits) => {
    bankAccountCount++;
    return `[REDACTED-BANK-****${digits.slice(-4)}]`;
  });

  return {
    redactedText: text,
    aadhaarCount,
    panCount,
    bankAccountCount,
    ifscCount,
    totalRedacted: aadhaarCount + panCount + bankAccountCount + ifscCount,
  };
}

export interface ParsedBulkClaimNotice {
  noticeId: string;
  claimantName: string;
  respondentName: string;
  claimAmountInr: number;
  settledAmountInr: number;
  summaryRedacted: string;
}

export interface OdrPacketServerInput {
  claimantName?: string;
  claimantEmail?: string;
  claimantUdyamReg?: string;
  respondentName?: string;
  respondentEmail?: string;
  disputeCategory?: string;
  claimAmountInr?: number;
  settledAmountInr?: number;
  seatCity?: string;
  neutralName?: string;
  settlementTermsSummary?: string;
  bulkNoticesText?: string;
  stagedFiles?: Array<StagedSandboxFile & { buffer: Buffer }>;
}

export interface ServerOdrPacketOutput {
  packetId: string;
  sha256Checksum: string;
  createdAtUtc: string;
  autoPurgeAtUtc: string;
  redactionSummary: {
    aadhaarRedacted: number;
    panRedacted: number;
    bankAccountsRedacted: number;
    ifscRedacted: number;
    totalSensitiveTokensRedacted: number;
    dpdpComplianceBasis: string;
  };
  caseSummary: {
    totalClaimsCount: number;
    aggregateClaimAmountInr: number;
    aggregateSettledAmountInr: number;
    primaryClaimant: string;
    primaryRespondent: string;
    disputeCategory: string;
    seatCity: string;
    neutralName: string;
    notices: ParsedBulkClaimNotice[];
  };
  sec21InvocationNotice: string;
  mediationSettlementAgreement: string;
}

function parseBulkNotices(
  rawBulkText: string,
  fallback: {
    claimantName: string;
    respondentName: string;
    claimAmountInr: number;
    settledAmountInr: number;
    summary: string;
  },
): ParsedBulkClaimNotice[] {
  const trimmed = rawBulkText.trim();
  if (!trimmed) {
    return [
      {
        noticeId: "CLM-001",
        claimantName: fallback.claimantName,
        respondentName: fallback.respondentName,
        claimAmountInr: fallback.claimAmountInr,
        settledAmountInr: fallback.settledAmountInr,
        summaryRedacted: fallback.summary,
      },
    ];
  }

  // Try JSON array first if user/platform passes JSON bulk notices
  if (trimmed.startsWith("[")) {
    try {
      const arr = JSON.parse(trimmed) as Array<Record<string, unknown>>;
      if (Array.isArray(arr) && arr.length > 0) {
        return arr.slice(0, 50).map((item, idx) => ({
          noticeId: String(item.noticeId || `CLM-${String(idx + 1).padStart(3, "0")}`),
          claimantName: String(item.claimantName || fallback.claimantName),
          respondentName: String(item.respondentName || fallback.respondentName),
          claimAmountInr: Number(item.claimAmountInr) || fallback.claimAmountInr,
          settledAmountInr: Number(item.settledAmountInr) || fallback.settledAmountInr,
          summaryRedacted: String(item.summary || item.terms || fallback.summary),
        }));
      }
    } catch {
      /* fall through to line parser */
    }
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 5);

  const parsed: ParsedBulkClaimNotice[] = [];
  lines.forEach((line, idx) => {
    // Support pipe-delimited "Claimant | Respondent | ClaimAmount | Summary"
    if (line.includes("|")) {
      const cols = line.split("|").map((c) => c.trim());
      const amtMatch = (cols[2] || line).replace(/,/g, "").match(/\d+/);
      const claimAmt = amtMatch ? Number(amtMatch[0]) : fallback.claimAmountInr;
      parsed.push({
        noticeId: `CLM-${String(idx + 1).padStart(3, "0")}`,
        claimantName: cols[0] || fallback.claimantName,
        respondentName: cols[1] || fallback.respondentName,
        claimAmountInr: claimAmt,
        settledAmountInr: Math.round(claimAmt * 0.8),
        summaryRedacted: cols.slice(3).join(" | ") || line,
      });
    } else {
      const amtMatch = line.replace(/,/g, "").match(/(?:inr|rs\.?)\s*(\d{4,10})/i);
      const claimAmt = amtMatch ? Number(amtMatch[1]) : fallback.claimAmountInr;
      parsed.push({
        noticeId: `CLM-${String(idx + 1).padStart(3, "0")}`,
        claimantName: fallback.claimantName,
        respondentName: fallback.respondentName,
        claimAmountInr: claimAmt,
        settledAmountInr: fallback.settledAmountInr || Math.round(claimAmt * 0.8),
        summaryRedacted: line,
      });
    }
  });

  return parsed.slice(0, 50);
}

export async function processOdrPacketServer(
  input: OdrPacketServerInput,
): Promise<ServerOdrPacketOutput> {
  const now = new Date();
  const createdAtUtc = now.toISOString();
  const autoPurgeAtUtc = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

  let uploadedBulkText = "";
  if (input.stagedFiles && input.stagedFiles.length > 0) {
    const texts: string[] = [];
    for (const sf of input.stagedFiles) {
      const extracted = await extractDocumentTextFromSandboxFile(sf);
      if (extracted.fullText.trim()) texts.push(extracted.fullText.trim());
    }
    uploadedBulkText = texts.join("\n");
  }

  const combinedRawBulk = [input.bulkNoticesText || "", uploadedBulkText]
    .filter(Boolean)
    .join("\n")
    .trim();

  // Accumulate DPDP redaction across ALL fields + bulk notices
  const fieldsToRedact = [
    input.claimantName || "Micro Enterprise Claimant",
    input.claimantEmail || "legal@claimant.in",
    input.claimantUdyamReg || "N/A",
    input.respondentName || "Commercial Respondent",
    input.respondentEmail || "counsel@respondent.in",
    input.disputeCategory || "Commercial & MSME Supply Chain Dispute",
    input.seatCity || "Jaipur, Rajasthan",
    input.neutralName || "ASJi Empanelled Neutral / Mediator",
    input.settlementTermsSummary ||
      "Full and final mediated settlement payable via bank transfer within 14 days.",
    combinedRawBulk,
  ];

  let aadhaarRedacted = 0;
  let panRedacted = 0;
  let bankAccountsRedacted = 0;
  let ifscRedacted = 0;

  const redactedFields = fieldsToRedact.map((val) => {
    const res = redactIndianPiiForDpdp(val);
    aadhaarRedacted += res.aadhaarCount;
    panRedacted += res.panCount;
    bankAccountsRedacted += res.bankAccountCount;
    ifscRedacted += res.ifscCount;
    return res.redactedText;
  });

  const [
    claimantName,
    claimantEmail,
    claimantUdyamReg,
    respondentName,
    respondentEmail,
    disputeCategory,
    seatCity,
    neutralName,
    settlementTermsSummary,
    redactedBulkText,
  ] = redactedFields;

  const claimAmountInr = Math.max(0, Number(input.claimAmountInr) || 1240000);
  const settledAmountInr = Math.max(0, Number(input.settledAmountInr) || 980000);

  const notices = parseBulkNotices(redactedBulkText, {
    claimantName,
    respondentName,
    claimAmountInr,
    settledAmountInr,
    summary: settlementTermsSummary,
  });

  const aggregateClaimAmountInr = notices.reduce((acc, n) => acc + n.claimAmountInr, 0);
  const aggregateSettledAmountInr = notices.reduce((acc, n) => acc + n.settledAmountInr, 0);

  const checksum = crypto
    .createHash("sha256")
    .update(`${claimantName}:${respondentName}:${aggregateClaimAmountInr}:${createdAtUtc}`)
    .digest("hex")
    .toUpperCase();
  const packetId = `ASJI-ODR-${now.getUTCFullYear()}-${checksum.slice(0, 6)}`;

  const totalSensitiveTokensRedacted =
    aadhaarRedacted + panRedacted + bankAccountsRedacted + ifscRedacted;

  const sec21InvocationNotice = `NOTICE INVOKING ONLINE DISPUTE RESOLUTION & PRE-LITIGATION MEDIATION
Statutory Basis: Mediation Act, 2023 (Sections 5, 6 & 20) & Sec. 21, Arbitration & Conciliation Act, 1996
Packet Reference: ${packetId} | SHA-256 Seal: ${checksum.slice(0, 16)}
DPDP Compliance: Aadhaar(${aadhaarRedacted}), PAN(${panRedacted}), Bank/IFSC(${bankAccountsRedacted + ifscRedacted}) masked | Auto-Purge Ceiling: ${autoPurgeAtUtc}

FROM (CLAIMANT): ${claimantName} (${claimantEmail}) [Udyam: ${claimantUdyamReg}]
TO (RESPONDENT): ${respondentName} (${respondentEmail})
DISPUTE CATEGORY: ${disputeCategory} | JURIDICAL SEAT: ${seatCity}
CONSOLIDATED CLAIMS (${notices.length}): INR ${aggregateClaimAmountInr.toLocaleString("en-IN")}

Claimant formally invites Respondent to participate in time-bound institutional ODR/Mediation overseen by ${neutralName} within 15 days under the Mediation Act, 2023, failing which this communication constitutes formal Notice invoking Arbitration under Section 21 of the Arbitration & Conciliation Act, 1996.`;

  const mediationSettlementAgreement = `DRAFT MEDIATED SETTLEMENT AGREEMENT (ALIGNED WITH THE MEDIATION ACT, 2023)
Packet Reference: ${packetId} | Integrity Digest: SHA256:${checksum.slice(0, 24)}
Statutory Framework: Sections 19, 20, 22, 27 & 28 of the Mediation Act, 2023 (Read with Sec. 30 / 74, Arbitration & Conciliation Act, 1996)

1. PARTIES & NEUTRAL MEDIATOR
- First Party (Claimant): ${claimantName} (${claimantEmail}) | Udyam ID: ${claimantUdyamReg}
- Second Party (Respondent): ${respondentName} (${respondentEmail})
- Appointed Mediator / ODR Neutral: ${neutralName}
- Seat / Place of Online Mediation: ${seatCity} (Conducted via Online Mediation per Chapter VII, Mediation Act, 2023)

2. RECITALS & CONSOLIDATED DISPUTE SCOPE (${notices.length} CLAIM NOTICE(S))
The Parties voluntarily submitted commercial disputes valued at INR ${aggregateClaimAmountInr.toLocaleString("en-IN")} to pre-litigation institutional ODR mediation. Sensitive financial/KYC identifiers (Aadhaar: ${aadhaarRedacted}, PAN: ${panRedacted}, Bank/IFSC: ${bankAccountsRedacted + ifscRedacted}) have been redacted in accordance with Section 8(5) of the Digital Personal Data Protection Act, 2023.

3. AGREED SETTLEMENT CONSIDERATION & TERMS
- Mutually Agreed Full & Final Settlement Sum: INR ${aggregateSettledAmountInr.toLocaleString("en-IN")}
- Operative Payment & Closure Covenants:
${settlementTermsSummary}

4. CONFIDENTIALITY, FINALITY & DECREE-LEVEL ENFORCEABILITY
a) Confidentiality (Sec. 22, Mediation Act, 2023): All statements, admissions, offers, and digital records prepared during this ODR mediation remain strictly confidential and inadmissible in subsequent arbitral or judicial proceedings.
b) Binding Effect & Execution (Sec. 27, Mediation Act, 2023): Upon digital or physical authentication by the Parties and Mediator under Section 19, this Mediated Settlement Agreement shall be final, binding, and enforceable in the same manner as a decree or judgment of a Civil Court (and carries Section 30/74 Arbitral Consent Award parity where arbitral proceedings had commenced).
c) Challenge Restrictions (Sec. 28, Mediation Act, 2023): Challenge lies strictly within ninety (90) days solely on limited statutory grounds of fraud, corruption, impersonation, or non-mediable subject matter.

IN WITNESS WHEREOF, authenticated electronically by First Party, Second Party, and Presiding Mediator (${neutralName}).`;

  return {
    packetId,
    sha256Checksum: checksum,
    createdAtUtc,
    autoPurgeAtUtc,
    redactionSummary: {
      aadhaarRedacted,
      panRedacted,
      bankAccountsRedacted,
      ifscRedacted,
      totalSensitiveTokensRedacted,
      dpdpComplianceBasis: "DPDP Act, 2023 Sec. 8(5) — PII Masked & 24h Ephemeral Zero-Retention",
    },
    caseSummary: {
      totalClaimsCount: notices.length,
      aggregateClaimAmountInr,
      aggregateSettledAmountInr,
      primaryClaimant: claimantName,
      primaryRespondent: respondentName,
      disputeCategory,
      seatCity,
      neutralName,
      notices,
    },
    sec21InvocationNotice,
    mediationSettlementAgreement,
  };
}
