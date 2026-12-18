import crypto from "node:crypto";
import { env } from "./env";

/**
 * "Impressão" da senha atual guardada dentro da sessão (JWT). Quando a senha
 * muda (troca ou recuperação), a impressão muda e TODAS as sessões antigas
 * deixam de valer — inclusive um cookie roubado. Não revela a senha nem o
 * hash (HMAC com o segredo do app).
 */
export function passwordFingerprint(
  passwordHash: string,
  secret: string = env.appSecret
): string {
  return crypto
    .createHmac("sha256", secret)
    .update(passwordHash)
    .digest("base64url")
    .slice(0, 22);
}

/** true se a sessão foi emitida com a senha atual do usuário */
export function sessionMatchesPassword(
  claimFingerprint: string | undefined,
  currentPasswordHash: string,
  secret: string = env.appSecret
): boolean {
  if (!claimFingerprint) return false;
  const expected = passwordFingerprint(currentPasswordHash, secret);
  const a = Buffer.from(claimFingerprint);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
