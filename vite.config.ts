// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig, type LovableViteTanstackOptions } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  vite: {
    build: {
      sourcemap: false,
    },
    optimizeDeps: {
      entries: ["src/client.tsx", "src/router.tsx", "src/routes/**/*.tsx"],
      holdUntilCrawlEnd: true,
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/react-router",
        "@tanstack/router-core",
        "@tanstack/router-core/isServer",
        "@tanstack/router-core/ssr/client",
        "@tanstack/react-store",
        "seroval",
        "clsx",
        "tailwind-merge",
        "class-variance-authority",
        "@radix-ui/react-dialog",
        "@radix-ui/react-slot",
        "firebase/app",
        "firebase/auth",
        "firebase/firestore",
        "html-to-image",
        "jspdf",
        "lucide-react",
        "mammoth",
        "motion/react",
        "pdf-lib",
        "sonner",
        "zod",
      ],
      exclude: ["@google/genai", "unpdf"],
    },
    server: {
      host: "0.0.0.0",
      port: 3000,
      warmup: {
        clientFiles: [
          "./src/client.tsx",
          "./src/router.tsx",
          "./src/routes/__root.tsx",
          "./src/routes/index.tsx",
        ],
      },
      fs: {
        deny: [
          ".env",
          ".env.*",
          "*.{crt,pem}",
          "**/.git/**",
          "**/.data/**",
          "**/firestore.rules",
          "**/draft_firestore.rules",
          "**/storage.rules",
          "**/firebase-applet-config.json",
          "**/firebase-blueprint.json",
          "**/package.json",
          "**/package-lock.json",
          "**/bun.lock",
          "**/tsconfig.json",
          "**/vite.config.ts",
          "**/eslint.config.js",
          "**/start.mjs",
          "**/SECURITY.md",
          "**/tests/**",
          "**/*.server.ts",
        ],
      },
    },
  },
  nitro: {
    preset: process.env.NITRO_PRESET || "vercel",
    vercel: {
      entryFormat: "node",
    },
  } as LovableViteTanstackOptions["nitro"],
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // Disable route-level ?tsr-split=component lazy splitting in BOTH router & start code-splitter
    // (tanStackStartRouter ignores autoCodeSplitting: false and reads codeSplittingOptions.defaultBehavior).
    router: {
      autoCodeSplitting: false,
      codeSplittingOptions: {
        defaultBehavior: [],
      },
    },
    server: { entry: "server" },
  },
});
