import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createRouter, authedQuery } from "./middleware";
import {
  createFinancialRecord,
  getFinancialRecordsBySalon,
  getFinancialSummaryBySalon,
  updateFinancialRecord,
  deleteFinancialRecord,
  getProfessionalById,
  lockAppointmentForUpdate,
  hasServiceRecordForAppointment,
} from "./queries/salon";
import { getDb } from "./queries/connection";
import { calcCommission } from "./lib/booking";
import { auditAction } from "./lib/audit";
import { assertSalonAdmin, assertSameSalon } from "./lib/tenant";

export const financialRouter = createRouter({
  list: authedQuery
    .input(
      z.object({
        salonId: z.number(),
        fromDate: z.string().optional(),
        toDate: z.string().optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      await assertSalonAdmin(ctx.user.id, input.salonId);
      return getFinancialRecordsBySalon(
        input.salonId,
        input.fromDate,
        input.toDate
      );
    }),

  summary: authedQuery
    .input(
      z.object({
        salonId: z.number(),
        fromDate: z.string().optional(),
        toDate: z.string().optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      await assertSalonAdmin(ctx.user.id, input.salonId);
      return getFinancialSummaryBySalon(
        input.salonId,
        input.fromDate,
        input.toDate
      );
    }),

  create: authedQuery
    .input(
      z.object({
        salonId: z.number(),
        appointmentId: z.number().optional(),
        // despesa não tem cliente — obrigatório só para os demais tipos
        clientId: z.number().optional(),
        professionalId: z.number().optional(),
        type: z
          .enum(["service", "product", "package", "refund", "expense", "other"])
          .default("service"),
        description: z.string().min(1).max(255),
        amount: z.string().or(z.number()),
        commissionAmount: z.string().or(z.number()).optional(),
        paymentMethod: z
          .enum(["pix", "credit_card", "debit_card", "cash", "other"])
          .default("pix"),
        recordDate: z.string(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await assertSalonAdmin(ctx.user.id, input.salonId);
      if (input.type !== "expense" && !input.clientId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Selecione o cliente do registro.",
        });
      }
      await assertSameSalon(input.salonId, {
        appointmentId: input.appointmentId,
        clientId: input.clientId,
        professionalId: input.professionalId,
      });
      const { salonId, amount, commissionAmount, recordDate, ...data } = input;

      // Comissão: se não veio (ex.: "Concluir com ajustes"), calcula pela
      // taxa do profissional — antes ficava 0 e o ganho líquido saía inflado.
      let commission = commissionAmount ? String(commissionAmount) : null;
      if (commission === null && data.type === "service" && data.professionalId) {
        const pro = await getProfessionalById(data.professionalId, salonId);
        commission = calcCommission(
          Number(amount),
          Number(pro?.commissionRate ?? 0)
        ).toFixed(2);
      }

      const values = {
        salonId,
        ...data,
        amount: String(amount),
        commissionAmount: commission ?? "0.00",
        recordDate: recordDate,
      };

      // Lançamento de serviço ligado a um atendimento: um só por atendimento
      // (trava a linha do agendamento — mesma trava da conclusão em 1 toque).
      const appointmentId = data.appointmentId;
      const result =
        appointmentId && data.type === "service"
          ? await getDb().transaction(async tx => {
              await lockAppointmentForUpdate(tx, appointmentId, salonId);
              if (await hasServiceRecordForAppointment(tx, appointmentId)) {
                throw new TRPCError({
                  code: "CONFLICT",
                  message: "Este atendimento já foi lançado no financeiro.",
                });
              }
              return createFinancialRecord(values, tx);
            })
          : await createFinancialRecord(values);
      await auditAction(
        "create",
        "financial_record",
        salonId,
        ctx.user?.id,
        result?.id ?? undefined,
        undefined,
        { amount: String(amount), type: data.type }
      );
      return result;
    }),

  update: authedQuery
    .input(
      z.object({
        id: z.number(),
        salonId: z.number(),
        amount: z.string().or(z.number()).optional(),
        description: z.string().min(1).max(255).optional(),
        paymentMethod: z
          .enum(["pix", "credit_card", "debit_card", "cash", "other"])
          .optional(),
        recordDate: z.string().optional(),
        // edição de vínculos (ex.: profissional/comissão lançados errados)
        professionalId: z.number().nullable().optional(),
        commissionAmount: z.string().or(z.number()).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await assertSalonAdmin(ctx.user.id, input.salonId);
      await assertSameSalon(input.salonId, {
        professionalId: input.professionalId,
      });
      const { id, salonId, amount, commissionAmount, ...data } = input;
      const result = await updateFinancialRecord(id, salonId, {
        ...data,
        ...(amount !== undefined ? { amount: String(amount) } : {}),
        ...(commissionAmount !== undefined
          ? { commissionAmount: String(commissionAmount) }
          : {}),
      });
      await auditAction(
        "update",
        "financial_record",
        salonId,
        ctx.user?.id,
        id,
        undefined,
        {
          ...data,
          ...(amount !== undefined ? { amount: String(amount) } : {}),
        }
      );
      return result;
    }),

  delete: authedQuery
    .input(z.object({ id: z.number(), salonId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await assertSalonAdmin(ctx.user.id, input.salonId);
      await deleteFinancialRecord(input.id, input.salonId);
      await auditAction(
        "delete",
        "financial_record",
        input.salonId,
        ctx.user?.id,
        input.id
      );
      return { success: true };
    }),
});
