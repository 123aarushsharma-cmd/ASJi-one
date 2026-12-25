async function hydrateClientApp() {
  const isChunkFetchError = (err: unknown) => {
    const message = err instanceof Error ? err.message : String(err || "");
    return /failed to fetch dynamically imported module|importing a module script failed|loading chunk/i.test(
      message,
    );
  };

  const maxAttempts = import.meta.env.DEV ? 4 : 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const [{ StrictMode, startTransition }, { hydrateRoot }, { StartClient }] = await Promise.all(
        [import("react"), import("react-dom/client"), import("@tanstack/react-start/client")],
      );

      startTransition(() => {
        hydrateRoot(
          document,
          <StrictMode>
            <StartClient />
          </StrictMode>,
        );
      });
      return;
    } catch (err) {
      if (!isChunkFetchError(err) || attempt === maxAttempts) {
        if (isChunkFetchError(err) && typeof window !== "undefined") {
          try {
            const lastReload = Number(sessionStorage.getItem("asji_client_entry_reload_ts") || "0");
            if (Date.now() - lastReload > 15_000) {
              sessionStorage.setItem("asji_client_entry_reload_ts", String(Date.now()));
              window.location.reload();
              return;
            }
          } catch {
            // ignore storage restrictions
          }
        }
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 350));
    }
  }
}

void hydrateClientApp();
