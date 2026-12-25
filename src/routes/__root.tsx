import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { motion, AnimatePresence, MotionConfig } from "motion/react";
import { AlertTriangle } from "lucide-react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { CookieConsent } from "@/components/CookieConsent";
import { GrievancePortalModal } from "@/components/GrievancePortalModal";
import { SovereignInspectionGuard } from "@/components/SovereignInspectionGuard";
import { AuthProvider } from "@/lib/auth-context";
import { TopNavbar } from "@/components/TopNavbar";
import { MobileFloatingNavbar } from "@/components/MobileFloatingNavbar";
import { ASJiVectorLogo } from "@/components/ASJiVectorLogo";

function NotFoundComponent() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-transparent px-4">
      <div className="max-w-md text-center glass-surface p-8">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  const errorMessage = error instanceof Error ? error.message : String(error || "");
  const isDynamicImportError =
    /failed to fetch dynamically imported module|importing a module script failed|loading chunk/i.test(
      errorMessage,
    );

  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
    if (isDynamicImportError && typeof window !== "undefined") {
      try {
        const lastReload = Number(sessionStorage.getItem("asji_chunk_reload_ts") || "0");
        if (Date.now() - lastReload > 15_000) {
          sessionStorage.setItem("asji_chunk_reload_ts", String(Date.now()));
          window.location.reload();
        }
      } catch {
        // ignore storage restrictions
      }
    }
  }, [error, isDynamicImportError]);

  const handleHardReset = () => {
    try {
      if (typeof window !== "undefined") {
        sessionStorage.clear();
        localStorage.removeItem("asji_unlocked_global");
        window.location.href = "/";
      }
    } catch {
      window.location.reload();
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#07090E] px-4">
      <div className="max-w-lg text-center glass-surface p-8">
        <div className="inline-flex items-center justify-center h-12 w-12 rounded-lg bg-[#C59B27]/10 border border-[#C59B27]/40 text-[#C59B27] mb-3">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#FAF8F5] font-display">
          Session Restored
        </h1>
        <p className="mt-2 text-sm text-[#A1A1AA]">
          The compliance scanner encountered a temporary context reload. Click below to resume your
          audit session immediately.
        </p>

        {errorMessage && (
          <div className="mt-4 p-3 bg-[#07090E] border border-[#262932] rounded-lg text-left text-xs font-mono text-[#A1A1AA] overflow-x-auto max-h-24">
            <code>{errorMessage}</code>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            onClick={() => {
              if (isDynamicImportError && typeof window !== "undefined") {
                window.location.reload();
                return;
              }
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-lg bg-[#C59B27] px-5 py-2.5 text-sm font-semibold text-[#07090E] transition-colors hover:bg-[#DFB842] cursor-pointer"
          >
            Reload Scanner
          </button>
          <button
            onClick={handleHardReset}
            className="inline-flex items-center justify-center rounded-lg border border-[#262932] bg-[#07090E] px-5 py-2.5 text-sm font-semibold text-[#FAF8F5] transition-colors hover:border-[#C59B27]/50 cursor-pointer"
          >
            Fresh Session
          </button>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover",
      },
      { title: "ASJi One – Global Data Privacy Compliance & Technical Scanner" },
      {
        name: "description",
        content:
          "Inspect tracking cookies, consent mechanisms, and server security headers across 15 sovereign global jurisdictions with ASJi One.",
      },
      {
        name: "referrer",
        content: "strict-origin-when-cross-origin",
      },
      {
        name: "robots",
        content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
      },
      { name: "author", content: "ASJi Web and Legal Solution" },
      { property: "og:site_name", content: "ASJi One" },
      {
        property: "og:title",
        content: "ASJi One – Global Data Privacy Compliance & Technical Scanner",
      },
      {
        property: "og:description",
        content:
          "Inspect tracking cookies, consent mechanisms, and server security headers across 15 sovereign global jurisdictions with ASJi One.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://www.asjione.com/asji-logo.jpg" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@ASJiOne" },
      {
        name: "twitter:title",
        content: "ASJi One – Global Data Privacy Compliance & Technical Scanner",
      },
      {
        name: "twitter:description",
        content:
          "Inspect tracking cookies, consent mechanisms, and server security headers across 15 sovereign global jurisdictions with ASJi One.",
      },
      { name: "twitter:image", content: "https://www.asjione.com/asji-logo.jpg" },
    ],
    links: [
      { rel: "icon", href: "/favicon.ico" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
        crossOrigin: "anonymous",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className="w-full max-w-full overflow-x-hidden min-h-screen bg-[#07090E]"
    >
      <head>
        <HeadContent />
      </head>
      <body
        suppressHydrationWarning
        className="w-full max-w-full overflow-x-hidden min-h-screen obsidian-canvas text-foreground antialiased"
      >
        {children}
        <Scripts />
      </body>
    </html>
  );
}
function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith("/admin");

  useEffect(() => {
    const handleAdminHash = () => {
      if (typeof window !== "undefined") {
        const hash = window.location.hash.toLowerCase();
        if (hash === "#admin" || hash.startsWith("#admin/")) {
          window.location.href = "/admin";
        }
      }
    };
    handleAdminHash();
    window.addEventListener("hashchange", handleAdminHash);
    return () => window.removeEventListener("hashchange", handleAdminHash);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          {!isAdminRoute && (
            <div
              aria-hidden="true"
              className="fixed inset-0 z-0 pointer-events-none flex items-center justify-center overflow-hidden print:hidden"
            >
              <div className="h-[min(78vw,540px)] w-[min(78vw,540px)] opacity-[0.045] animate-crest-watermark">
                <ASJiVectorLogo className="h-full w-full rounded-full" idSuffix="bg_watermark" />
              </div>
            </div>
          )}

          {!isAdminRoute && <TopNavbar />}
          {!isAdminRoute && <div aria-hidden="true" className="h-12 shrink-0 print:hidden" />}

          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <div className="relative z-10 w-full">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="w-full"
              >
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </div>
          <CookieConsent />
          <GrievancePortalModal />
          <SovereignInspectionGuard />
          <MobileFloatingNavbar />
        </AuthProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}
