/**
 * Rate limiting simples em memória (suficiente para MVP/serverless).
 * Para escalar, migrar para Redis.
 */

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

// Limpeza periódica para evitar memory leak
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store.entries()) {
    if (entry.resetAt < now) {
      store.delete(key);
    }
  }
}, 60_000);

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || entry.resetAt < now) {
    // Nova janela
    const resetAt = now + windowMs;
    store.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: maxRequests - 1, resetAt };
  }

  if (entry.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }

  entry.count++;
  return {
    allowed: true,
    remaining: maxRequests - entry.count,
    resetAt: entry.resetAt,
  };
}

/**
 * Bloqueio por CONTA (não por IP): conta só as falhas. Quem troca de IP
 * continua bloqueado naquele e-mail. Em memória por instância — reduz
 * força bruta mesmo sem Redis; para garantia global, migrar para store
 * compartilhado.
 */
export function isLockedOut(key: string, maxFailures: number): boolean {
  const entry = store.get(key);
  if (!entry || entry.resetAt < Date.now()) return false;
  return entry.count >= maxFailures;
}

export function registerFailure(key: string, windowMs: number): void {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || entry.resetAt < now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  entry.count++;
}

export function clearFailures(key: string): void {
  store.delete(key);
}
