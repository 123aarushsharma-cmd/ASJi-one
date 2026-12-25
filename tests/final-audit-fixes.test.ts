import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  isUnsafeUriAttributeValue,
  safeExternalHref,
  sanitizeClonedExportDom,
} from "../src/lib/safe-url.ts";
import { extractDocumentTextFromSandboxFile } from "../src/lib/adr-processor.server.ts";

function readSource(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

describe("Final Audit Hardening — Safe URLs, Export Sanitization & ADR Bounds", () => {
  it("safeExternalHref allows only clean http(s) URLs without embedded credentials", () => {
    assert.equal(safeExternalHref("https://example.com/law"), "https://example.com/law");
    assert.equal(safeExternalHref("http://example.org/portal"), "http://example.org/portal");

    assert.equal(safeExternalHref("javascript:alert(1)"), "#");
    assert.equal(safeExternalHref("  JaVa\tScRiPt:alert(1)"), "#");
    assert.equal(safeExternalHref("vbscript:msgbox(1)"), "#");
    assert.equal(safeExternalHref("data:text/html,<script>alert(1)</script>"), "#");
    assert.equal(safeExternalHref("file:///etc/passwd"), "#");
    assert.equal(safeExternalHref("https://admin:secret@example.com"), "#");
    assert.equal(safeExternalHref(""), "#");
    assert.equal(safeExternalHref(null), "#");
    assert.equal(safeExternalHref(`https://example.com/${"a".repeat(2050)}`), "#");
  });

  it("isUnsafeUriAttributeValue blocks executable schemes while allowing raster data URLs", () => {
    assert.equal(isUnsafeUriAttributeValue("javascript:alert(1)"), true);
    assert.equal(isUnsafeUriAttributeValue("\x01 java\nscript:alert(1)"), true);
    assert.equal(isUnsafeUriAttributeValue("vbscript:foo"), true);
    assert.equal(isUnsafeUriAttributeValue("data:text/html;base64,PHNjcmlwdD4="), true);
    assert.equal(isUnsafeUriAttributeValue("data:application/xhtml+xml,<html/>"), true);
    assert.equal(isUnsafeUriAttributeValue("data:image/svg+xml,<svg onload=alert(1)/>"), true);

    assert.equal(isUnsafeUriAttributeValue("https://asjione.com/report"), false);
    assert.equal(isUnsafeUriAttributeValue("data:image/png;base64,iVBORw0KGgo="), false);
    assert.equal(isUnsafeUriAttributeValue("#section-1"), false);
  });

  it("sanitizeClonedExportDom strips dangerous tags, event handlers, and unsafe URI attrs", () => {
    const removedNodes: string[] = [];
    const attrs = new Map<string, string>([
      ["onclick", "alert(1)"],
      ["href", "javascript:alert(1)"],
      ["src", "data:image/svg+xml,<svg/>"],
      ["action", "vbscript:run()"],
      ["formaction", "data:text/html,boom"],
      ["data-keep", "ok"],
    ]);
    const imgAttrs = new Map<string, string>([
      ["src", "data:image/png;base64,AAA="],
      ["onerror", "alert(2)"],
    ]);

    const fakeRoot = {
      querySelectorAll(selector: string) {
        if (selector === "script, iframe, object, embed") {
          return [{ remove: () => removedNodes.push("blocked-node") }];
        }
        return [
          {
            attributes: Array.from(attrs.entries()).map(([name, value]) => ({ name, value })),
            removeAttribute(name: string) {
              attrs.delete(name);
            },
          },
          {
            attributes: Array.from(imgAttrs.entries()).map(([name, value]) => ({ name, value })),
            removeAttribute(name: string) {
              imgAttrs.delete(name);
            },
          },
        ];
      },
    } as unknown as HTMLElement;

    sanitizeClonedExportDom(fakeRoot);

    assert.deepEqual(removedNodes, ["blocked-node"]);
    assert.equal(attrs.has("onclick"), false);
    assert.equal(attrs.has("href"), false);
    assert.equal(attrs.has("src"), false);
    assert.equal(attrs.has("action"), false);
    assert.equal(attrs.has("formaction"), false);
    assert.equal(attrs.get("data-keep"), "ok");
    assert.equal(imgAttrs.has("onerror"), false);
    assert.equal(imgAttrs.get("src"), "data:image/png;base64,AAA=");
  });

  it("routes all dynamic external portal/citation links through safeExternalHref", () => {
    assert.match(
      readSource("src/components/GroundedSearchCard.tsx"),
      /href=\{safeExternalHref\(src\.uri\)\}/,
    );
    assert.match(
      readSource("src/components/WorldLawsAtlas.tsx"),
      /href=\{safeExternalHref\(activeLaw\.officialPortal\)\}/,
    );
    assert.match(
      readSource("src/routes/admin.tsx"),
      /href=\{safeExternalHref\(law\.officialPortal\)\}/,
    );
  });

  it("export and print helpers use sanitizeClonedExportDom", () => {
    const pdfExport = readSource("src/lib/pdf-export.ts");
    const coreIntegraExport = readSource("src/lib/coreintegra-dossier-export.ts");
    assert.equal((pdfExport.match(/sanitizeClonedExportDom\(/g) || []).length, 2);
    assert.match(coreIntegraExport, /sanitizeClonedExportDom\(safeClone\)/);
  });

  it("ADR processor enforces text, line, and page extraction bounds", async () => {
    const src = readSource("src/lib/adr-processor.server.ts");
    assert.match(src, /MAX_DATE_SCAN_LINES\s*=\s*600/);
    assert.match(src, /MAX_DATE_SCAN_LINE_LEN\s*=\s*500/);
    assert.match(src, /MAX_EXTRACTED_PAGES\s*=\s*100/);
    assert.match(src, /MAX_EXTRACTED_TEXT_CHARS\s*=\s*500_000/);

    const oversized = Buffer.from("A".repeat(700_000), "utf-8");
    const extracted = await extractDocumentTextFromSandboxFile({
      originalName: "large-filing.txt",
      buffer: oversized,
    });
    assert.equal(extracted.fullText.length, 500_000);
    assert.equal(extracted.pages.length, 1);
  });
});
