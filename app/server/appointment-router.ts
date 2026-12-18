import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createRouter, authedQuery } from "./middleware";
import {
  createAppointment,
  getAppointmentsBySalon,
  getAppointmentsByProfessional,
  getAppointmentById,
  getClientHistory,
  getServicesBySalon,
  getSalonById,
  getServiceById,
  getProfessionalById,
  createFinancialRecord,
  updateAppointment,
  lockAppointmentForUpdate,
  hasServiceRecordForAppointment,
  lockSalonAgenda,
  findProfessionalConflict,
} from "./queries/salon";
import { and, eq } from "drizzle-orm";
import { appointments } from "@db/schema";
import { getDb } from "./queries/connection";
import { parseAutoCheckoutSettings } from "@contracts/constants";
import { calcCommission } from "./lib/booking";
import { auditAction } from "./lib/audit";
import { assertSalonMember, assertSameSalon } from "./lib/tenant";
import {
  createFollowUpsFromAppointment,
  deleteFollowUpsForCancelledAppointment,
} from "./queries/followup";

/** Recusa o horário se o profissional já tem atendimento que se sobrepõe. */
async function assertSlotFree(
  tx: Parameters<typeof findProfessionalConflict>[0],
  p: Parameters<typeof findProfessionalConflict>[1]
) {
  const conflict = await findProfessionalConflict(tx, p);
  if (conflict) {
    throw new TRPCError({
      code: "CONFLICT",
      message: `Este profissional já tem um atendimento das ${conflict.startTime.slice(0, 5)} às ${String(conflict.endTime).slice(0, 5)} nesse dia. Escolha outro horário.`,
    });
  }
}

/**
 * Monta o snapshot dos serviços adicionais do atendimento.
 * Só aceita serviços do próprio salão (inclusive inativos — um serviço pode
 * ter sido desativado entre o agendamento e a conclusão).
 */
async function buildExtraServicesSnapshot(salonId: number, ids: number[]) {
  if (ids.length === 0) return [];
  const salonServices = await getServicesBySalon(salonId, true);
  const byId = new Map(salonServices.map(s => [s.id, s]));
  return ids.map(id => {
    const service = byId.get(id);
    if (!service) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Serviço adicional inválido para este estabelecimento.",
      });
    }
    return {
      id: service.id,
      name: service.name,
      price: String(service.price),
      durationMinutes: service.durationMinutes,
    };
  });
}

