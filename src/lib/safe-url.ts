const UNSAFE_URI_PREFIXES = [
  "javascript:",
  "vbscript:",
  "data:text/html",
  "data:application/xhtml+xml",
  "data:image/svg+xml",
];

const URI_BEARING_ATTRS = new Set([
  "href",
  "src",
  "xlink:href",
  "action",
  "formaction",
  "data",
  "poster",
]);

function normalizeForSchemeCheck(value: string): string {
  // Strip ASCII control characters and whitespace that browsers ignore before URI schemes.
  let cleaned = "";
  for (let i = 0; i < value.length && cleaned.length < 64; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x20 || code === 0x7f) continue;
    cleaned += value[i];
  }
  return cleaned.toLowerCase();
}

/**
 * Allows only clean http(s) external links without embedded credentials.
 * Returns "#" for unsafe schemes (javascript:, vbscript:, data:, file:, etc.) or invalid URLs.
 */
export function safeExternalHref(raw?: string | null): string {
  if (typeof raw !== "string") return "#";
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return "#";

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "#";
    }
    if (parsed.username || parsed.password) {
      return "#";
    }
    return parsed.toString();
  } catch {
    return "#";
  }
}

/**
 * Returns true if an attribute URI value uses an executable or scriptable scheme.
 * Safe raster image data URLs (PNG, JPEG, WebP, GIF) remain permitted for inlined assets.
 */
export function isUnsafeUriAttributeValue(raw: string): boolean {
  const normalized = normalizeForSchemeCheck(raw);
  return UNSAFE_URI_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

/**
 * Removes executable elements, inline event handlers, and unsafe URI schemes from a cloned DOM
 * before exporting or printing standalone HTML.
 */
export function sanitizeClonedExportDom(root: HTMLElement): void {
  root.querySelectorAll("script, iframe, object, embed").forEach((node) => node.remove());
  root.querySelectorAll("*").forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const lowerName = attr.name.toLowerCase();
      if (lowerName.startsWith("on")) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (URI_BEARING_ATTRS.has(lowerName) && isUnsafeUriAttributeValue(attr.value)) {
        el.removeAttribute(attr.name);
      }
    }
  });
}
