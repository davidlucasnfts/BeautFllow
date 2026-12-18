import { z } from "zod";
import { createRouter, authedQuery } from "./middleware";
import {
  createClient,
  getClientsBySalon,
  getClientById,
  updateClient,
  deleteClient,
  searchClients,
  refreshClientSegments,
  invalidateClientSegments,
} from "./queries/salon";
import { auditAction } from "./lib/audit";
import { assertSalonMember, assertSalonRole } from "./lib/tenant";
import { capitalizeWords } from "./lib/format";

export const customerRouter = createRouter({
  list: authedQuery
    .input(z.object({ salonId: z.number(), limit: z.number().default(1000) }))
    .query(async ({ input, ctx }) => {
      await assertSalonMember(ctx.user.id, input.salonId);
      // Recalcula totais e status automáticos antes de listar (híbrido)
      await refreshClientSegments(input.salonId);
      return getClientsBySalon(input.salonId, input.limit);
    }),

  byId: authedQuery
    .input(z.object({ id: z.number(), salonId: z.number() }))
    .query(async ({ input, ctx }) => {
      await assertSalonRole(ctx.user.id, input.salonId, "clients");
      return getClientById(input.id, input.salonId);
    }),

  search: authedQuery
    .input(z.object({ salonId: z.number(), query: z.string() }))
    .query(async ({ input, ctx }) => {
      await assertSalonRole(ctx.user.id, input.salonId, "clients");
      return searchClients(input.salonId, input.query);
    }),

  create: authedQuery
    .input(
      z.object({
        salonId: z.number(),
        name: z.string().min(1).max(255).transform(capitalizeWords),
        phone: z.string().min(1).max(50),
        birthDate: z.string().optional(),
        notes: z.string().optional(),
        tags: z.string().optional(),
        /** true = cliente autorizou o uso dos dados (LGPD) no cadastro */
        consentGiven: z.boolean().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await assertSalonMember(ctx.user.id, input.salonId);
      const { salonId, consentGiven, ...data } = input;
      const result = await createClient({
        salonId,
        ...data,
        birthDate: data.birthDate || null,
        segment: "new",
        consentGiven: consentGiven ?? false,
        consentGivenAt: consentGiven ? new Date() : null,
      });
      invalidateClientSegments(salonId);
      await auditAction(
        "create",
        "client",
        salonId,
        ctx.user?.id,
        result?.id ?? undefined,
        undefined,
        { name: data.name }
      );
      return result;
    }),

  update: authedQuery
    .input(
      z.object({
        id: z.number(),
        salonId: z.number(),
        name: z.string().min(1).max(255).transform(capitalizeWords).optional(),
        phone: z.string().min(1).max(50).optional(),
        /** "" (campo limpo no form) grava NULL no banco — data é nullable */
        birthDate: z.string().nullable().optional(),
        notes: z.string().optional(),
        tags: z.string().optional(),
        segment: z
          .enum(["new", "active", "vip", "at_risk", "inactive"])
          .optional(),
        /** true = dono escolheu o status na mão (não mexe mais sozinho) */
        segmentManual: z.boolean().optional(),
        /** atualizar o aceite LGPD no cadastro (true grava data, false limpa) */
        consentGiven: z.boolean().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await assertSalonRole(ctx.user.id, input.salonId, "clients");
      const { id, salonId, birthDate, segmentManual, consentGiven, ...data } =
        input;
      const result = await updateClient(id, salonId, {
        ...data,
        ...(birthDate !== undefined
          ? { birthDate: birthDate === "" ? null : birthDate }
          : {}),
        ...(segmentManual !== undefined ? { segmentManual } : {}),
        ...(consentGiven !== undefined
          ? {
              consentGiven,
              consentGivenAt: consentGiven ? new Date() : null,
            }
          : {}),
      });
      invalidateClientSegments(salonId);
      await auditAction(
        "update",
        "client",
        salonId,
        ctx.user?.id,
        id,
        undefined,
        { ...data, ...(consentGiven !== undefined ? { consentGiven } : {}) }
      );
      return result;
    }),

  delete: authedQuery
    .input(z.object({ id: z.number(), salonId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await assertSalonRole(ctx.user.id, input.salonId, "clients");
      await deleteClient(input.id, input.salonId);
      invalidateClientSegments(input.salonId);
      await auditAction(
        "delete",
        "client",
        input.salonId,
        ctx.user?.id,
        input.id
      );
      return { success: true };
    }),
});
