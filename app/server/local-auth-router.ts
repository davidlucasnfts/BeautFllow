import { z } from "zod";
import bcrypt from "bcryptjs";
import * as jose from "jose";
import crypto from "node:crypto";
import { createRouter, publicQuery, authedQuery } from "./middleware";
import { getDb } from "./queries/connection";
import { localUsers, passwordResetTokens } from "@db/schema";
import { eq, and, isNull, desc } from "drizzle-orm";
import { env } from "./lib/env";
import { TRPCError } from "@trpc/server";
import * as cookie from "cookie";
import { getSessionCookieOptions } from "./lib/cookies";
import { requestOrigin } from "./lib/origin";
import { Session } from "@contracts/constants";
import {
  passwordFingerprint,
  sessionMatchesPassword,
} from "./lib/session-fingerprint";
import {
  checkRateLimit,
  clearFailures,
  isLockedOut,
  registerFailure,
} from "./lib/rate-limit";

const JWT_ALG = "HS256";

export async function signToken(payload: {
  userId: number;
  email: string;
  passwordHash: string;
}): Promise<string> {
  const secret = new TextEncoder().encode(env.appSecret);
  return new jose.SignJWT({
    userId: payload.userId,
    email: payload.email,
    pwv: passwordFingerprint(payload.passwordHash),
  })
    .setProtectedHeader({ alg: JWT_ALG })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

async function verifyToken(
  token: string
): Promise<{ userId: number; email: string; pwv?: string } | null> {
  try {
    const secret = new TextEncoder().encode(env.appSecret);
    const { payload } = await jose.jwtVerify(token, secret, {
      algorithms: [JWT_ALG],
    });
    return payload as unknown as { userId: number; email: string; pwv?: string };
  } catch {
    return null;
  }
}

export function setSessionCookie(
  ctx: { req: Request; resHeaders: Headers },
  token: string
) {
  const cookieOpts = getSessionCookieOptions(ctx.req.headers);
  ctx.resHeaders.append(
    "Set-Cookie",
    cookie.serialize(Session.cookieName, token, {
      httpOnly: cookieOpts.httpOnly,
      path: cookieOpts.path,
      sameSite: cookieOpts.sameSite?.toLowerCase() as "lax" | "none",
      secure: cookieOpts.secure,
      maxAge: 7 * 24 * 60 * 60, // 7 dias
    })
  );
}

export async function authenticateLocalRequest(headers: Headers) {
  const cookies = headers.get("cookie") || "";
  const match = cookies.match(new RegExp(`${Session.cookieName}=([^;]+)`));
  const token = match?.[1];
  if (!token) return null;

  const claim = await verifyToken(token);
  if (!claim) return null;

  const db = getDb();
  const [row] = await db
    .select({
      id: localUsers.id,
      email: localUsers.email,
      name: localUsers.name,
      role: localUsers.role,
      unionId: localUsers.email,
      avatar: localUsers.name,
      createdAt: localUsers.createdAt,
      updatedAt: localUsers.updatedAt,
      lastSignInAt: localUsers.lastSignInAt,
      passwordHash: localUsers.passwordHash,
    })
    .from(localUsers)
    .where(eq(localUsers.id, claim.userId))
    .limit(1);

  if (!row) return null;
  // Sessão emitida antes da última troca de senha → inválida
  if (!sessionMatchesPassword(claim.pwv, row.passwordHash)) return null;

  const { passwordHash: _omit, ...user } = row;
  void _omit;
  return user;
}

const LOGIN_MAX_FAILURES = 10;
const LOGIN_LOCK_MS = 15 * 60 * 1000;
const loginKey = (email: string) => `login-fail:${email.trim().toLowerCase()}`;

export const localAuthRouter = createRouter({
  register: publicQuery
    .input(
      z.object({
        email: z.string().email(),
        password: z.string().min(8),
        name: z.string().min(2).optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = getDb();
      const existing = await db
        .select({ id: localUsers.id })
        .from(localUsers)
        .where(eq(localUsers.email, input.email))
        .limit(1);

      if (existing.length > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Email já cadastrado",
        });
      }

      const passwordHash = await bcrypt.hash(input.password, 12);

      const [user] = await db
        .insert(localUsers)
        .values({
          email: input.email,
          passwordHash,
          name: input.name ?? input.email.split("@")[0],
        })
        .returning();

      return { success: true, userId: user.id };
    }),

  login: publicQuery
    .input(
      z.object({
        email: z.string().email(),
        password: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      // Bloqueio por conta: 10 falhas em 15 min travam o e-mail, mesmo
      // que o atacante troque de IP
      const key = loginKey(input.email);
      if (isLockedOut(key, LOGIN_MAX_FAILURES)) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message:
            "Muitas tentativas para este e-mail. Aguarde 15 minutos ou recupere sua senha.",
        });
      }

      const db = getDb();
      const [user] = await db
        .select()
        .from(localUsers)
        .where(eq(localUsers.email, input.email))
        .limit(1);

      if (!user) {
        registerFailure(key, LOGIN_LOCK_MS);
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Email ou senha incorretos",
        });
      }

      const valid = await bcrypt.compare(input.password, user.passwordHash);
      if (!valid) {
        registerFailure(key, LOGIN_LOCK_MS);
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Email ou senha incorretos",
        });
      }
      clearFailures(key);

      // Atualiza lastSignInAt
      await db
        .update(localUsers)
        .set({ lastSignInAt: new Date() })
        .where(eq(localUsers.id, user.id));

      const token = await signToken({
        userId: user.id,
        email: user.email,
        passwordHash: user.passwordHash,
      });
      setSessionCookie(ctx, token);

      return {
        success: true,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      };
    }),

  changePassword: authedQuery
    .input(
      z.object({
        currentPassword: z.string().min(1),
        newPassword: z.string().min(8),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const [user] = await db
        .select()
        .from(localUsers)
        .where(eq(localUsers.id, ctx.user.id))
        .limit(1);

      if (!user) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Sessão inválida. Faça login novamente.",
        });
      }

      const valid = await bcrypt.compare(
        input.currentPassword,
        user.passwordHash
      );
      if (!valid) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Senha atual incorreta",
        });
      }

      const passwordHash = await bcrypt.hash(input.newPassword, 12);
      await db
        .update(localUsers)
        .set({ passwordHash })
        .where(eq(localUsers.id, user.id));

      // Senha nova derruba as outras sessões; este aparelho recebe sessão nova
      const token = await signToken({
        userId: user.id,
        email: user.email,
        passwordHash,
      });
      setSessionCookie(ctx, token);

      return { success: true };
    }),

  requestPasswordReset: publicQuery
    .input(z.object({ email: z.string().email() }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const [user] = await db
        .select()
        .from(localUsers)
        .where(eq(localUsers.email, input.email))
        .limit(1);

      // Resposta genérica: não revela se o e-mail existe no cadastro
      const genericResponse = {
        success: true as const,
        message: "Se este e-mail estiver cadastrado, enviamos o link de recuperação.",
      };
      if (!user) return genericResponse;
      // No máximo 3 e-mails de recuperação por hora para o mesmo endereço
      // (evita encher a caixa da vítima e gastar envios). Resposta igual.
      const resetLimit = checkRateLimit(
        `reset-mail:${user.email.toLowerCase()}`,
        3,
        60 * 60 * 1000
      );
      if (!resetLimit.allowed) return genericResponse;

      const token = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hora

      await db.insert(passwordResetTokens).values({
        userId: user.id,
        tokenHash,
        expiresAt,
      });

      const link = `${requestOrigin(ctx)}/redefinir-senha?token=${token}`;

      if (env.resendApiKey) {
        const { Resend } = await import("resend");
        const resend = new Resend(env.resendApiKey);
        const { error } = await resend.emails.send({
          from: env.resendFrom,
          to: user.email,
          subject: "Recuperação de senha — StudioFlow",
          text: `Você solicitou a recuperação de senha do StudioFlow.\n\nAbra este link para redefinir sua senha (válido por 1 hora):\n${link}\n\nSe não foi você, ignore este e-mail.`,
        });
        if (error) {
          throw new TRPCError({
            code: "INTERNAL_SERVER_ERROR",
            message: "Não foi possível enviar o e-mail. Tente novamente.",
          });
        }
      } else if (!env.isProduction) {
        // Dev sem serviço de e-mail configurado: o link fica no terminal
        console.log(`[password-reset] Link de recuperação: ${link}`);
      } else {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Serviço de e-mail não configurado.",
        });
      }

      return genericResponse;
    }),

  resetPassword: publicQuery
    .input(
      z.object({
        token: z.string().min(10),
        newPassword: z.string().min(8),
      })
    )
    .mutation(async ({ input }) => {
      const tokenHash = crypto
        .createHash("sha256")
        .update(input.token)
        .digest("hex");

      const db = getDb();
      const [row] = await db
        .select()
        .from(passwordResetTokens)
        .where(
          and(
            eq(passwordResetTokens.tokenHash, tokenHash),
            isNull(passwordResetTokens.usedAt)
          )
        )
        .orderBy(desc(passwordResetTokens.createdAt))
        .limit(1);

      if (!row || row.expiresAt < new Date()) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Link expirado ou inválido. Solicite um novo.",
        });
      }

      // Consome o link de forma atômica: duas requisições simultâneas com o
      // mesmo link não passam juntas
      const claimed = await db
        .update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(
          and(
            eq(passwordResetTokens.id, row.id),
            isNull(passwordResetTokens.usedAt)
          )
        )
        .returning({ id: passwordResetTokens.id });
      if (claimed.length === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Link expirado ou inválido. Solicite um novo.",
        });
      }

      const passwordHash = await bcrypt.hash(input.newPassword, 12);
      // Troca da senha invalida as sessões abertas (impressão da senha)
      await db
        .update(localUsers)
        .set({ passwordHash })
        .where(eq(localUsers.id, row.userId));
      // Outros links de recuperação pendentes do mesmo usuário deixam de valer
      await db
        .update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(
          and(
            eq(passwordResetTokens.userId, row.userId),
            isNull(passwordResetTokens.usedAt)
          )
        );

      return { success: true };
    }),

  // Mesma validação do contexto (inclui impressão da senha)
  me: publicQuery.query(async ({ ctx }) => {
    const user = await authenticateLocalRequest(ctx.req.headers);
    if (!user) return null;
    return { id: user.id, email: user.email, name: user.name, role: user.role };
  }),

  logout: publicQuery.mutation(async ({ ctx }) => {
    const cookieOpts = getSessionCookieOptions(ctx.req.headers);
    ctx.resHeaders.append(
      "Set-Cookie",
      cookie.serialize(Session.cookieName, "", {
        httpOnly: cookieOpts.httpOnly,
        path: cookieOpts.path,
        sameSite: cookieOpts.sameSite?.toLowerCase() as "lax" | "none",
        secure: cookieOpts.secure,
        maxAge: 0,
      })
    );
    return { success: true };
  }),
});
