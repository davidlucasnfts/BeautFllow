import { sql } from "drizzle-orm";
import { getDb } from "./connection";

/** Páginas contadas no funil (lista fechada: nada vem livre do navegador). */
export const FUNNEL_PAGES = ["home", "cadastro"] as const;
export type FunnelPage = (typeof FUNNEL_PAGES)[number];

/** Soma 1 visita à página no dia de hoje (horário de Brasília). */
export async function trackVisit(page: FunnelPage) {
  const db = getDb();
  await db.execute(sql`
    INSERT INTO site_visits_daily ("day", "page", "visits")
    VALUES ((now() AT TIME ZONE 'America/Sao_Paulo')::date, ${page}, 1)
    ON CONFLICT ("day", "page")
    DO UPDATE SET "visits" = site_visits_daily."visits" + 1
  `);
}

export type FunnelWeek = {
  weekStart: string;
  homeVisits: number;
  signupVisits: number;
  accounts: number;
  salons: number;
  firstBookings: number;
};

export type FunnelSummary = {
  weeks: FunnelWeek[];
  /** mediana de dias entre criar o estabelecimento e o 1º agendamento */
  medianDaysToFirstBooking: number | null;
};

/**
 * Funil semanal das últimas `weeks` semanas (segunda a domingo):
 * visitas na página inicial → abriu o cadastro → criou conta →
 * criou o estabelecimento → fez o primeiro agendamento.
 */
export async function getFunnelSummary(weeks = 8): Promise<FunnelSummary> {
  const db = getDb();
  const rows = (await db.execute(sql`
    WITH wk AS (
      SELECT generate_series(
        date_trunc('week', (now() AT TIME ZONE 'America/Sao_Paulo')::date) - ((${weeks} - 1) * interval '1 week'),
        date_trunc('week', (now() AT TIME ZONE 'America/Sao_Paulo')::date),
        interval '1 week'
      )::date AS w
    ),
    visits AS (
      SELECT date_trunc('week', "day")::date AS w,
             SUM("visits") FILTER (WHERE "page" = 'home')     AS home,
             SUM("visits") FILTER (WHERE "page" = 'cadastro') AS cadastro
      FROM site_visits_daily GROUP BY 1
    ),
    accounts AS (
      SELECT date_trunc('week', created_at)::date AS w, COUNT(*) AS n
      FROM local_users GROUP BY 1
    ),
    salons_w AS (
      SELECT date_trunc('week', "createdAt")::date AS w, COUNT(*) AS n
      FROM salons GROUP BY 1
    ),
    first_booking AS (
      SELECT date_trunc('week', MIN(a."createdAt"))::date AS w
      FROM appointments a GROUP BY a."salonId"
    ),
    first_w AS (SELECT w, COUNT(*) AS n FROM first_booking GROUP BY 1)
    SELECT to_char(wk.w, 'YYYY-MM-DD') AS "weekStart",
           COALESCE(v.home, 0)::int     AS "homeVisits",
           COALESCE(v.cadastro, 0)::int AS "signupVisits",
           COALESCE(ac.n, 0)::int       AS "accounts",
           COALESCE(s.n, 0)::int        AS "salons",
           COALESCE(f.n, 0)::int        AS "firstBookings"
    FROM wk
    LEFT JOIN visits v    ON v.w = wk.w
    LEFT JOIN accounts ac ON ac.w = wk.w
    LEFT JOIN salons_w s  ON s.w = wk.w
    LEFT JOIN first_w f   ON f.w = wk.w
    ORDER BY wk.w DESC
  `)) as unknown as FunnelWeek[];

  const [median] = (await db.execute(sql`
    SELECT percentile_cont(0.5) WITHIN GROUP (
             ORDER BY EXTRACT(EPOCH FROM (fb.first_at - s."createdAt")) / 86400
           ) AS days
    FROM salons s
    JOIN (SELECT "salonId", MIN("createdAt") AS first_at
          FROM appointments GROUP BY "salonId") fb ON fb."salonId" = s.id
  `)) as unknown as { days: number | string | null }[];

  return {
    weeks: Array.from(rows),
    medianDaysToFirstBooking:
      median?.days == null ? null : Math.round(Number(median.days) * 10) / 10,
  };
}
