import { z } from "zod";
import { createRouter, authedQuery } from "./middleware";
import { getDashboardMetrics } from "./queries/salon";
import { getSalonRoleOrThrow } from "./lib/tenant";
import { canAccess } from "@contracts/permissions";

export const dashboardRouter = createRouter({
  metrics: authedQuery
    .input(z.object({ salonId: z.number(), month: z.string() }))
    .query(async ({ input, ctx }) => {
      const role = await getSalonRoleOrThrow(ctx.user.id, input.salonId);
      const metrics = await getDashboardMetrics(input.salonId, input.month);
      // Faturamento só para quem acessa o financeiro (dono/admin): antes a
      // tela escondia, mas o servidor entregava a receita a todos os papéis
      const canSeeFinancial = canAccess(role, "financial");
      if (canSeeFinancial) return { ...metrics, canSeeFinancial };
      return {
        ...metrics,
        canSeeFinancial,
        monthlyRevenue: 0,
        revenueGrowth: 0,
        revenueByDay: [] as number[],
      };
    }),
});
