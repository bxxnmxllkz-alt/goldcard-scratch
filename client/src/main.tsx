import { getStoredAdminToken } from "@/lib/adminToken";
import { trpc } from "@/lib/trpc";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import "./index.css";

if (import.meta.env.PROD && typeof window !== "undefined") {
  const noop = () => {};
  (["log", "info", "warn", "debug", "error", "table", "dir", "trace", "group", "groupCollapsed"] as const).forEach(
    method => {
      try {
        (console as unknown as Record<string, unknown>)[method] = noop;
      } catch {
        // ignore non-writable console properties
      }
    }
  );

  document.addEventListener("contextmenu", event => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable)
    ) {
      return;
    }
    event.preventDefault();
  });

  document.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    const ctrlOrMeta = event.ctrlKey || event.metaKey;
    if (
      event.key === "F12" ||
      (ctrlOrMeta && event.shiftKey && (key === "i" || key === "j" || key === "c")) ||
      (ctrlOrMeta && (key === "u" || key === "s"))
    ) {
      event.preventDefault();
      event.stopPropagation();
    }
  });
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      transformer: superjson,
      headers() {
        const token = getStoredAdminToken();
        if (token) {
          return { Authorization: `Bearer ${token}` };
        }
        return {};
      },
      fetch(input, init) {
        return globalThis.fetch(input, {
          ...(init ?? {}),
          credentials: "include",
        });
      },
    }),
  ],
});

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);