export const appointmentRouter = createRouter({
  list: authedQuery
    .input(
      z.object({
        salonId: z.number(),
        fromDate: z.string().optional(),
        toDate: z.string().optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      await assertSalonMember(ctx.user.id, input.salonId);
      return getAppointmentsBySalon(
        input.salonId,
        input.fromDate,
        input.toDate
      );
    }),

  listByProfessional: authedQuery
    .input(
      z.object({
        salonId: z.number(),
        professionalId: z.number(),
        fromDate: z.string().optional(),
        toDate: z.string().optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      await assertSalonMember(ctx.user.id, input.salonId);
      return getAppointmentsByProfessional(
        input.salonId,
        input.professionalId,
        input.fromDate,
        input.toDate
      );
    }),

  byId: authedQuery
    .input(z.object({ id: z.number(), salonId: z.number() }))
    .query(async ({ input, ctx }) => {
      await assertSalonMember(ctx.user.id, input.salonId);
      return getAppointmentById(input.id, input.salonId);
    }),

  historyByClient: authedQuery
    .input(
      z.object({
        salonId: z.number(),
        clientId: z.number(),
        limit: z.number().min(1).max(20).default(5),
      })
    )
    .query(async ({ input, ctx }) => {
      await assertSalonMember(ctx.user.id, input.salonId);
      return getClientHistory(input.salonId, input.clientId, input.limit);
    }),

  create: authedQuery
    .input(
      z.object({
        salonId: z.number(),
        clientId: z.number(),
        professionalId: z.number(),
        serviceId: z.number(),
        appointmentDate: z.string(),
        startTime: z.string(),
        endTime: z.string(),
        notes: z.string().optional(),
        source: z
          .enum(["online", "whatsapp", "phone", "walk_in", "staff"])
          .default("staff"),
        extraServiceIds: z.array(z.number()).max(10).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await assertSalonMember(ctx.user.id, input.salonId);
      await assertSameSalon(input.salonId, {
        clientId: input.clientId,
        professionalId: input.professionalId,
        serviceId: input.serviceId,
      });
      const { salonId, extraServiceIds, ...data } = input;

      // Não permite agendar no passado (comparando em horário de Brasília)
      const nowBR = new Date(
        new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" })
      );
      const requestedStart = new Date(
        `${data.appointmentDate}T${data.startTime}:00`
      );
      if (requestedStart < nowBR) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Esse horário já passou. Escolha uma data futura.",
        });
      }

      const extraServices = await buildExtraServicesSnapshot(
        salonId,
        extraServiceIds ?? []
      );
      // Horário ocupado não passa: checagem e gravação sob a mesma trava da
      // agenda (a mesma do link público), para dois pedidos simultâneos.
      const result = await getDb().transaction(async tx => {
        await lockSalonAgenda(tx, salonId);
        await assertSlotFree(tx, {
          salonId,
          professionalId: data.professionalId,
          date: data.appointmentDate,
          startTime: data.startTime,
          endTime: data.endTime,
        });
        return createAppointment(
          {
            salonId,
            ...data,
            appointmentDate: data.appointmentDate,
            extraServices,
            status: "scheduled",
          },
          tx
        );
      });
      await auditAction(
        "create",
        "appointment",
        salonId,
        ctx.user?.id,
        result?.id ?? undefined,
        undefined,
        { clientId: data.clientId, date: data.appointmentDate }
      );
      return result;
    }),

  update: authedQuery
    .input(
      z.object({
        id: z.number(),
        salonId: z.number(),
        clientId: z.number().optional(),
        professionalId: z.number().optional(),
        serviceId: z.number().optional(),
        appointmentDate: z.string().optional(),
        startTime: z.string().optional(),
        endTime: z.string().optional(),
        notes: z.string().optional(),
        price: z.string().or(z.number()).optional(),
        extraServiceIds: z.array(z.number()).max(10).optional(),
        status: z
          .enum([
            "scheduled",
            "confirmed",
            "checked_in",
            "in_progress",
            "completed",
            "no_show",
            "cancelled",
          ])
          .optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      await assertSalonMember(ctx.user.id, input.salonId);
      await assertSameSalon(input.salonId, {
        appointmentId: input.id,
        clientId: input.clientId,
        professionalId: input.professionalId,
        serviceId: input.serviceId,
      });
      const { id, salonId, price, appointmentDate, extraServiceIds, ...data } =
        input;
      const updateData: Record<string, unknown> = { ...data };
      if (price !== undefined) updateData.price = String(price);
      if (extraServiceIds !== undefined)
        updateData.extraServices = await buildExtraServicesSnapshot(
          salonId,
          extraServiceIds
        );
      if (appointmentDate !== undefined) updateData.appointmentDate = appointmentDate;
      if (data.status === "checked_in") updateData.checkedInAt = new Date();
      if (data.status === "completed") updateData.completedAt = new Date();
      if (data.status === "cancelled") updateData.cancelledAt = new Date();

      // Mudou horário, dia ou profissional (ex.: arrastar na agenda), ou
      // reativou um cancelado/falta? Confere se o novo horário está livre.
      const touchesSlot =
        appointmentDate !== undefined ||
        data.startTime !== undefined ||
        data.endTime !== undefined ||
        data.professionalId !== undefined ||
        (data.status !== undefined &&
          data.status !== "cancelled" &&
          data.status !== "no_show");
      let result;
      if (touchesSlot) {
        result = await getDb().transaction(async tx => {
          await lockSalonAgenda(tx, salonId);
          const current = await lockAppointmentForUpdate(tx, id, salonId);
          if (!current) return undefined;
          const status = data.status ?? current.status;
          const endTime = data.endTime ?? current.endTime;
          const professionalId = data.professionalId ?? current.professionalId;
          const inactive = (s: string) => s === "cancelled" || s === "no_show";
          // Só mudar o status (iniciar, concluir…) não reconfere o horário;
          // reativar um cancelado/falta, sim.
          const movedSlot =
            (appointmentDate !== undefined &&
              appointmentDate !== current.appointmentDate) ||
            (data.startTime !== undefined && data.startTime !== current.startTime) ||
            (data.endTime !== undefined && data.endTime !== current.endTime) ||
            (data.professionalId !== undefined &&
              data.professionalId !== current.professionalId) ||
            (inactive(current.status) && !inactive(status));
          if (
            movedSlot &&
            status !== "cancelled" &&
            status !== "no_show" &&
            endTime &&
            professionalId
          ) {
            await assertSlotFree(tx, {
              salonId,
              professionalId,
              date: appointmentDate ?? current.appointmentDate,
              startTime: data.startTime ?? current.startTime,
              endTime,
              ignoreAppointmentId: id,
            });
          }
          const [row] = await tx
            .update(appointments)
            .set(updateData)
            .where(
              and(eq(appointments.id, id), eq(appointments.salonId, salonId))
            )
            .returning();
          return row;
        });
      } else {
        result = await updateAppointment(id, salonId, updateData);
      }
      // Ao concluir o atendimento, cria os retornos pendentes configurados
      // nos serviços (ex.: coloração → hidratação em 15 dias). Falha aqui
      // não pode impedir a conclusão do atendimento.
      if (data.status === "completed") {
        try {
          await createFollowUpsFromAppointment(id, salonId);
        } catch (e) {
          console.error("Falha ao criar retornos pós-atendimento:", e);
        }
      }
      // Agendamento cancelado → retorno vinculado deixa de existir
      if (data.status === "cancelled") {
        await deleteFollowUpsForCancelledAppointment(id, salonId);
      }
      await auditAction(
        "update",
        "appointment",
        salonId,
        ctx.user?.id,
        id,
        undefined,
        data
      );
      return result;
    }),

  // Fechamento automático (1 toque): cria o lançamento financeiro com a
  // comissão calculada e conclui o atendimento numa operação só. Usa os
  // padrões do salão (forma de pagamento) salvos em salons.settings.
  conclude: authedQuery
    .input(z.object({ id: z.number(), salonId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      await assertSalonMember(ctx.user.id, input.salonId);
      const { id, salonId } = input;

      const notInProgress = () =>
        new TRPCError({
          code: "BAD_REQUEST",
          message: "Só é possível concluir um atendimento em andamento.",
        });

      const appt = await getAppointmentById(id, salonId);
      if (!appt) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Agendamento não encontrado.",
        });
      }
      if (appt.status !== "in_progress") throw notInProgress();

      const [salon, service, professional] = await Promise.all([
        getSalonById(salonId),
        getServiceById(appt.serviceId, salonId),
        appt.professionalId
          ? getProfessionalById(appt.professionalId, salonId)
          : Promise.resolve(null),
      ]);

      // Valor = preço do serviço (tabela) + extras registrados no agendamento
      // (mesmo cálculo do checkout manual)
      const extras = appt.extraServices ?? [];
      const extrasTotal = extras.reduce(
        (acc, e) => acc + Number(e.price),
        0
      );
      const amount = Number(
        (Number(service?.price ?? 0) + extrasTotal).toFixed(2)
      );
      if (amount <= 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Este atendimento não tem valor. Use 'Concluir com ajustes' para informar o valor.",
        });
      }

      // Comissão = % do profissional sobre o valor (antes sempre zerada)
      const rate = Number(professional?.commissionRate ?? 0);
      const commissionAmount = calcCommission(amount, rate);

      const { defaultPaymentMethod } = parseAutoCheckoutSettings(
        salon?.settings
      );

      const description = [service?.name, ...extras.map(e => e.name)]
        .filter(Boolean)
        .join(" + ");

      // Lançamento + conclusão numa transação só, com a linha do agendamento
      // travada: dois toques simultâneos não geram dois lançamentos.
      const { record, result } = await getDb().transaction(async tx => {
        const locked = await lockAppointmentForUpdate(tx, id, salonId);
        if (!locked || locked.status !== "in_progress") throw notInProgress();
        if (await hasServiceRecordForAppointment(tx, id)) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Este atendimento já foi lançado no financeiro.",
          });
        }
        const record = await createFinancialRecord(
          {
            salonId,
            appointmentId: appt.id,
            clientId: appt.clientId,
            professionalId: appt.professionalId,
            type: "service",
            description,
            amount: amount.toFixed(2),
            commissionAmount: commissionAmount.toFixed(2),
            paymentMethod: defaultPaymentMethod,
            recordDate: appt.appointmentDate,
          },
          tx
        );
        const [result] = await tx
          .update(appointments)
          .set({ status: "completed", completedAt: new Date() })
          .where(and(eq(appointments.id, id), eq(appointments.salonId, salonId)))
          .returning();
        return { record, result };
      });
      await auditAction(
        "create",
        "financial",
        salonId,
        ctx.user?.id,
        record?.id ?? undefined,
        appt.clientId,
        { source: "auto-checkout", appointmentId: appt.id }
      );

      // Retornos pós-atendimento (mesma regra do update manual) — falha
      // aqui não pode impedir a conclusão
      try {
        await createFollowUpsFromAppointment(id, salonId);
      } catch (e) {
        console.error("Falha ao criar retornos pós-atendimento:", e);
      }
      await auditAction(
        "update",
        "appointment",
        salonId,
        ctx.user?.id,
        id,
        undefined,
        { status: "completed", autoCheckout: true }
      );

      return {
        appointment: result,
        amount: amount.toFixed(2),
        commissionAmount: commissionAmount.toFixed(2),
      };
    }),
});
