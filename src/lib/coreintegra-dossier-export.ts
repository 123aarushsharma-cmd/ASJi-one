import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import { sanitizeClonedExportDom } from "@/lib/safe-url";

async function waitForImages(element: HTMLElement): Promise<void> {
  const images = element.querySelectorAll("img");
  await Promise.all(
    Array.from(images).map(async (img) => {
      if (!img.complete) {
        try {
          await img.decode();
        } catch {
          // ignore
        }
      }
    }),
  );
}

async function addWhitePageToA4Pdf(
  pdf: jsPDF,
  imgData: string,
  addNewPage: boolean,
): Promise<void> {
  const img = new Image();
  img.src = imgData;
  await new Promise((resolve, reject) => {
    img.onload = () => resolve(true);
    img.onerror = (e) => reject(e);
  });

  if (addNewPage) {
    pdf.addPage("a4", "p");
  }

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 8;
  const maxContentWidth = pageWidth - margin * 2;
  const maxContentHeight = pageHeight - margin * 2;

  pdf.setFillColor(255, 255, 255);
  pdf.rect(0, 0, pageWidth, pageHeight, "F");

  const imgAspect = img.width / img.height;
  let drawWidth = maxContentWidth;
  let drawHeight = drawWidth / imgAspect;

  if (drawHeight > maxContentHeight) {
    const scale = maxContentHeight / drawHeight;
    drawHeight = maxContentHeight;
    drawWidth = drawWidth * scale;
  }

  const xOffset = margin + (maxContentWidth - drawWidth) / 2;
  pdf.addImage(imgData, "PNG", xOffset, margin, drawWidth, drawHeight, undefined, "FAST");
}

/**
 * Exports the Admin Panel White-Body Official ASJi Web & Legal Solution
 * Multi-Page Executive Dossier directly to A4 PDF.
 */
export async function exportCoreIntegraWhiteLetterheadPdf(
  element: HTMLElement,
  domain: string = "target-domain",
): Promise<boolean> {
  if (typeof window === "undefined" || !element) return false;

  let offscreenHost: HTMLDivElement | null = null;
  try {
    const cleanDomain = domain.replace(/^https?:\/\//, "").replace(/[^a-zA-Z0-9.\-_]/g, "_");
    const filename = `ASJi_CoreIntegra_Executive_Dossier_${cleanDomain}_${Date.now().toString().slice(-6)}.pdf`;

    await waitForImages(element);

    offscreenHost = document.createElement("div");
    offscreenHost.style.position = "fixed";
    offscreenHost.style.left = "-99999px";
    offscreenHost.style.top = "0";
    offscreenHost.style.width = "794px";
    offscreenHost.style.minWidth = "794px";
    offscreenHost.style.maxWidth = "794px";
    offscreenHost.style.backgroundColor = "#FFFFFF";
    offscreenHost.style.color = "#111827";
    offscreenHost.style.zIndex = "-1";
    offscreenHost.style.pointerEvents = "none";

    const clone = element.cloneNode(true) as HTMLElement;
    clone.style.width = "794px";
    clone.style.minWidth = "794px";
    clone.style.maxWidth = "794px";
    clone.style.margin = "0";
    clone.style.padding = "0";
    clone.style.backgroundColor = "#FFFFFF";

    offscreenHost.appendChild(clone);
    document.body.appendChild(offscreenHost);

    await new Promise((r) => setTimeout(r, 90));

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });

    const pages = Array.from(clone.querySelectorAll<HTMLElement>("[data-letterhead-page]"));
    if (pages.length > 0) {
      for (let i = 0; i < pages.length; i++) {
        const pageImg = await toPng(pages[i], {
          quality: 0.98,
          pixelRatio: 2,
          backgroundColor: "#FFFFFF",
          cacheBust: true,
          fontEmbedCSS: "",
        });
        await addWhitePageToA4Pdf(pdf, pageImg, i > 0);
      }
      pdf.save(filename);
      return true;
    }

    const fullImg = await toPng(clone, {
      quality: 0.98,
      pixelRatio: 2,
      backgroundColor: "#FFFFFF",
      cacheBust: true,
      fontEmbedCSS: "",
    });
    await addWhitePageToA4Pdf(pdf, fullImg, false);
    pdf.save(filename);
    return true;
  } catch (err) {
    console.error("White letterhead PDF generation error:", err);
    printCoreIntegraWhiteLetterhead(element, domain);
    return false;
  } finally {
    if (offscreenHost && offscreenHost.parentNode) {
      offscreenHost.parentNode.removeChild(offscreenHost);
    }
  }
}

/**
 * Opens a clean white-body A4 print preview window for the official ASJi Web & Legal Solution
 * letterhead dossier (with exact colors enabled).
 */
export function printCoreIntegraWhiteLetterhead(
  element: HTMLElement,
  domain: string = "target-domain",
): void {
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

  printWin.document.write(`
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>ASJi Web &amp; Legal Solution — CoreIntegra Executive Dossier (${cleanDomain})</title>
        ${styleElements}
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');
          *, *::before, *::after {
            box-sizing: border-box;
            word-break: normal !important;
            overflow-wrap: break-word !important;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background-color: #FFFFFF !important;
            color: #111827 !important;
            font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          @page {
            size: A4 portrait;
            margin: 8mm;
          }
          .white-letterhead-shell {
            width: 794px !important;
            min-width: 794px !important;
            max-width: 794px !important;
            margin: 0 auto !important;
            background: #FFFFFF !important;
          }
          [data-letterhead-page] {
            break-after: page;
            page-break-after: always;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          [data-letterhead-page]:last-child {
            break-after: auto;
            page-break-after: auto;
          }
          @media print {
            tr, pre, footer {
              break-inside: avoid !important;
              page-break-inside: avoid !important;
            }
          }
        </style>
      </head>
      <body style="background:#FFFFFF;color:#111827;">
        <div class="white-letterhead-shell">
          ${safeClone.outerHTML}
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
