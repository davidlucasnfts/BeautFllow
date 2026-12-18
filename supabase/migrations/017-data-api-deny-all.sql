-- 2026-12-09 — Data API do Supabase: negação total para anon/authenticated
--
-- STATUS: aplicada e validada no banco de TESTE (studioflow-teste) em 12/12/2026.
--         Aplicada em PRODUÇÃO em 18/12/2026 (aprovada pelo David, com backup do mesmo dia).
--         Nota: em produção as 14 policies e a função já não existiam (os DROP só avisaram).
--         Detalhes: docs/testes/seguranca-2026-12-09.md
--
-- Por quê: o app NÃO usa a Data API (/rest/v1). O navegador fala só com o servidor
-- (tRPC) e o servidor entra no banco como o dono (postgres, bypassrls = true), então
-- o RLS nunca vale para ele. Mesmo assim, auditoria de 09/12/2026 mostrou que:
--   * anon e authenticated têm TODOS os privilégios (inclusive INSERT/UPDATE/DELETE/
--     TRUNCATE) em todas as tabelas de public; a única barreira é o RLS;
--   * 14 policies "tenant_isolation_*" valem para {public} e dependem da variável
--     app.current_salon_id, que o app nunca define (isolamento só no papel);
--   * public.user_has_salon_access() é SECURITY DEFINER sem search_path, quebrada
--     e executável por anon;
--   * 5 tabelas têm RLS ligado no banco mas sem registro nas migrations.
-- Efeito: não afeta o app. Quem usa só a chave anon fica sem acesso a nada em public.
--
-- Idempotente: pode rodar mais de uma vez.
-- Não altera nem apaga nenhum dado.

BEGIN;

-- 1) Policies antigas (dependiam de variável de sessão que o app nunca usa)
DROP POLICY IF EXISTS tenant_isolation_clients            ON public.clients;
DROP POLICY IF EXISTS tenant_isolation_services           ON public.services;
DROP POLICY IF EXISTS tenant_isolation_professionals      ON public.professionals;
DROP POLICY IF EXISTS tenant_isolation_appointments       ON public.appointments;
DROP POLICY IF EXISTS tenant_isolation_communications     ON public.communications;
DROP POLICY IF EXISTS tenant_isolation_financial          ON public.financial_records;
DROP POLICY IF EXISTS tenant_isolation_consent_forms      ON public.consent_forms;
DROP POLICY IF EXISTS tenant_isolation_consent_signatures ON public.consent_signatures;
DROP POLICY IF EXISTS tenant_isolation_salon_users        ON public.salon_users;
DROP POLICY IF EXISTS tenant_isolation_salons             ON public.salons;
DROP POLICY IF EXISTS tenant_isolation_products           ON public.products;
DROP POLICY IF EXISTS tenant_isolation_stock_movements    ON public.stock_movements;
DROP POLICY IF EXISTS tenant_isolation_salon_invites      ON public.salon_invites;
DROP POLICY IF EXISTS tenant_isolation_push_subscriptions ON public.push_subscriptions;

-- 2) Função não usada, quebrada (uuid -> bigint) e SECURITY DEFINER sem search_path
DROP FUNCTION IF EXISTS public.user_has_salon_access(bigint);

-- 3) Registra no repositório o RLS que já está ligado no banco real
--    (sem isto, um banco recriado pelas migrations ficaria com estas 5 tabelas abertas)
ALTER TABLE public.users                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.local_users           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_reset_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professional_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_follow_ups     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs            ENABLE ROW LEVEL SECURITY;

-- 4) anon/authenticated sem nenhum privilégio no schema public
REVOKE ALL ON ALL TABLES    IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- 5) Tabelas/sequences/funções criadas no futuro (pelo dono postgres) já nascem fechadas
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES    FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

COMMIT;
