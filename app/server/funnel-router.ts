import { z } from "zod";
import { createRouter, publicQuery, adminQuery } from "./middleware";
import { FUNNEL_PAGES, getFunnelSummary, trackVisit } from "./queries/funnel";

export const funnelRouter = createRouter({
  /** Conta uma visita (anônima: sem cookie, IP ou usuário). */
  track: publicQuery
    .input(z.object({ page: z.enum(FUNNEL_PAGES) }))
    .mutation(async ({ input }) => {
      await trackVisit(input.page);
      return { ok: true };
    }),

  /** Funil semanal: só o administrador do sistema (role admin). */
  summary: adminQuery.query(() => getFunnelSummary(8)),
});
