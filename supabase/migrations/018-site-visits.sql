-- 2026-12-18 — Contagem de visitas do site (funil: visita → cadastro → agendamento)
--
-- Só um contador por dia e por página. Sem cookie, sem IP, sem identificar
-- quem visitou (LGPD: não é dado pessoal). Funciona em qualquer hospedagem.
-- Acesso só pelo servidor (dono da tabela). anon/authenticated já não têm
-- permissão por padrão desde a 017; o RLS ligado é a segunda tranca.

CREATE TABLE IF NOT EXISTS "site_visits_daily" (
  "day"    DATE        NOT NULL,
  "page"   VARCHAR(32) NOT NULL,
  "visits" INTEGER     NOT NULL DEFAULT 0,
  PRIMARY KEY ("day", "page")
);

ALTER TABLE "site_visits_daily" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "site_visits_daily" FROM anon, authenticated;
