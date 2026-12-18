/**
 * Rotas tRPC sensíveis (senha, convite, agendamento público).
 * - Servidor: só aceita UMA por requisição e aplica limite próprio por IP.
 * - Cliente: envia sempre fora do lote (httpLink), nunca agrupadas.
 */
export const SENSITIVE_PROCEDURES = [
  "localAuth.login",
  "localAuth.register",
  "localAuth.requestPasswordReset",
  "localAuth.resetPassword",
  "localAuth.changePassword",
  "invite.acceptInvite",
  "public.findClientByPhone",
  "public.book",
] as const;

export function isSensitiveProcedure(path: string): boolean {
  return (SENSITIVE_PROCEDURES as readonly string[]).includes(path);
}
