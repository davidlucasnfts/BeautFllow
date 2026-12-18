import { localAuthRouter } from "./local-auth-router";
import { createRouter, publicQuery } from "./middleware";
import { salonRouter } from "./salon-router";
import { customerRouter } from "./client-router";
import { serviceRouter } from "./service-router";
import { professionalRouter } from "./professional-router";
import { appointmentRouter } from "./appointment-router";
import { financialRouter } from "./financial-router";
import { communicationRouter } from "./communication-router";
import { consentRouter } from "./consent-router";
import { dashboardRouter } from "./dashboard-router";
import { publicRouter } from "./public-router";
import { commissionRouter } from "./commission-router";
import { followupRouter } from "./followup-router";
import { productRouter } from "./product-router";
import { teamRouter } from "./team-router";
import { inviteRouter } from "./invite-router";
import { pushRouter } from "./push-router";
import { funnelRouter } from "./funnel-router";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  localAuth: localAuthRouter,
  public: publicRouter,
  salon: salonRouter,
  customer: customerRouter,
  service: serviceRouter,
  professional: professionalRouter,
  appointment: appointmentRouter,
  financial: financialRouter,
  commission: commissionRouter,
  followup: followupRouter,
  product: productRouter,
  communication: communicationRouter,
  consent: consentRouter,
  team: teamRouter,
  invite: inviteRouter,
  dashboard: dashboardRouter,
  push: pushRouter,
  funnel: funnelRouter,
});

export type AppRouter = typeof appRouter;
