import { useCallback, useEffect } from "react";
import { trpc } from "@/providers/trpc";

type FunnelPage = "home" | "cadastro";

/**
 * Conta uma visita anônima no funil (sem cookie, sem IP): no máximo uma vez
 * por aba do navegador e por página, para recarregar não inflar o número.
 */
export function useTrackVisit() {
  const { mutate } = trpc.funnel.track.useMutation();
  return useCallback(
    (page: FunnelPage) => {
      const key = `sf-visit-${page}`;
      try {
        if (sessionStorage.getItem(key)) return;
        sessionStorage.setItem(key, "1");
      } catch {
        // navegação privada sem sessionStorage: conta mesmo assim
      }
      mutate({ page });
    },
    [mutate]
  );
}

/** Conta a visita assim que a página abre. */
export function useTrackPageVisit(page: FunnelPage) {
  const track = useTrackVisit();
  useEffect(() => {
    track(page);
  }, [track, page]);
}
