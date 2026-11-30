-- ==============================================================================
-- Migration: Reativação e Correção Completa do Sistema de Analytics
-- Sistema Imobiliário Michele Folster
-- ==============================================================================

-- 1. Garante que a tabela public.site_analytics existe com todas as colunas
CREATE TABLE IF NOT EXISTS public.site_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text NOT NULL,
  event_type text NOT NULL,
  page_path text NOT NULL,
  property_id uuid,
  traffic_source text DEFAULT 'Acesso Direto',
  referrer text,
  user_agent text,
  duration_seconds integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Adiciona colunas que possam estar ausentes em instâncias anteriores
ALTER TABLE public.site_analytics ADD COLUMN IF NOT EXISTS traffic_source text DEFAULT 'Acesso Direto';
ALTER TABLE public.site_analytics ADD COLUMN IF NOT EXISTS referrer text;
ALTER TABLE public.site_analytics ADD COLUMN IF NOT EXISTS user_agent text;
ALTER TABLE public.site_analytics ADD COLUMN IF NOT EXISTS duration_seconds integer NOT NULL DEFAULT 0;
ALTER TABLE public.site_analytics ADD COLUMN IF NOT EXISTS property_id uuid;

-- 3. Índices de performance para consultas ágeis no dashboard
CREATE INDEX IF NOT EXISTS site_analytics_created_at_idx ON public.site_analytics(created_at);
CREATE INDEX IF NOT EXISTS site_analytics_property_id_idx ON public.site_analytics(property_id);
CREATE INDEX IF NOT EXISTS site_analytics_event_type_idx ON public.site_analytics(event_type);
CREATE INDEX IF NOT EXISTS site_analytics_session_id_idx ON public.site_analytics(session_id);

-- 4. Função segura (SECURITY DEFINER) para atualização de tempo de permanência
CREATE OR REPLACE FUNCTION public.update_analytics_duration(_id uuid, _seconds integer)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
  UPDATE public.site_analytics
  SET duration_seconds = LEAST(GREATEST(_seconds, 0), 86400)
  WHERE id = _id
    AND event_type = 'page_view'
    AND created_at > now() - interval '1 day'
    AND _seconds > duration_seconds;
$$;

-- 5. Concede permissões nas tabelas e funções
GRANT ALL ON TABLE public.site_analytics TO service_role;
GRANT INSERT, UPDATE ON TABLE public.site_analytics TO anon, authenticated;
GRANT SELECT ON TABLE public.site_analytics TO authenticated;

GRANT EXECUTE ON FUNCTION public.update_analytics_duration(uuid, integer) TO anon, authenticated, service_role;

-- 6. Configuração de Row Level Security (RLS)
ALTER TABLE public.site_analytics ENABLE ROW LEVEL SECURITY;

-- Permite INSERT de métricas de visitantes (bloqueando caminhos administrativos)
DROP POLICY IF EXISTS "analytics_public_insert" ON public.site_analytics;
DROP POLICY IF EXISTS "analytics public insert" ON public.site_analytics;
CREATE POLICY "analytics_public_insert" ON public.site_analytics
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    duration_seconds = 0
    AND page_path NOT LIKE '/admin%'
    AND page_path NOT LIKE '/auth%'
    AND page_path NOT LIKE '/login%'
  );

-- Permite UPDATE de duration_seconds pelo próprio visitante ou função
DROP POLICY IF EXISTS "analytics_public_update" ON public.site_analytics;
CREATE POLICY "analytics_public_update" ON public.site_analytics
  FOR UPDATE TO anon, authenticated
  USING (event_type = 'page_view' AND created_at > now() - interval '1 day')
  WITH CHECK (duration_seconds >= 0 AND duration_seconds <= 86400);

-- Permite SELECT apenas para usuários autenticados da equipe
DROP POLICY IF EXISTS "analytics_staff_read" ON public.site_analytics;
DROP POLICY IF EXISTS "analytics staff read" ON public.site_analytics;
CREATE POLICY "analytics_staff_read" ON public.site_analytics
  FOR SELECT TO authenticated
  USING (true);
