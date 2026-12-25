/**
 * Zero-dependency OOXML (.docx) generator using standard uncompressed ZIP (STORE method 0)
 * + valid WordprocessingML XML so downloadable ADR packets open natively in Microsoft Word,
 * Google Docs, Apple Pages, and LibreOffice Writer.
 */

export interface AdrDocxSection {
  heading: string;
  lines: string[];
}

export interface AdrDocxPayload {
  title: string;
  subtitle?: string;
  referenceId?: string;
  sections: AdrDocxSection[];
  disclaimer?: string;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Standard IEEE 802.3 CRC-32 table
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipStore(entries: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const localChunks: Uint8Array[] = [];
  const centralChunks: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = encoder.encode(entry.content);
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + filename)
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); // Local header signature
    lv.setUint16(4, 20, true); // Version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // Method: 0 (STORE)
    lv.setUint16(10, 0, true); // Mod time
    lv.setUint16(12, 0x5421, true); // Mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    localChunks.push(local, dataBytes);

    // Central Directory Header (46 bytes + filename)
    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    centralChunks.push(central);
    offset += local.length + dataBytes.length;
  }

  const centralSize = centralChunks.reduce((acc, c) => acc + c.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLength = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLength);
  let cursor = 0;
  for (const c of localChunks) {
    out.set(c, cursor);
    cursor += c.length;
  }
  for (const c of centralChunks) {
    out.set(c, cursor);
    cursor += c.length;
  }
  out.set(eocd, cursor);
  return out;
}

function makeParagraphXml(
  text: string,
  options?: { bold?: boolean; sizeHalfPt?: number; color?: string; spaceAfter?: number },
): string {
  const boldXml = options?.bold ? "<w:b/>" : "";
  const sz = options?.sizeHalfPt ?? 21; // 10.5pt default
  const colorXml = options?.color
    ? `<w:color w:val="${options.color}"/>`
    : `<w:color w:val="18181B"/>`;
  const spacingAfter = options?.spaceAfter ?? 100;

  return `<w:p><w:pPr><w:spacing w:after="${spacingAfter}" w:line="276" w:lineRule="auto"/></w:pPr><w:r><w:rPr>${boldXml}<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>${colorXml}<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/></w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

export function generateAdrDocxBlob(payload: AdrDocxPayload): Blob {
  const paragraphs: string[] = [];

  paragraphs.push(
    makeParagraphXml("ASJi WEB AND LEGAL SOLUTION · ADR SUITE INSTRUMENT", {
      bold: true,
      sizeHalfPt: 18,
      color: "9A7812",
      spaceAfter: 60,
    }),
  );
  paragraphs.push(
    makeParagraphXml(payload.title, {
      bold: true,
      sizeHalfPt: 32,
      color: "0D0E11",
      spaceAfter: 80,
    }),
  );

  if (payload.subtitle) {
    paragraphs.push(
      makeParagraphXml(payload.subtitle, {
        sizeHalfPt: 20,
        color: "52525B",
        spaceAfter: 60,
      }),
    );
  }
  if (payload.referenceId) {
    paragraphs.push(
      makeParagraphXml(
        `Reference ID: ${payload.referenceId}  |  Generated UTC: ${new Date().toISOString()}`,
        {
          bold: true,
          sizeHalfPt: 18,
          color: "3F3F46",
          spaceAfter: 200,
        },
      ),
    );
  }

  for (const section of payload.sections) {
    paragraphs.push(
      makeParagraphXml(section.heading.toUpperCase(), {
        bold: true,
        sizeHalfPt: 24,
        color: "0D0E11",
        spaceAfter: 100,
      }),
    );
    for (const line of section.lines) {
      const splitLines = line.split(/\r?\n/);
      for (const sub of splitLines) {
        paragraphs.push(
          makeParagraphXml(sub || " ", {
            sizeHalfPt: 21,
            color: "18181B",
            spaceAfter: 80,
          }),
        );
      }
    }
    paragraphs.push(makeParagraphXml(" ", { sizeHalfPt: 14, spaceAfter: 120 }));
  }

  const disclaimerText =
    payload.disclaimer ||
    "ASJi ADR Suite provides deterministic document automation, pagination, and statutory research workflows. It does not constitute legal representation or formal adjudication; parties are advised to have final instruments vetted by an enrolled advocate.";

  paragraphs.push(
    makeParagraphXml("STATUTORY SAFE HARBOR & DISCLAIMER", {
      bold: true,
      sizeHalfPt: 18,
      color: "9A7812",
      spaceAfter: 60,
    }),
  );
  paragraphs.push(
    makeParagraphXml(disclaimerText, {
      sizeHalfPt: 18,
      color: "52525B",
      spaceAfter: 80,
    }),
  );

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${paragraphs.join("\n    ")}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const zipBytes = buildZipStore([
    { name: "[Content_Types].xml", content: contentTypesXml },
    { name: "_rels/.rels", content: relsXml },
    { name: "word/document.xml", content: documentXml },
  ]);

  const copy = new Uint8Array(zipBytes.byteLength);
  copy.set(zipBytes);
  return new Blob([copy.buffer], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}

export function downloadAdrDocx(payload: AdrDocxPayload, filename: string): void {
  const blob = generateAdrDocxBlob(payload);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".docx") ? filename : `${filename}.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
