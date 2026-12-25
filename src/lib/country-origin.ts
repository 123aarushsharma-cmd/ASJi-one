export type LocationInfo = {
  countryName: string;
  flag: string;
  jurisdictionCode: string;
  provider?: string;
  source?: string;
};

export function detectServerLocation(
  domain: string,
  techList?: string[],
  headers?: Record<string, string>,
): LocationInfo {
  return detectDomainOriginCountry(domain);
}

export function detectBusinessLocation(
  domain: string,
  reportOrigin?: string,
  html?: string,
): LocationInfo {
  return detectDomainOriginCountry(domain, reportOrigin);
}

function extractNormalizedHostname(domainOrUrl: string): string {
  const trimmed = domainOrUrl.trim();
  if (!trimmed) return "";

  const hasExplicitScheme =
    trimmed.includes("://") || /^(?:javascript|data|vbscript|file|mailto|tel):/i.test(trimmed);
  const candidate = hasExplicitScheme ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "";
    }
    return parsed.hostname.toLowerCase().replace(/\.+$/, "");
  } catch {
    return "";
  }
}

function hasHostSuffix(hostname: string, suffix: string): boolean {
  if (!hostname) return false;
  const cleanSuffix = suffix.toLowerCase().replace(/^\.+/, "");
  return hostname === cleanSuffix || hostname.endsWith(`.${cleanSuffix}`);
}

function hasAnyHostSuffix(hostname: string, suffixes: readonly string[]): boolean {
  return suffixes.some((suffix) => hasHostSuffix(hostname, suffix));
}

/**
 * Detects origin registered country from TLD, domain string, or report metadata.
 */
