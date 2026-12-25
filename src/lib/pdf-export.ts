import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import { sanitizeClonedExportDom } from "@/lib/safe-url";

/**
 * Ensures all <img> nodes inside an element are decoded before capture or export.
 */
async function waitForImages(element: HTMLElement): Promise<void> {
  const images = element.querySelectorAll("img");
  await Promise.all(
    Array.from(images).map(async (img) => {
      if (!img.complete) {
        try {
          await img.decode();
        } catch {
          // Ignore decode errors on fallback SVGs
        }
      }
    }),
  );
}

/**
 * Converts an image source to an inline data URL so clones and standalone HTML dossiers
 * preserve logos and emblems cleanly.
 */
async function inlineImagesInClone(clone: HTMLElement, sourceRoot: HTMLElement): Promise<void> {
  const sourceImgs = Array.from(sourceRoot.querySelectorAll("img"));
  const cloneImgs = Array.from(clone.querySelectorAll("img"));

  await Promise.all(
    cloneImgs.map(async (cloneImg, idx) => {
      const srcImg = sourceImgs[idx];
      const src = srcImg?.currentSrc || srcImg?.src || cloneImg.src;
      if (!src || src.startsWith("data:")) return;
      try {
        const canvas = document.createElement("canvas");
        const w = srcImg?.naturalWidth || srcImg?.width || 128;
        const h = srcImg?.naturalHeight || srcImg?.height || 128;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (ctx && srcImg && srcImg.complete && srcImg.naturalWidth > 0) {
          ctx.drawImage(srcImg, 0, 0, w, h);
          cloneImg.setAttribute("src", canvas.toDataURL("image/png"));
        }
      } catch {
        // Leave original src if canvas tainted
      }
    }),
  );
}

const PDF_FONT_STYLESHEET_URL =
  "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap";

/**
 * Renders a captured PNG image onto an A4 jsPDF page with 10mm margins and #07090E background.
 * Scales smoothly to fit cleanly within a single A4 page when slightly tall, or slices safely
 * across pages if fallback content substantially exceeds one A4 height.
 */
