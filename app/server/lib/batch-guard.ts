/**
 * Proteção contra "tentativas em lote" no tRPC.
 *
 * O tRPC aceita várias chamadas numa única requisição HTTP
 * (/api/trpc/a,b,c?batch=1). O limite por IP conta REQUISIÇÕES, então sem
 * esta trava um único POST levava centenas de tentativas de senha.
 * Regra: rotas sensíveis só podem ir SOZINHAS na requisição.
 */
import { isSensitiveProcedure } from "@contracts/sensitive-procedures";

/** Lista os procedimentos chamados a partir do caminho da requisição. */
export function proceduresFromPath(pathname: string): string[] {
  const marker = "/api/trpc/";
  const idx = pathname.indexOf(marker);
  if (idx === -1) return [];
  const rest = pathname.slice(idx + marker.length);
  let decoded = rest;
  try {
    decoded = decodeURIComponent(rest);
  } catch {
    // caminho malformado: usa como veio (o tRPC recusa depois)
  }
  return decoded
    .split(",")
    .map(p => p.trim())
    .filter(Boolean);
}

/** Procedimentos sensíveis presentes na requisição. */
export function sensitiveProceduresIn(pathname: string): string[] {
  return proceduresFromPath(pathname).filter(isSensitiveProcedure);
}

/**
 * true quando a requisição deve ser recusada: há rota sensível e ela não
 * está sozinha (repetida ou agrupada com outras).
 */
export function isAbusiveBatch(pathname: string): boolean {
  const procs = proceduresFromPath(pathname);
  return procs.length > 1 && procs.some(isSensitiveProcedure);
}