export function detectDomainOriginCountry(
  domain: string,
  reportOrigin?: string,
): {
  countryName: string;
  flag: string;
  jurisdictionCode: string;
} {
  const hostname = extractNormalizedHostname(domain);

  if (reportOrigin && reportOrigin.trim().length > 1 && !/unknown|global/i.test(reportOrigin)) {
    const ro = reportOrigin.toLowerCase();
    if (ro.includes("india") || ro.includes("bharat"))
      return { countryName: "India", flag: "[IN]", jurisdictionCode: "IN" };
    if (ro.includes("emirates") || ro.includes("uae") || ro.includes("dubai"))
      return { countryName: "United Arab Emirates", flag: "[AE]", jurisdictionCode: "AE" };
    if (ro.includes("saudi") || ro.includes("ksa"))
      return { countryName: "Saudi Arabia", flag: "[SA]", jurisdictionCode: "SA" };
    if (ro.includes("singapore"))
      return { countryName: "Singapore", flag: "[SG]", jurisdictionCode: "SG" };
    if (ro.includes("united kingdom") || ro.includes("uk") || ro.includes("britain"))
      return { countryName: "United Kingdom", flag: "[UK]", jurisdictionCode: "GB" };
    if (ro.includes("europe") || ro.includes("germany") || ro.includes("france"))
      return { countryName: "European Union", flag: "[EU]", jurisdictionCode: "EU" };
    if (ro.includes("united states") || ro.includes("usa") || ro.includes("us"))
      return { countryName: "United States", flag: "[US]", jurisdictionCode: "US" };
    if (ro.includes("nigeria") || ro.includes("lagos") || ro.includes("abuja"))
      return { countryName: "Nigeria", flag: "[NG]", jurisdictionCode: "NG" };
    if (ro.includes("south africa") || ro.includes("pretoria") || ro.includes("johannesburg"))
      return { countryName: "South Africa", flag: "[ZA]", jurisdictionCode: "ZA" };
    if (ro.includes("japan") || ro.includes("tokyo"))
      return { countryName: "Japan", flag: "[JP]", jurisdictionCode: "JP" };
    if (ro.includes("korea") || ro.includes("seoul"))
      return { countryName: "South Korea", flag: "[KR]", jurisdictionCode: "KR" };
    if (
      ro.includes("switzerland") ||
      ro.includes("swiss") ||
      ro.includes("geneva") ||
      ro.includes("zurich")
    )
      return { countryName: "Switzerland", flag: "[CH]", jurisdictionCode: "CH" };
    if (
      ro.includes("canada") ||
      ro.includes("toronto") ||
      ro.includes("vancouver") ||
      ro.includes("ottawa")
    )
      return { countryName: "Canada", flag: "[CA]", jurisdictionCode: "CA" };
    if (
      ro.includes("australia") ||
      ro.includes("sydney") ||
      ro.includes("melbourne") ||
      ro.includes("canberra")
    )
      return { countryName: "Australia", flag: "[AU]", jurisdictionCode: "AU" };
    if (
      ro.includes("brazil") ||
      ro.includes("brasil") ||
      ro.includes("sao paulo") ||
      ro.includes("rio")
    )
      return { countryName: "Brazil", flag: "[BR]", jurisdictionCode: "BR" };
  }

  // Strict TLD and validated hostname checks
  if (
    hasAnyHostSuffix(hostname, ["in", "co.in", "gov.in", "ac.in", "org.in", "net.in"]) ||
    /india|delhi|mumbai|jaipur|bangalore|pune|bharat/i.test(hostname)
  ) {
    return { countryName: "India", flag: "[IN]", jurisdictionCode: "IN" };
  }
  if (
    hasAnyHostSuffix(hostname, ["ae", "co.ae", "gov.ae", "dubai", "abudhabi"]) ||
    /dubai|emirates|abudhabi|uae/i.test(hostname)
  ) {
    return { countryName: "United Arab Emirates", flag: "[AE]", jurisdictionCode: "AE" };
  }
  if (
    hasAnyHostSuffix(hostname, ["sa", "com.sa", "gov.sa", "med.sa"]) ||
    /saudi|riyadh|jeddah|aramco/i.test(hostname)
  ) {
    return { countryName: "Saudi Arabia", flag: "[SA]", jurisdictionCode: "SA" };
  }
  if (
    hasAnyHostSuffix(hostname, ["sg", "com.sg", "edu.sg", "gov.sg"]) ||
    /singapore/i.test(hostname)
  ) {
    return { countryName: "Singapore", flag: "[SG]", jurisdictionCode: "SG" };
  }
  if (
    hasAnyHostSuffix(hostname, ["uk", "co.uk", "gov.uk", "org.uk"]) ||
    /london|britain/i.test(hostname)
  ) {
    return { countryName: "United Kingdom", flag: "[UK]", jurisdictionCode: "GB" };
  }
  if (
    hasAnyHostSuffix(hostname, ["eu", "de", "fr", "it", "es", "nl", "be", "se", "pl", "at", "ie"])
  ) {
    return { countryName: "European Union", flag: "[EU]", jurisdictionCode: "EU" };
  }
  if (hasAnyHostSuffix(hostname, ["us", "gov", "mil"])) {
    return { countryName: "United States", flag: "[US]", jurisdictionCode: "US" };
  }
  if (
    hasAnyHostSuffix(hostname, ["ng", "com.ng", "gov.ng", "org.ng", "edu.ng"]) ||
    /nigeria|lagos|abuja/i.test(hostname)
  ) {
    return { countryName: "Nigeria", flag: "[NG]", jurisdictionCode: "NG" };
  }
  if (
    hasAnyHostSuffix(hostname, ["za", "co.za", "gov.za"]) ||
    /southafrica|pretoria|johannesburg|capetown/i.test(hostname)
  ) {
    return { countryName: "South Africa", flag: "[ZA]", jurisdictionCode: "ZA" };
  }
  if (hasAnyHostSuffix(hostname, ["jp", "co.jp"]) || /tokyo|japan/i.test(hostname)) {
    return { countryName: "Japan", flag: "[JP]", jurisdictionCode: "JP" };
  }
  if (hasAnyHostSuffix(hostname, ["kr", "co.kr"]) || /seoul|korea/i.test(hostname)) {
    return { countryName: "South Korea", flag: "[KR]", jurisdictionCode: "KR" };
  }
  if (hasHostSuffix(hostname, "ch") || /switzerland|geneva|zurich/i.test(hostname)) {
    return { countryName: "Switzerland", flag: "[CH]", jurisdictionCode: "CH" };
  }
  if (hasAnyHostSuffix(hostname, ["ca", "gc.ca"]) || /canada|toronto|ottawa/i.test(hostname)) {
    return { countryName: "Canada", flag: "[CA]", jurisdictionCode: "CA" };
  }
  if (hasAnyHostSuffix(hostname, ["au", "com.au"]) || /australia|sydney/i.test(hostname)) {
    return { countryName: "Australia", flag: "[AU]", jurisdictionCode: "AU" };
  }
  if (hasAnyHostSuffix(hostname, ["br", "com.br"]) || /brasil|brazil|saopaulo/i.test(hostname)) {
    return { countryName: "Brazil", flag: "[BR]", jurisdictionCode: "BR" };
  }

  // Generic fallback: Global / Multi-Region Registry
  return { countryName: "Global / Multi-Region", flag: "[GLOBAL]", jurisdictionCode: "GLOBAL" };
}
