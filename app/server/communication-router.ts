import { z } from "zod";
import { createRouter, authedQuery } from "./middleware";
import {
  createCommunication,
  getCommunicationsByClient,
  getCommunicationsBySalon,
  deleteCommunication,
} from "./queries/salon";
import { auditAction } from "./lib/audit";
import { assertSalonRole, assertSameSalon } from "./lib/tenant";

export const communicationRouter = createRouter({
  listByClient: authedQuery
    .input(z.object({ clientId: z.number(), salonId: z.number() }))
    .query(async ({ input, ctx }) => {
      await assertSalonRole(ctx.user.id, input.salonId, "communications");
      return getCommunicationsByClient(input.clientId, input.salonId);
    }),

  listBySalon: authedQuery
    .input(z.object({ salonId: z.number(), limit: z.number().default(50) }))
    .query(async ({ input, ctx }) => {
      await assertSalonRole(ctx.user.id, input.salonId, "communications");
      return getCommunicationsBySalon(input.salonId, input.limit);
    }),

  create: authedQuery
    .input(
      z.object({
        salonId: z.number(),
        clientId: z.number(),
        appointmentId: z.number().optional(),
        channel: z
          .enum(["whatsapp", "sms", "email", "phone", "in_app"])
          .default("whatsapp"),
        direction: z.enum(["outbound", "inbound"]).default("outbound"),
        type: z
          .enum([
            "confirmation",
            "reminder",
            "check_in",
            "post_care",
            "reactivation",
            "campaign",
            "manual",
          ])
          .default("manual"),
        content: z.string().min(1),
        status: z
          .enum(["pending", "sent", "delivered", "read", "failed"])
          .default("sent"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await assertSalonRole(ctx.user.id, input.salonId, "communications");
      await assertSameSalon(input.salonId, {
        clientId: input.clientId,
        appointmentId: input.appointmentId,
      });
      const result = await createCommunication({
        ...input,
        sentAt: input.status === "sent" ? new Date() : undefined,
      });
      await auditAction(
        "create",
        "communication",
        input.salonId,
        ctx.user?.id,
        result?.id ?? undefined,
        undefined,
        { clientId: input.clientId, type: input.type }
      );
      return result;
    }),

  delete: authedQuery
    .input(z.object({ id: z.number(), salonId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await assertSalonRole(ctx.user.id, input.salonId, "communications");
      await deleteCommunication(input.id, input.salonId);
      await auditAction(
        "delete",
        "communication",
        input.salonId,
        ctx.user?.id,
        input.id
      );
      return { success: true };
    }),
});