async function addImageToA4Pages(pdf: jsPDF, imgData: string, addNewPage: boolean): Promise<void> {
  const img = new Image();
  img.src = imgData;
  await new Promise((resolve, reject) => {
    img.onload = () => resolve(true);
    img.onerror = (e) => reject(e);
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 10;
  const maxContentWidth = pageWidth - margin * 2; // 190mm
  const maxContentHeight = pageHeight - margin * 2; // 277mm

  const imgAspect = img.width / img.height;
  const naturalHeightMm = maxContentWidth / imgAspect;

  // Single logical dossier page or moderate height: scale cleanly to fit one A4 page
  if (naturalHeightMm <= maxContentHeight * 1.38) {
    if (addNewPage) {
      pdf.addPage("a4", "p");
    }
    pdf.setFillColor(7, 9, 14);
    pdf.rect(0, 0, pageWidth, pageHeight, "F");

    let drawWidth = maxContentWidth;
    let drawHeight = naturalHeightMm;
    if (drawHeight > maxContentHeight) {
      const scale = maxContentHeight / drawHeight;
      drawHeight = maxContentHeight;
      drawWidth = drawWidth * scale;
    }

    const xOffset = margin + (maxContentWidth - drawWidth) / 2;
    pdf.addImage(imgData, "PNG", xOffset, margin, drawWidth, drawHeight, undefined, "FAST");
    return;
  }

  // Tall fallback section: slice cleanly across multiple portrait A4 pages without distorting text
  const pxPerMm = img.width / maxContentWidth;
  const sliceHeightPx = Math.floor(maxContentHeight * pxPerMm);
  let yPx = 0;
  let pageIndex = 0;

  while (yPx < img.height) {
    const chunkHeightPx = Math.min(sliceHeightPx, img.height - yPx);
    const sliceCanvas = document.createElement("canvas");
    sliceCanvas.width = img.width;
    sliceCanvas.height = chunkHeightPx;
    const ctx = sliceCanvas.getContext("2d");

    if (ctx) {
      ctx.fillStyle = "#07090E";
      ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx.drawImage(img, 0, yPx, img.width, chunkHeightPx, 0, 0, img.width, chunkHeightPx);
    }

    if (addNewPage || pageIndex > 0) {
      pdf.addPage("a4", "p");
    }
    pdf.setFillColor(7, 9, 14);
    pdf.rect(0, 0, pageWidth, pageHeight, "F");

    const chunkHeightMm = chunkHeightPx / pxPerMm;
    pdf.addImage(
      sliceCanvas.toDataURL("image/png"),
      "PNG",
      margin,
      margin,
      maxContentWidth,
      chunkHeightMm,
      undefined,
      "FAST",
    );

    yPx += chunkHeightPx;
    pageIndex += 1;
  }
}

/**
 * Builds scoped desktop A4 stylesheet rules for the offscreen capture stage so PDF downloads
 * from mobile viewports (320px–430px) always render crisp desktop grids, balanced word wrapping,
 * and consistent Fraunces + Plus Jakarta Sans + JetBrains Mono typography.
 */
function buildOffscreenCaptureResetStyle(): HTMLStyleElement {
  const styleEl = document.createElement("style");
  styleEl.textContent = `
    [data-pdf-capture="true"],
    [data-pdf-capture="true"] *,
    [data-pdf-capture="true"] *::before,
    [data-pdf-capture="true"] *::after {
      box-sizing: border-box !important;
      word-break: normal !important;
      overflow-wrap: break-word !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    [data-pdf-capture="true"] {
      width: 794px !important;
      min-width: 794px !important;
      max-width: 794px !important;
      background-color: #07090E !important;
      color: #F3F4F6 !important;
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important;
      font-size: 13px !important;
      line-height: 1.45 !important;
    }
    [data-pdf-capture="true"] h1,
    [data-pdf-capture="true"] h2,
    [data-pdf-capture="true"] h3 {
      font-family: 'Fraunces', Georgia, serif !important;
      text-wrap: balance;
    }
    [data-pdf-capture="true"] code,
    [data-pdf-capture="true"] pre,
    [data-pdf-capture="true"] .font-mono {
      font-family: 'JetBrains Mono', ui-monospace, monospace !important;
    }
    [data-pdf-capture="true"] .sm\\:grid-cols-2,
    [data-pdf-capture="true"] .md\\:grid-cols-2,
    [data-pdf-capture="true"] .lg\\:grid-cols-2 {
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    }
    [data-pdf-capture="true"] .sm\\:grid-cols-3,
    [data-pdf-capture="true"] .md\\:grid-cols-3,
    [data-pdf-capture="true"] .lg\\:grid-cols-3 {
      grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
    }
    [data-pdf-capture="true"] .md\\:grid-cols-4,
    [data-pdf-capture="true"] .lg\\:grid-cols-4 {
      grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
    }
  `;
  return styleEl;
}

/**
 * High-density 2-to-3 page Executive Dossier PDF generator for ASJi Compliance Reports.
 * Clones into a canonical 794px A4 stage so mobile, tablet, & desktop downloads produce the
 * identical crisp institutional Deep Obsidian (#07090E) & Antique Gold (#C59B27) A4 layout.
 */
export async function downloadReportAsPdf(
  element: HTMLElement,
  domain: string = "website",
  customFilename?: string,
): Promise<boolean> {
  if (typeof window === "undefined" || !element) return false;

  let offscreenHost: HTMLDivElement | null = null;

  try {
    const cleanDomain = domain.replace(/^https?:\/\//, "").replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const filename =
      customFilename ||
      `ASJi_Executive_Audit_${cleanDomain}_${Date.now().toString().slice(-6)}.pdf`;

    await waitForImages(element);
    if (document.fonts?.ready) {
      await document.fonts.ready.catch(() => {});
    }

    // Mount an isolated canonical 794px A4 stage so all viewports
    // export the exact same crisp institutional table and grid layout.
    offscreenHost = document.createElement("div");
    offscreenHost.setAttribute("data-pdf-capture", "true");
    offscreenHost.style.position = "fixed";
    offscreenHost.style.left = "-99999px";
    offscreenHost.style.top = "0";
    offscreenHost.style.width = "794px";
    offscreenHost.style.minWidth = "794px";
    offscreenHost.style.maxWidth = "794px";
    offscreenHost.style.backgroundColor = "#07090E";
    offscreenHost.style.color = "#F3F4F6";
    offscreenHost.style.zIndex = "-1";
    offscreenHost.style.pointerEvents = "none";

    const resetStyleEl = buildOffscreenCaptureResetStyle();
    offscreenHost.appendChild(resetStyleEl);

    const clone = element.cloneNode(true) as HTMLElement;
    clone.style.width = "794px";
    clone.style.minWidth = "794px";
    clone.style.maxWidth = "794px";
    clone.style.padding = "0";
    clone.style.margin = "0";
    clone.style.backgroundColor = "#07090E";

    // Remove interactive/non-print elements while keeping canonical fixed A4 grids intact
    clone.querySelectorAll(".print\\:hidden").forEach((n) => n.remove());
    clone.querySelectorAll<HTMLElement>(".print\\:block").forEach((n) => {
      n.classList.remove("hidden");
      n.style.display = "block";
    });
    clone.querySelectorAll<HTMLElement>(".print\\:grid-cols-4").forEach((n) => {
      n.style.gridTemplateColumns = "repeat(4, minmax(0, 1fr))";
    });
    clone.querySelectorAll<HTMLElement>(".print\\:grid-cols-3").forEach((n) => {
      n.style.gridTemplateColumns = "repeat(3, minmax(0, 1fr))";
    });
    clone.querySelectorAll<HTMLElement>(".print\\:grid-cols-2").forEach((n) => {
      n.style.gridTemplateColumns = "repeat(2, minmax(0, 1fr))";
    });
    clone.querySelectorAll<HTMLElement>(".print\\:col-span-2").forEach((n) => {
      n.style.gridColumn = "span 2 / span 2";
    });
    clone.querySelectorAll<HTMLElement>(".print\\:border-l").forEach((n) => {
      n.style.borderTopWidth = "0px";
      n.style.borderLeftWidth = "1px";
      n.style.borderLeftStyle = "solid";
      n.style.borderLeftColor = "#262932";
      n.style.paddingTop = "0px";
      n.style.paddingLeft = "12px";
    });
    clone.querySelectorAll<HTMLElement>(".print\\:flex-row").forEach((n) => {
      n.style.flexDirection = "row";
      n.style.alignItems = "center";
      n.style.justifyContent = "space-between";
    });

    await inlineImagesInClone(clone, element);
    offscreenHost.appendChild(clone);
    document.body.appendChild(offscreenHost);

    // Allow layout and webfont metrics to settle before rasterization
    await new Promise((r) => setTimeout(r, 100));

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });

    // Capture logical dossier pages cleanly (2 pages free, 3 pages paid)
    const dossierPages = Array.from(clone.querySelectorAll<HTMLElement>("[data-dossier-page]"));

    if (dossierPages.length > 0) {
      for (let i = 0; i < dossierPages.length; i++) {
        const sectionEl = dossierPages[i];
        sectionEl.style.width = "794px";
        sectionEl.style.minWidth = "794px";
        sectionEl.style.maxWidth = "794px";
        const pageImgData = await toPng(sectionEl, {
          quality: 0.98,
          pixelRatio: 2,
          backgroundColor: "#07090E",
          cacheBust: true,
          fontEmbedCSS: "",
        });
        await addImageToA4Pages(pdf, pageImgData, i > 0);
      }

      pdf.save(filename);
      return true;
    }

    // Fallback single capture if no data-dossier-page attributes exist
    const imgData = await toPng(clone, {
      quality: 0.98,
      pixelRatio: 2,
      backgroundColor: "#07090E",
      cacheBust: true,
      fontEmbedCSS: "",
    });
    await addImageToA4Pages(pdf, imgData, false);
    pdf.save(filename);
    return true;
  } catch (err) {
    console.error("Direct PDF generation error:", err);
    openStandalonePrintWindow(element, domain);
    return false;
  } finally {
    if (offscreenHost && offscreenHost.parentNode) {
      offscreenHost.parentNode.removeChild(offscreenHost);
    }
  }
}

/**
 * Generates a self-contained dark & gold HTML dossier file for download.
 */
export async function downloadReportAsHtml(
  element: HTMLElement,
  domain: string = "website",
): Promise<boolean> {
  if (typeof window === "undefined" || !element) return false;

  try {
    await waitForImages(element);
    const cleanDomain = domain.replace(/^https?:\/\//, "").replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const clone = element.cloneNode(true) as HTMLElement;

    clone.querySelectorAll("[data-export-strip='true']").forEach((n) => n.remove());
    sanitizeClonedExportDom(clone);
    await inlineImagesInClone(clone, element);

    const styleRules = Array.from(document.styleSheets)
      .map((sheet) => {
        try {
          return Array.from(sheet.cssRules || [])
            .map((rule) => rule.cssText)
            .join("\n");
        } catch {
          return "";
        }
      })
      .filter(Boolean)
      .join("\n");

    const htmlDoc = `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ASJi Executive Compliance Dossier — ${cleanDomain}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="${PDF_FONT_STYLESHEET_URL}" rel="stylesheet" />
  <style>
    ${styleRules}
    html, body {
      margin: 0;
      padding: 20px 12px;
      background-color: #07090E !important;
      color: #F3F4F6 !important;
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      word-break: normal;
      overflow-wrap: break-word;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .dossier-shell {
      width: 794px !important;
      min-width: 794px !important;
      max-width: 794px !important;
      margin: 0 auto;
    }
    @media print {
      body { padding: 0; }
      @page { size: A4 portrait; margin: 10mm; }
      .dossier-page-break { break-before: page !important; page-break-before: always !important; }
      .pdf-avoid-break, tr, pre, footer { break-inside: avoid !important; page-break-inside: avoid !important; }
    }
  </style>
</head>
<body style="background-color:#07090E;color:#F3F4F6;">
  <div class="dossier-shell">
    ${clone.outerHTML}
  </div>
</body>
</html>`;

    const blob = new Blob([htmlDoc], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ASJi_Compliance_Dossier_${cleanDomain}_${Date.now().toString().slice(-6)}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch (err) {
    console.error("HTML dossier export error:", err);
    return false;
  }
}

/**
 * Opens a standalone popup print window preserving Deep Obsidian (#07090E) & Antique Gold (#C59B27)
 * across a clean 2-to-3 page A4 Executive Dossier.
 */
export function openStandalonePrintWindow(element: HTMLElement, domain: string = "website") {
  if (typeof window === "undefined" || !element) return;
  const cleanDomain = domain.replace(/^https?:\/\//, "").replace(/[^a-zA-Z0-9.\-_]/g, "_");
  const printWin = window.open("", "_blank", "width=1024,height=1050,scrollbars=yes");

  if (!printWin) {
    window.print();
    return;
  }

  const styleElements = Array.from(document.querySelectorAll("style, link[rel='stylesheet']"))
    .map((node) => node.outerHTML)
    .join("\n");

  const safeClone = element.cloneNode(true) as HTMLElement;
  sanitizeClonedExportDom(safeClone);
  const htmlContent = safeClone.outerHTML;

  printWin.document.write(`
    <!DOCTYPE html>
    <html lang="en" class="dark">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>ASJi Legal Audit Certificate - ${cleanDomain}</title>
        ${styleElements}
        <style>
          @import url('${PDF_FONT_STYLESHEET_URL}');

          *, *::before, *::after {
            box-sizing: border-box;
            word-break: normal !important;
            overflow-wrap: break-word !important;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background-color: #07090E !important;
            color: #F3F4F6 !important;
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print\\:hidden {
            display: none !important;
          }
          .print\\:block {
            display: block !important;
          }
          [data-pdf-paper="true"] header {
            display: flex !important;
            visibility: visible !important;
          }
          [data-pdf-paper="true"] footer {
            display: block !important;
            visibility: visible !important;
          }
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          .canonical-a4-canvas,
          [data-pdf-paper="true"] {
            width: 794px !important;
            min-width: 794px !important;
            max-width: 794px !important;
            margin: 0 auto !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          @media print {
            html, body {
              margin: 0 !important;
              padding: 0 !important;
              background-color: #07090E !important;
              color: #F3F4F6 !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .dossier-page-break {
              break-before: page !important;
              page-break-before: always !important;
            }
            .pdf-avoid-break, tr, pre, footer {
              break-inside: avoid !important;
              page-break-inside: avoid !important;
            }
          }
        </style>
      </head>
      <body style="background-color:#07090E;color:#F3F4F6;">
        <div style="width: 794px; min-width: 794px; max-width: 794px; margin: 0 auto; padding: 8px 0;">
          ${htmlContent}
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 350);
          };
        </script>
      </body>
    </html>
  `);
  printWin.document.close();
}
