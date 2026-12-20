-- =============================================================================
-- Migration: Fix reserve_gemini_budget 42702 ambiguity + ensure public.reports
-- Safe & non-destructive: preserves all existing tables and rows.
-- =============================================================================

-- 1. Fix PostgreSQL 42702 ambiguity and enforce $5 daily budget limit.

CREATE OR REPLACE FUNCTION public.reserve_gemini_budget(
  p_usage_date date,
  p_estimated_cost numeric,
  p_daily_limit numeric DEFAULT 5.0
)
RETURNS TABLE (
  allowed boolean,
  estimated_cost_usd numeric,
  reserved_cost_usd numeric,
  request_count integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.llm_daily_usage%ROWTYPE;
BEGIN

  -- Validate estimated cost
  IF p_estimated_cost IS NULL OR p_estimated_cost < 0 THEN
    RAISE EXCEPTION 'p_estimated_cost must be non-negative';
  END IF;

  -- Enforce maximum daily budget of $5
  IF p_daily_limit IS NULL
     OR p_daily_limit <= 0
     OR p_daily_limit > 5.0 THEN
    RAISE EXCEPTION
      'Daily budget limit must be greater than 0 and at most 5 USD';
  END IF;

  -- Ensure daily usage row exists
  INSERT INTO public.llm_daily_usage AS u (usage_date)
  VALUES (p_usage_date)
  ON CONFLICT (usage_date) DO NOTHING;

  -- Lock the usage row
  SELECT u.*
  INTO v_row
  FROM public.llm_daily_usage AS u
  WHERE u.usage_date = p_usage_date
  FOR UPDATE;

  -- Check available budget
  IF (
    v_row.estimated_cost_usd
    + v_row.reserved_cost_usd
    + p_estimated_cost
  ) > p_daily_limit THEN

    RETURN QUERY
    SELECT
      false,
      v_row.estimated_cost_usd,
      v_row.reserved_cost_usd,
      v_row.request_count;

    RETURN;
  END IF;

  -- Reserve estimated cost
  UPDATE public.llm_daily_usage AS u
  SET
    reserved_cost_usd = u.reserved_cost_usd + p_estimated_cost,
    request_count = u.request_count + 1,
    updated_at = now()
  WHERE u.usage_date = p_usage_date
  RETURNING u.* INTO v_row;

  RETURN QUERY
  SELECT
    true,
    v_row.estimated_cost_usd,
    v_row.reserved_cost_usd,
    v_row.request_count;

END;
$$;


-- 2. Fix finalize_gemini_usage function

CREATE OR REPLACE FUNCTION public.finalize_gemini_usage(
  p_usage_date date,
  p_reserved_cost numeric,
  p_actual_cost numeric,
  p_input_tokens bigint DEFAULT 0,
  p_output_tokens bigint DEFAULT 0
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN

  UPDATE public.llm_daily_usage AS u
  SET
    reserved_cost_usd = GREATEST(
      0,
      u.reserved_cost_usd - GREATEST(0, p_reserved_cost)
    ),
    estimated_cost_usd = u.estimated_cost_usd
      + GREATEST(0, p_actual_cost),
    input_tokens = u.input_tokens
      + GREATEST(0, p_input_tokens),
    output_tokens = u.output_tokens
      + GREATEST(0, p_output_tokens),
    updated_at = now()
  WHERE u.usage_date = p_usage_date;

END;
$$;


-- 3. Function permissions

REVOKE ALL ON FUNCTION
  public.reserve_gemini_budget(date, numeric, numeric)
FROM PUBLIC;

REVOKE ALL ON FUNCTION
  public.finalize_gemini_usage(date, numeric, numeric, bigint, bigint)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
  public.reserve_gemini_budget(date, numeric, numeric)
TO service_role;

GRANT EXECUTE ON FUNCTION
  public.finalize_gemini_usage(date, numeric, numeric, bigint, bigint)
TO service_role;


-- 4. Ensure public.reports table exists

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_slug text NOT NULL UNIQUE,
  total_current_monthly_cost numeric(12, 2)
    NOT NULL CHECK (total_current_monthly_cost >= 0),
  total_optimized_monthly_cost numeric(12, 2)
    NOT NULL CHECK (total_optimized_monthly_cost >= 0),
  total_monthly_savings numeric(12, 2)
    NOT NULL CHECK (total_monthly_savings >= 0),
  total_annual_savings numeric(12, 2)
    NOT NULL CHECK (total_annual_savings >= 0),
  savings_percentage numeric(6, 2)
    NOT NULL CHECK (
      savings_percentage >= 0
      AND savings_percentage <= 100
    ),
  savings_by_lever jsonb NOT NULL,
  workloads_summary jsonb NOT NULL,
  pricing_last_updated text,
  created_at timestamptz NOT NULL DEFAULT now()
);


-- 5. Reports index

CREATE INDEX IF NOT EXISTS reports_public_slug_idx
ON public.reports (public_slug);


-- 6. Reports security

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.reports
TO service_role;


-- 7. Reload PostgREST schema cache

NOTIFY pgrst, 'reload schema';


-- =============================================================================
-- MIGRATION COMPLETE
-- =============================================================================