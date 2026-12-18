import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "../queries/connection";
import {
  salonUsers,
  clients,
  professionals,
  services,
  appointments,
  consentForms,
} from "@db/schema";
import { canAccess, type PermissionArea } from "@contracts/permissions";

async function findMembership(userId: number, salonId: number) {
  return getDb().query.salonUsers.findFirst({
    where: and(
      eq(salonUsers.salonId, salonId),
      eq(salonUsers.userId, userId),
      eq(salonUsers.isActive, true)
    ),
  });
}

/**
 * Garante que o usuário autenticado é membro ativo do salão informado.
 * Trava de isolamento por tenant (LGPD): sem vínculo, acesso negado.
 */
export async function assertSalonMember(
  userId: number,
  salonId: number
): Promise<void> {
  const membership = await findMembership(userId, salonId);
  if (!membership) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Acesso negado a este estabelecimento.",
    });
  }
}

/** Como assertSalonMember, mas devolve o papel do usuário no salão. */
export async function getSalonRoleOrThrow(userId: number, salonId: number) {
  const membership = await findMembership(userId, salonId);
  if (!membership) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Acesso negado a este estabelecimento.",
    });
  }
  return membership.role;
}

/**
 * Igual ao assertSalonMember, mas exige papel owner/admin no vínculo.
 * Usado em operações administrativas do salão (update, updateSettings).
 */
export async function assertSalonAdmin(
  userId: number,
  salonId: number
): Promise<void> {
  const membership = await findMembership(userId, salonId);
  if (
    !membership ||
    (membership.role !== "owner" && membership.role !== "admin")
  ) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Acesso negado a este estabelecimento.",
    });
  }
}

/** Exige papel owner no vínculo (ex.: edição do perfil do salão) */
export async function assertSalonOwner(
  userId: number,
  salonId: number
): Promise<void> {
  const membership = await findMembership(userId, salonId);
  if (!membership || membership.role !== "owner") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Somente o dono do estabelecimento pode fazer isso.",
    });
  }
}

export interface SalonRefs {
  clientId?: number | null;
  professionalId?: number | null;
  serviceId?: number | null;
  appointmentId?: number | null;
  formId?: number | null;
}

/**
 * Garante que os IDs vindos do formulário (cliente, profissional, serviço,
 * agendamento, termo) pertencem ao MESMO salão. Sem isso, um membro do salão
 * A gravava um cliente do salão B num agendamento e as telas que juntam
 * tabelas mostravam o nome desse cliente (vazamento entre salões).
 */
export async function assertSameSalon(
  salonId: number,
  refs: SalonRefs
): Promise<void> {
  const db = getDb();
  const checks: Array<Promise<{ id: number } | undefined>> = [];
  if (refs.clientId != null)
    checks.push(
      db.query.clients.findFirst({
        where: and(eq(clients.id, refs.clientId), eq(clients.salonId, salonId)),
        columns: { id: true },
      })
    );
  if (refs.professionalId != null)
    checks.push(
      db.query.professionals.findFirst({
        where: and(
          eq(professionals.id, refs.professionalId),
          eq(professionals.salonId, salonId)
        ),
        columns: { id: true },
      })
    );
  if (refs.serviceId != null)
    checks.push(
      db.query.services.findFirst({
        where: and(
          eq(services.id, refs.serviceId),
          eq(services.salonId, salonId)
        ),
        columns: { id: true },
      })
    );
  if (refs.appointmentId != null)
    checks.push(
      db.query.appointments.findFirst({
        where: and(
          eq(appointments.id, refs.appointmentId),
          eq(appointments.salonId, salonId)
        ),
        columns: { id: true },
      })
    );
  if (refs.formId != null)
    checks.push(
      db.query.consentForms.findFirst({
        where: and(
          eq(consentForms.id, refs.formId),
          eq(consentForms.salonId, salonId)
        ),
        columns: { id: true },
      })
    );

  const found = await Promise.all(checks);
  if (found.some(row => !row)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Cliente, profissional ou serviço não pertence a este estabelecimento.",
    });
  }
}

/**
 * Guard de área: exige membro ativo do salão E papel com acesso à área
 * conforme a matriz de permissões (contracts/permissions.ts).
 */
export async function assertSalonRole(
  userId: number,
  salonId: number,
  area: PermissionArea
): Promise<void> {
  const membership = await findMembership(userId, salonId);
  if (!membership) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Acesso negado a este estabelecimento.",
    });
  }
  if (!canAccess(membership.role, area)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Seu papel não tem permissão para acessar esta área.",
    });
  }
}
