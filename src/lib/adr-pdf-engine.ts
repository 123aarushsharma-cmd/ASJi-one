import { PDFArray, PDFDocument, PDFName, PDFPage, StandardFonts, rgb } from "pdf-lib";
import type {
  ArbitrationBundleResult,
  DisputeClauseScanResult,
  OdrIntakeInput,
  OdrSettlementPacket,
} from "./adr-engine";

// ============================================================================
// CLIENT-SIDE LOCAL BROWSER PDF ENGINE (ARBITRATION ACT SEC. 42A ZERO UPLOAD)
// Real pdf-lib Bates stamping (CLM-001), hyperlinked index & crisp A4 exports
// ============================================================================

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN_X = 44;

const INK_DARK = rgb(0.06, 0.07, 0.09);
const INK_SLATE = rgb(0.24, 0.27, 0.32);
const INK_MUTED = rgb(0.45, 0.48, 0.54);
const GOLD_ACCENT = rgb(0.75, 0.58, 0.14);
const BORDER_LIGHT = rgb(0.84, 0.86, 0.89);
const ROW_TINT = rgb(0.965, 0.968, 0.975);
const HEADER_BG = rgb(0.08, 0.09, 0.12);

export function toPdfSafeAscii(input: string, maxLen = 600): string {
  const cleaned = input
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2192/g, "->")
    .replace(/\u20B9/g, "INR ")
    .replace(/\u00B7/g, "|")
    .replace(/[^\x20-\xFF]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > maxLen ? `${cleaned.slice(0, maxLen - 3)}...` : cleaned;
}

