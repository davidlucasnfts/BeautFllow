import { z } from "zod";
import bcrypt from "bcryptjs";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { createRouter, publicQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { attachUserToSalon } from "./queries/salon";
import { localUsers, salonInvites, salons } from "@db/schema";
import { auditAction } from "./lib/audit";
import { capitalizeWords } from "./lib/format";
import { setSessionCookie, signToken } from "./local-auth-router";

// Fluxos públicos de convite: consultar e aceitar (sem login)
export const inviteRouter = createRouter({
  getInvite: publicQuery
    .input(z.object({ token: z.uuid() }))
    .query(async ({ input }) => {
      const invite = await getDb().query.salonInvites.findFirst({
        where: eq(salonInvites.token, input.token),
      });
      if (!invite || invite.status !== "pending" || invite.expiresAt < new Date()) {
        return null;
      }
      const db = getDb();
      const salon = await db.query.salons.findFirst({
        where: eq(salons.id, invite.salonId),
        columns: { name: true },
      });
      const [account] = await db
        .select({ id: localUsers.id })
        .from(localUsers)
        .where(eq(localUsers.email, invite.email))
        .limit(1);
      return {
        email: invite.email,
        role: invite.role,
        salonName: salon?.name ?? "",
        // Quem já tem conta confirma com a senha atual (não cria outra)
        hasAccount: Boolean(account),
      };
    }),

  acceptInvite: publicQuery
    .input(
      z.object({
        token: z.uuid(),
        name: z.string().min(2).max(255).optional(),
        password: z.string().min(1).max(200),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();

      const invite = await db.query.salonInvites.findFirst({
        where: eq(salonInvites.token, input.token),
      });
      if (!invite || invite.status !== "pending") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Convite inválido ou já utilizado.",
        });
      }
      if (invite.expiresAt < new Date()) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Este convite expirou. Peça um novo convite ao responsável.",
        });
      }

      const [existing] = await db
        .select()
        .from(localUsers)
        .where(eq(localUsers.email, invite.email))
        .limit(1);

      // SEGURANÇA: o convite prova posse do link, NÃO posse da conta.
      // Conta existente → exige a senha atual dela (ou sessão da própria
      // conta) e nunca altera a senha. Antes, quem convidava lia o token e
      // trocava a senha de qualquer e-mail cadastrado.
      let newAccount: { name: string; passwordHash: string } | null = null;
      if (existing) {
        const sameSession = ctx.user?.id === existing.id;
        const validPassword =
          sameSession ||
          (await bcrypt.compare(input.password, existing.passwordHash));
        if (!validPassword) {
          throw new TRPCError({
            code: "UNAUTHORIZED",
            message:
              "Senha incorreta. Use a senha que você já usa para entrar no StudioFlow.",
          });
        }
      } else {
        if (!input.name) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Informe seu nome.",
          });
        }
        if (input.password.length < 8) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "A senha deve ter pelo menos 8 caracteres.",
          });
        }
        newAccount = {
          name: capitalizeWords(input.name),
          passwordHash: await bcrypt.hash(input.password, 12),
        };
      }

      const user = await db.transaction(async tx => {
        // Reserva o convite de forma atômica: dois aceites simultâneos não
        // passam juntos (o segundo não encontra mais status "pending").
        const claimed = await tx
          .update(salonInvites)
          .set({ status: "accepted" })
          .where(
            and(
              eq(salonInvites.id, invite.id),
              eq(salonInvites.status, "pending")
            )
          )
          .returning({ id: salonInvites.id });
        if (claimed.length === 0) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Convite inválido ou já utilizado.",
          });
        }

        let account = existing;
        if (account) {
          await tx
            .update(localUsers)
            .set({ lastSignInAt: new Date() })
            .where(eq(localUsers.id, account.id));
        } else if (newAccount) {
          [account] = await tx
            .insert(localUsers)
            .values({ email: invite.email, ...newAccount })
            .returning();
        }

        const attached = await attachUserToSalon(
          tx,
          invite.salonId,
          account.id,
          invite.role
        );
        if (!attached) {
          throw new TRPCError({
            code: "CONFLICT",
            message:
              "Esta conta já faz parte de outro estabelecimento. Peça para ser removido(a) de lá antes de aceitar.",
          });
        }
        return account;
      });

      await auditAction(
        "create",
        "salon_user",
        invite.salonId,
        user.id,
        user.id,
        undefined,
        { role: invite.role, via: "invite" }
      );

      setSessionCookie(
        ctx,
        await signToken({
          userId: user.id,
          email: user.email,
          passwordHash: user.passwordHash,
        })
      );

      return {
        success: true,
        user: { id: user.id, email: user.email, name: user.name },
        salonId: invite.salonId,
      };
    }),
});
