/* eslint-disable react-refresh/only-export-components */
import { createTRPCReact } from "@trpc/react-query";
import { httpBatchLink, httpLink, splitLink } from "@trpc/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import superjson from "superjson";
import type { AppRouter } from "../../server/router";
import type { ReactNode } from "react";
import { isSensitiveProcedure } from "@contracts/sensitive-procedures";

export const trpc = createTRPCReact<AppRouter>();

const queryClient = new QueryClient();

const withCredentials = (input: RequestInfo | URL, init?: RequestInit) =>
  globalThis.fetch(input, { ...(init ?? {}), credentials: "include" });

const trpcClient = trpc.createClient({
  links: [
    // Rotas sensíveis (senha, convite, agendamento público) vão sempre
    // sozinhas: o servidor recusa essas rotas dentro de um lote.
    splitLink({
      condition: op => isSensitiveProcedure(op.path),
      true: httpLink({
        url: "/api/trpc",
        transformer: superjson,
        fetch: withCredentials,
      }),
      false: httpBatchLink({
        url: "/api/trpc",
        transformer: superjson,
        maxItems: 20,
        fetch: withCredentials,
      }),
    }),
  ],
});

export function TRPCProvider({ children }: { children: ReactNode }) {
  return (
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </trpc.Provider>
  );
}
