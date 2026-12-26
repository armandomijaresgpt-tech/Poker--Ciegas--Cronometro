export const SUPABASE_SETUP_SQL = `-- ============================================================================
-- MesaPoker / Bunker Tenerife — Esquema completo y seguro para Supabase
-- Ejecuta este script una sola vez en Supabase -> SQL Editor -> New Query
-- Compatible con: torneos guardados, jugadores, premios auto/manual,
-- rebuys/add-ons con precio variable, ligas, historial y ajustes.
-- ============================================================================

-- 0. Extensión necesaria para gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Tabla principal de espacios de trabajo por usuario
CREATE TABLE IF NOT EXISTS public.poker_workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_name text NOT NULL DEFAULT 'Mi Club de Póker'
    CHECK (char_length(workspace_name) BETWEEN 1 AND 120),
  state_json jsonb NOT NULL
    CHECK (jsonb_typeof(state_json) = 'object' AND pg_column_size(state_json) <= 2097152),
  client_updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Índice para búsquedas rápidas por usuario
CREATE INDEX IF NOT EXISTS poker_workspaces_user_id_idx
  ON public.poker_workspaces (user_id);

-- 3. Trigger seguro para mantener updated_at actualizado automáticamente
CREATE OR REPLACE FUNCTION public.set_poker_workspace_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_poker_workspaces_updated_at ON public.poker_workspaces;
CREATE TRIGGER trg_poker_workspaces_updated_at
  BEFORE UPDATE ON public.poker_workspaces
  FOR EACH ROW
  EXECUTE FUNCTION public.set_poker_workspace_updated_at();

-- 4. Seguridad estricta: Row Level Security (RLS) + Privilegios mínimos
ALTER TABLE public.poker_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poker_workspaces FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.poker_workspaces FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.poker_workspaces TO authenticated;

DROP POLICY IF EXISTS "poker_workspaces_select_own" ON public.poker_workspaces;
CREATE POLICY "poker_workspaces_select_own"
  ON public.poker_workspaces FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "poker_workspaces_insert_own" ON public.poker_workspaces;
CREATE POLICY "poker_workspaces_insert_own"
  ON public.poker_workspaces FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "poker_workspaces_update_own" ON public.poker_workspaces;
CREATE POLICY "poker_workspaces_update_own"
  ON public.poker_workspaces FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "poker_workspaces_delete_own" ON public.poker_workspaces;
CREATE POLICY "poker_workspaces_delete_own"
  ON public.poker_workspaces FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- 5. Recargar caché de API PostgREST
NOTIFY pgrst, 'reload schema';`;
