import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { isAllowlistedApiPath, requireAdminApiRequest } from "./lib/security.server";

const errorMiddleware = createMiddleware().server(async ({ next, request }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    const pathname = new URL(request.url).pathname;
    if (pathname.startsWith("/api/") || pathname === "/api") {
      return new Response(JSON.stringify({ ok: false, error: "Request could not be processed." }), {
        status: 500,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store, private",
        },
      });
    }
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

const apiDenyByDefaultMiddleware = createMiddleware().server(async ({ next, request }) => {
  const pathname = new URL(request.url).pathname;
  if (pathname === "/api" || pathname.startsWith("/api/")) {
    if (!isAllowlistedApiPath(pathname)) {
      return new Response(JSON.stringify({ ok: false, error: "Access denied." }), {
        status: 403,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store, private",
        },
      });
    }
    const auth = await requireAdminApiRequest(request);
    if (!auth.ok) {
      return new Response(JSON.stringify({ ok: false, error: auth.error }), {
        status: auth.status,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store, private",
        },
      });
    }
  }
  return next();
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  requestMiddleware: [errorMiddleware, apiDenyByDefaultMiddleware, csrfMiddleware],
}));