function wrapTextLines(
  text: string,
  font: Awaited<ReturnType<PDFDocument["embedFont"]>>,
  fontSize: number,
  maxWidth: number,
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const safePara = toPdfSafeAscii(para, 4000);
    if (!safePara) {
      lines.push("");
      continue;
    }
    const words = safePara.split(" ");
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function attachGoToAnnotation(
  doc: PDFDocument,
  sourcePage: PDFPage,
  targetPage: PDFPage,
  rect: [number, number, number, number],
) {
  const destArray = doc.context.obj([targetPage.ref, PDFName.of("Fit")]);
  const actionDict = doc.context.obj({
    Type: PDFName.of("Action"),
    S: PDFName.of("GoTo"),
    D: destArray,
  });
  const linkAnnotation = doc.context.obj({
    Type: PDFName.of("Annot"),
    Subtype: PDFName.of("Link"),
    Rect: rect,
    Border: [0, 0, 0],
    A: actionDict,
  });
  const annotsKey = PDFName.of("Annots");
  const existing = sourcePage.node.get(annotsKey);
  if (existing instanceof PDFArray) {
    existing.push(linkAnnotation);
  } else {
    sourcePage.node.set(annotsKey, doc.context.obj([linkAnnotation]));
  }
}

function drawA4HeaderBand(
  page: PDFPage,
  title: string,
  subtitle: string,
  refLabel: string,
  fontBold: Awaited<ReturnType<PDFDocument["embedFont"]>>,
  fontReg: Awaited<ReturnType<PDFDocument["embedFont"]>>,
) {
  page.drawRectangle({
    x: 0,
    y: A4_HEIGHT - 86,
    width: A4_WIDTH,
    height: 86,
    color: HEADER_BG,
  });
  page.drawRectangle({
    x: 0,
    y: A4_HEIGHT - 88,
    width: A4_WIDTH,
    height: 2,
    color: GOLD_ACCENT,
  });
  page.drawText("ASJi WEB AND LEGAL SOLUTION  |  CLIENT-SIDE ADR SUITE (SEC. 42A LOCAL)", {
    x: MARGIN_X,
    y: A4_HEIGHT - 28,
    size: 8,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  page.drawText(toPdfSafeAscii(title, 74), {
    x: MARGIN_X,
    y: A4_HEIGHT - 50,
    size: 14,
    font: fontBold,
    color: rgb(0.98, 0.97, 0.96),
  });
  page.drawText(toPdfSafeAscii(`${subtitle}  |  Ref: ${refLabel}`, 96), {
    x: MARGIN_X,
    y: A4_HEIGHT - 68,
    size: 8.5,
    font: fontReg,
    color: rgb(0.75, 0.78, 0.83),
  });
}

function drawA4PageFooter(
  page: PDFPage,
  batesCode: string,
  pageNumber: number,
  totalPages: number,
  exhibitTag: string,
  fontBold: Awaited<ReturnType<PDFDocument["embedFont"]>>,
  fontReg: Awaited<ReturnType<PDFDocument["embedFont"]>>,
) {
  const { width } = page.getSize();
  page.drawRectangle({
    x: 0,
    y: 0,
    width,
    height: 26,
    color: rgb(0.98, 0.98, 0.99),
    opacity: 0.92,
  });
  page.drawLine({
    start: { x: 24, y: 26 },
    end: { x: width - 24, y: 26 },
    thickness: 0.6,
    color: BORDER_LIGHT,
  });
  page.drawText(toPdfSafeAscii(`${batesCode}  |  ${exhibitTag}`, 64), {
    x: 28,
    y: 9,
    size: 8,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  const rightText = `Page ${pageNumber} of ${totalPages}  |  Processed Locally (Sec. 42A)`;
  const rightW = fontReg.widthOfTextAtSize(rightText, 8);
  page.drawText(rightText, {
    x: width - 28 - rightW,
    y: 9,
    size: 8,
    font: fontReg,
    color: INK_MUTED,
  });
}

function detectDateIsoFromFilenameOrText(name: string, fallback: string): string {
  const iso = name.match(/\b(20\d{2})[-_.](\d{2})[-_.](\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  return fallback;
}

export interface ClientCompiledBundleResult {
  bundleRefId: string;
  totalPages: number;
  batesRange: string;
  mergedPdfBytes: Uint8Array;
  exhibitRows: Array<{
    exhibitTag: string;
    title: string;
    dateIso: string;
    batesRange: string;
    pageRange: string;
    pageCount: number;
    startPage: number;
  }>;
  compiledAtUtc: string;
}

export async function compileClientAdrBundlePdf(opts: {
  caseTitle: string;
  seatJurisdiction: string;
  pleadingsCompletedIso: string;
  orderMode: "chronological" | "custom";
  bundleModel: ArbitrationBundleResult;
  uploadedFiles: File[];
}): Promise<ClientCompiledBundleResult> {
  const outDoc = await PDFDocument.create();
  const fontBold = await outDoc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await outDoc.embedFont(StandardFonts.Helvetica);

  outDoc.setTitle(`${opts.caseTitle || "Arbitration E-Bundle"} — ASJi ADR Suite`);
  outDoc.setProducer("ASJi Web and Legal Solution — Client-Side Sec. 42A PDF Engine");

  const coverPage = outDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  const indexPage = outDoc.addPage([A4_WIDTH, A4_HEIGHT]);

  const exhibitItems: Array<{
    exhibitTag: string;
    title: string;
    dateIso: string;
    sourceFile?: File;
    summaryText?: string;
    copiedPages: PDFPage[];
    startPage: number;
    endPage: number;
    startBates: string;
    endBates: string;
  }> = [];

  if (opts.uploadedFiles.length > 0) {
    const staged = opts.uploadedFiles.map((file, idx) => ({
      file,
      originalIndex: idx,
      dateIso: detectDateIsoFromFilenameOrText(
        file.name,
        opts.bundleModel.documents[idx]?.dateIso ?? opts.pleadingsCompletedIso,
      ),
      title: file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " "),
    }));

    const ordered =
      opts.orderMode === "chronological"
        ? [...staged].sort((a, b) => a.dateIso.localeCompare(b.dateIso))
        : staged;

    for (let i = 0; i < ordered.length; i++) {
      const item = ordered[i];
      const tag = `EXH-${String(i + 1).padStart(2, "0")}`;
      const ab = await item.file.arrayBuffer();
      const srcPdf = await PDFDocument.load(ab, { ignoreEncryption: true });
      const copied = await outDoc.copyPages(srcPdf, srcPdf.getPageIndices());
      for (const p of copied) {
        outDoc.addPage(p);
      }
      exhibitItems.push({
        exhibitTag: tag,
        title: item.title,
        dateIso: item.dateIso,
        sourceFile: item.file,
        copiedPages: copied,
        startPage: 0,
        endPage: 0,
        startBates: "",
        endBates: "",
      });
    }
  } else {
    const docs =
      opts.orderMode === "chronological"
        ? [...opts.bundleModel.documents].sort((a, b) => a.dateIso.localeCompare(b.dateIso))
        : opts.bundleModel.documents;

    for (let i = 0; i < docs.length; i++) {
      const docRow = docs[i];
      const p = outDoc.addPage([A4_WIDTH, A4_HEIGHT]);
      drawA4HeaderBand(
        p,
        `Exhibit ${docRow.tabCode}: ${docRow.title}`,
        docRow.volume,
        opts.bundleModel.bundleRefId,
        fontBold,
        fontReg,
      );

      let y = A4_HEIGHT - 126;
      const metaRows = [
        ["Document Tag", docRow.tabCode],
        ["Instrument Date", docRow.dateIso],
        ["Volume Classification", docRow.volume],
        ["Filed / Party Role", docRow.partyRole],
        ["Statutory Reference", docRow.statutoryTag],
      ];
      for (const [label, val] of metaRows) {
        p.drawRectangle({
          x: MARGIN_X,
          y: y - 6,
          width: A4_WIDTH - MARGIN_X * 2,
          height: 22,
          color: ROW_TINT,
          borderColor: BORDER_LIGHT,
          borderWidth: 0.5,
        });
        p.drawText(label, {
          x: MARGIN_X + 10,
          y: y + 1,
          size: 9,
          font: fontBold,
          color: INK_SLATE,
        });
        p.drawText(toPdfSafeAscii(val, 72), {
          x: MARGIN_X + 170,
          y: y + 1,
          size: 9,
          font: fontReg,
          color: INK_DARK,
        });
        y -= 26;
      }

      y -= 16;
      p.drawText("Abstract / Evidentiary Summary", {
        x: MARGIN_X,
        y,
        size: 10.5,
        font: fontBold,
        color: GOLD_ACCENT,
      });
      y -= 18;
      const summaryLines = wrapTextLines(docRow.summary, fontReg, 10, A4_WIDTH - MARGIN_X * 2);
      for (const line of summaryLines) {
        p.drawText(line, { x: MARGIN_X, y, size: 10, font: fontReg, color: INK_DARK });
        y -= 15;
      }

      exhibitItems.push({
        exhibitTag: docRow.tabCode,
        title: docRow.title,
        dateIso: docRow.dateIso,
        summaryText: docRow.summary,
        copiedPages: [p],
        startPage: 0,
        endPage: 0,
        startBates: "",
        endBates: "",
      });
    }
  }

  // Stamp sequential Bates numbers (CLM-001, CLM-002, ...) on all pages
  const allPages = outDoc.getPages();
  const totalPages = allPages.length;
  const batesForIndex = (zeroIdx: number) => `CLM-${String(zeroIdx + 1).padStart(3, "0")}`;

  // Assign page indices to exhibits
  let cursorPage = 2; // 0 = cover, 1 = index
  for (const item of exhibitItems) {
    const startZero = cursorPage;
    const endZero = cursorPage + item.copiedPages.length - 1;
    item.startPage = startZero + 1;
    item.endPage = endZero + 1;
    item.startBates = batesForIndex(startZero);
    item.endBates = batesForIndex(endZero);
    cursorPage += item.copiedPages.length;
  }

  // Render Cover Page
  drawA4HeaderBand(
    coverPage,
    opts.caseTitle || "Commercial Arbitration E-Bundle",
    opts.seatJurisdiction,
    opts.bundleModel.bundleRefId,
    fontBold,
    fontReg,
  );
  let cy = A4_HEIGHT - 130;
  coverPage.drawText("SECTION 29A & SECTION 34 STATUTORY TIMELINE SCHEDULE", {
    x: MARGIN_X,
    y: cy,
    size: 10,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  cy -= 20;
  const deadlines: Array<[string, string]> = [
    ["Sec. 23(4) Pleadings Completion Date", opts.bundleModel.pleadingsCompletedIso],
    ["Sec. 29A(1) 12-Month Award Deadline", opts.bundleModel.awardDeadline12MoIso],
    ["Sec. 29A(3) Extended 18-Month Consent Ceiling", opts.bundleModel.extendedDeadline18MoIso],
    ["Remaining Window (Days to 12-Month Award)", `${opts.bundleModel.daysRemaining12Mo} days`],
    [
      "Total Bates Pages / Exhibits Compiled",
      `${totalPages} pages · ${exhibitItems.length} exhibits`,
    ],
  ];
  for (const [k, v] of deadlines) {
    coverPage.drawRectangle({
      x: MARGIN_X,
      y: cy - 6,
      width: A4_WIDTH - MARGIN_X * 2,
      height: 22,
      color: ROW_TINT,
      borderColor: BORDER_LIGHT,
      borderWidth: 0.5,
    });
    coverPage.drawText(k, {
      x: MARGIN_X + 10,
      y: cy + 1,
      size: 9,
      font: fontBold,
      color: INK_SLATE,
    });
    coverPage.drawText(toPdfSafeAscii(v, 54), {
      x: MARGIN_X + 275,
      y: cy + 1,
      size: 9,
      font: fontReg,
      color: INK_DARK,
    });
    cy -= 26;
  }

  cy -= 18;
  coverPage.drawText("CHRONOLOGICAL LIST OF DATES", {
    x: MARGIN_X,
    y: cy,
    size: 10,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  cy -= 18;
  for (const evt of opts.bundleModel.chronology.slice(0, 14)) {
    if (cy < 72) break;
    coverPage.drawText(`${evt.dateIso}  |  ${evt.sourceTab}`, {
      x: MARGIN_X,
      y: cy,
      size: 8.5,
      font: fontBold,
      color: INK_SLATE,
    });
    cy -= 12;
    const evtLines = wrapTextLines(evt.eventTitle, fontReg, 8.5, A4_WIDTH - MARGIN_X * 2);
    for (const l of evtLines.slice(0, 2)) {
      coverPage.drawText(l, { x: MARGIN_X + 12, y: cy, size: 8.5, font: fontReg, color: INK_DARK });
      cy -= 11;
    }
    cy -= 4;
  }

  // Render Hyperlinked Master Index Page (Page 2)
  drawA4HeaderBand(
    indexPage,
    "Hyperlinked Master Exhibit Index (Bates Paginated)",
    "Click any exhibit row in PDF viewer to jump directly to its stamped start page",
    opts.bundleModel.bundleRefId,
    fontBold,
    fontReg,
  );
  let iy = A4_HEIGHT - 120;
  indexPage.drawRectangle({
    x: MARGIN_X,
    y: iy - 5,
    width: A4_WIDTH - MARGIN_X * 2,
    height: 20,
    color: HEADER_BG,
  });
  indexPage.drawText("EXH TAG", {
    x: MARGIN_X + 8,
    y: iy + 1,
    size: 8,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  indexPage.drawText("DATE", {
    x: MARGIN_X + 74,
    y: iy + 1,
    size: 8,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  indexPage.drawText("DOCUMENT TITLE (CLICKABLE LINK)", {
    x: MARGIN_X + 144,
    y: iy + 1,
    size: 8,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  indexPage.drawText("BATES / PAGE", {
    x: A4_WIDTH - MARGIN_X - 88,
    y: iy + 1,
    size: 8,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  iy -= 24;

  for (const item of exhibitItems) {
    if (iy < 64) break;
    const rowRect: [number, number, number, number] = [
      MARGIN_X,
      iy - 5,
      A4_WIDTH - MARGIN_X,
      iy + 15,
    ];
    indexPage.drawRectangle({
      x: MARGIN_X,
      y: iy - 5,
      width: A4_WIDTH - MARGIN_X * 2,
      height: 20,
      color: ROW_TINT,
      borderColor: BORDER_LIGHT,
      borderWidth: 0.5,
    });
    indexPage.drawText(item.exhibitTag, {
      x: MARGIN_X + 8,
      y: iy + 1,
      size: 8,
      font: fontBold,
      color: GOLD_ACCENT,
    });
    indexPage.drawText(item.dateIso, {
      x: MARGIN_X + 74,
      y: iy + 1,
      size: 8,
      font: fontReg,
      color: INK_MUTED,
    });
    indexPage.drawText(toPdfSafeAscii(item.title, 42), {
      x: MARGIN_X + 144,
      y: iy + 1,
      size: 8,
      font: fontBold,
      color: INK_DARK,
    });
    const batesSpan =
      item.startBates === item.endBates
        ? `${item.startBates} (p.${item.startPage})`
        : `${item.startBates}-${item.endBates}`;
    indexPage.drawText(batesSpan, {
      x: A4_WIDTH - MARGIN_X - 88,
      y: iy + 1,
      size: 7.5,
      font: fontBold,
      color: INK_SLATE,
    });
    if (item.copiedPages[0]) {
      attachGoToAnnotation(outDoc, indexPage, item.copiedPages[0], rowRect);
    }
    iy -= 23;
  }

  // Stamp footer + Bates onto every page
  drawA4PageFooter(
    coverPage,
    batesForIndex(0),
    1,
    totalPages,
    "COVER & CHRONOLOGY",
    fontBold,
    fontReg,
  );
  drawA4PageFooter(indexPage, batesForIndex(1), 2, totalPages, "MASTER INDEX", fontBold, fontReg);

  let pIdx = 2;
  for (const item of exhibitItems) {
    for (const pg of item.copiedPages) {
      drawA4PageFooter(
        pg,
        batesForIndex(pIdx),
        pIdx + 1,
        totalPages,
        item.exhibitTag,
        fontBold,
        fontReg,
      );
      pIdx++;
    }
  }

  const mergedPdfBytes = await outDoc.save();
  return {
    bundleRefId: opts.bundleModel.bundleRefId,
    totalPages,
    batesRange: `${batesForIndex(0)} to ${batesForIndex(totalPages - 1)}`,
    mergedPdfBytes,
    exhibitRows: exhibitItems.map((it) => ({
      exhibitTag: it.exhibitTag,
      title: it.title,
      dateIso: it.dateIso,
      batesRange:
        it.startBates === it.endBates ? it.startBates : `${it.startBates} – ${it.endBates}`,
      pageRange:
        it.startPage === it.endPage ? `p. ${it.startPage}` : `pp. ${it.startPage}–${it.endPage}`,
      pageCount: it.copiedPages.length,
      startPage: it.startPage,
    })),
    compiledAtUtc: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
  };
}

export async function exportClauseAuditReportPdf(opts: {
  matterRef: string;
  scanResult: DisputeClauseScanResult;
  disclaimer: string;
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);

  let page = doc.addPage([A4_WIDTH, A4_HEIGHT]);
  drawA4HeaderBand(
    page,
    "Dispute-Clause & MSMED Recovery Audit Report",
    `6-Statute Readiness Score: ${opts.scanResult.readinessScore}/100`,
    opts.matterRef,
    fontBold,
    fontReg,
  );

  let y = A4_HEIGHT - 116;
  const ensureSpace = (needed: number) => {
    if (y - needed < 56) {
      page = doc.addPage([A4_WIDTH, A4_HEIGHT]);
      y = A4_HEIGHT - 54;
    }
  };

  page.drawText("DETERMINISTIC 6-STATUTE VALIDATION FINDINGS", {
    x: MARGIN_X,
    y,
    size: 10,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  y -= 18;

  for (const f of opts.scanResult.findings) {
    ensureSpace(64);
    page.drawRectangle({
      x: MARGIN_X,
      y: y - 4,
      width: A4_WIDTH - MARGIN_X * 2,
      height: 16,
      color: ROW_TINT,
    });
    page.drawText(toPdfSafeAscii(`[${f.severity}] ${f.title} (${f.statutoryRef})`, 84), {
      x: MARGIN_X + 6,
      y: y,
      size: 8.5,
      font: fontBold,
      color: INK_DARK,
    });
    y -= 18;
    for (const l of wrapTextLines(
      `${f.observation} | Remedy: ${f.remedy}`,
      fontReg,
      8.5,
      A4_WIDTH - MARGIN_X * 2 - 12,
    )) {
      ensureSpace(14);
      page.drawText(l, { x: MARGIN_X + 8, y, size: 8.5, font: fontReg, color: INK_SLATE });
      y -= 12;
    }
    y -= 8;
  }

  ensureSpace(90);
  page.drawText("MSMED ACT SEC. 15–16 INTEREST COMPUTATION (3x RBI BANK RATE)", {
    x: MARGIN_X,
    y,
    size: 10,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  y -= 16;
  const m = opts.scanResult.msmeInterest;
  const mLines = [
    `Principal Unpaid Invoice Amount: INR ${m.principalInr.toLocaleString("en-IN")}`,
    `RBI Bank Rate: ${m.rbiBankRatePct}% p.a.  |  Statutory Rate (3x): ${m.effectiveAnnualRatePct}% p.a.`,
    `Chargeable Delay Days (after 45-day ceiling): ${m.chargeableDelayDays} days`,
    `Accrued Compound Interest (Sec. 16): INR ${m.accruedCompoundInterestInr.toLocaleString("en-IN")}`,
    `Total Recoverable Claim: INR ${m.totalRecoverableInr.toLocaleString("en-IN")}`,
  ];
  for (const ml of mLines) {
    ensureSpace(14);
    page.drawText(ml, { x: MARGIN_X + 6, y, size: 9, font: fontReg, color: INK_DARK });
    y -= 14;
  }

  y -= 10;
  ensureSpace(40);
  page.drawText("REPAIRED TIERED DISPUTE RESOLUTION CLAUSE", {
    x: MARGIN_X,
    y,
    size: 10,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  y -= 16;
  for (const cl of wrapTextLines(
    opts.scanResult.repairedModelClause,
    fontReg,
    8.5,
    A4_WIDTH - MARGIN_X * 2,
  )) {
    ensureSpace(13);
    page.drawText(cl, { x: MARGIN_X, y, size: 8.5, font: fontReg, color: INK_DARK });
    y -= 12;
  }

  y -= 10;
  ensureSpace(40);
  page.drawText("MSEFC / SAMADHAAN RECOVERY DEMAND BRIEF", {
    x: MARGIN_X,
    y,
    size: 10,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  y -= 16;
  for (const ml of wrapTextLines(
    opts.scanResult.msefcSummaryNotice,
    fontReg,
    8.5,
    A4_WIDTH - MARGIN_X * 2,
  )) {
    ensureSpace(13);
    page.drawText(ml, { x: MARGIN_X, y, size: 8.5, font: fontReg, color: INK_DARK });
    y -= 12;
  }

  y -= 12;
  ensureSpace(34);
  for (const dl of wrapTextLines(
    `Statutory Note: ${opts.disclaimer}`,
    fontReg,
    7.5,
    A4_WIDTH - MARGIN_X * 2,
  )) {
    ensureSpace(11);
    page.drawText(dl, { x: MARGIN_X, y, size: 7.5, font: fontReg, color: INK_MUTED });
    y -= 10;
  }

  const pages = doc.getPages();
  pages.forEach((pg, idx) =>
    drawA4PageFooter(
      pg,
      `AUD-${String(idx + 1).padStart(3, "0")}`,
      idx + 1,
      pages.length,
      "CLAUSE AUDIT",
      fontBold,
      fontReg,
    ),
  );

  return doc.save();
}

export async function exportOdrSettlementPacketPdf(opts: {
  intake: OdrIntakeInput;
  packet: OdrSettlementPacket;
  redactionCounts: { aadhaar: number; pan: number; bankOrIfsc: number };
  sec21Notice: string;
  mediationAgreement: string;
  disclaimer: string;
}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);

  let page = doc.addPage([A4_WIDTH, A4_HEIGHT]);
  drawA4HeaderBand(
    page,
    "ODR Intake & Mediation Act 2023 Settlement Packet",
    `${opts.intake.claimantName} v. ${opts.intake.respondentName}`,
    opts.packet.packetId,
    fontBold,
    fontReg,
  );

  let y = A4_HEIGHT - 116;
  const ensureSpace = (needed: number) => {
    if (y - needed < 56) {
      page = doc.addPage([A4_WIDTH, A4_HEIGHT]);
      y = A4_HEIGHT - 54;
    }
  };

  page.drawText("DPDP ACT SEC. 8(5) REDACTION & CASE SUMMARY", {
    x: MARGIN_X,
    y,
    size: 10,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  y -= 16;
  const summaryLines = [
    `Claimant: ${opts.intake.claimantName} (${opts.intake.claimantUdyamReg || "N/A"})`,
    `Respondent: ${opts.intake.respondentName}`,
    `Claim Amount: INR ${opts.intake.claimAmountInr.toLocaleString("en-IN")}  |  Settled Amount: INR ${opts.intake.settledAmountInr.toLocaleString("en-IN")}`,
    `DPDP PII Redactions Applied Locally: Aadhaar (${opts.redactionCounts.aadhaar}), PAN (${opts.redactionCounts.pan}), Bank/IFSC (${opts.redactionCounts.bankOrIfsc})`,
  ];
  for (const s of summaryLines) {
    page.drawText(toPdfSafeAscii(s, 96), {
      x: MARGIN_X,
      y,
      size: 8.5,
      font: fontReg,
      color: INK_DARK,
    });
    y -= 14;
  }

  y -= 10;
  ensureSpace(36);
  page.drawText("SECTION 21 INVOCATION & ODR INTAKE NOTICE", {
    x: MARGIN_X,
    y,
    size: 10,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  y -= 15;
  for (const line of wrapTextLines(opts.sec21Notice, fontReg, 8.5, A4_WIDTH - MARGIN_X * 2)) {
    ensureSpace(13);
    page.drawText(line, { x: MARGIN_X, y, size: 8.5, font: fontReg, color: INK_DARK });
    y -= 12;
  }

  y -= 10;
  ensureSpace(36);
  page.drawText("DRAFT MEDIATED SETTLEMENT AGREEMENT (MEDIATION ACT, 2023)", {
    x: MARGIN_X,
    y,
    size: 10,
    font: fontBold,
    color: GOLD_ACCENT,
  });
  y -= 15;
  for (const line of wrapTextLines(
    opts.mediationAgreement,
    fontReg,
    8.5,
    A4_WIDTH - MARGIN_X * 2,
  )) {
    ensureSpace(13);
    page.drawText(line, { x: MARGIN_X, y, size: 8.5, font: fontReg, color: INK_DARK });
    y -= 12;
  }

  y -= 12;
  ensureSpace(32);
  for (const dl of wrapTextLines(
    `Statutory Note: ${opts.disclaimer}`,
    fontReg,
    7.5,
    A4_WIDTH - MARGIN_X * 2,
  )) {
    ensureSpace(11);
    page.drawText(dl, { x: MARGIN_X, y, size: 7.5, font: fontReg, color: INK_MUTED });
    y -= 10;
  }

  const pages = doc.getPages();
  pages.forEach((pg, idx) =>
    drawA4PageFooter(
      pg,
      `ODR-${String(idx + 1).padStart(3, "0")}`,
      idx + 1,
      pages.length,
      "ODR PACKET",
      fontBold,
      fontReg,
    ),
  );

  return doc.save();
}

export function triggerUint8PdfDownload(bytes: Uint8Array, filename: string) {
  const safeCopy = new Uint8Array(bytes.length);
  safeCopy.set(bytes);
  const blob = new Blob([safeCopy], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
