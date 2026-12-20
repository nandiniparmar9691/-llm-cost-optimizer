-- =============================================================================
-- Meterline LLM Cost Optimizer — Day 5 Supabase PostgreSQL Schema
-- Run this entire script in the Supabase Dashboard -> SQL Editor.
-- Safe to re-run (uses IF NOT EXISTS / CREATE OR REPLACE).
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Leads Table (Private — Backend Secret Key Only)
-- -----------------------------------------------------------------------------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  company_name text,
  role text,
  monthly_llm_spend_band text,
  monthly_savings numeric(12, 2) not null check (monthly_savings >= 0),
  current_monthly_spend numeric(12, 2) not null check (current_monthly_spend >= 0),
  optimized_monthly_spend numeric(12, 2) not null check (optimized_monthly_spend >= 0),
  report_url text,
  is_price_watch boolean not null default false,
  created_at timestamptz not null default now()
);

-- Prevent duplicate submissions for the same email (case-insensitive)
create unique index if not exists leads_email_lower_uidx
  on public.leads (lower(email));

-- Enable Row Level Security (RLS) with NO public/anon policies so private
-- lead records cannot be read or written from frontend/browser keys.
alter table public.leads enable row level security;

-- -----------------------------------------------------------------------------
-- 2. Persistent Daily Gemini Budget Table ($5/day Hard Cap)
-- -----------------------------------------------------------------------------
create table if not exists public.llm_daily_usage (
  usage_date date primary key,
  request_count integer not null default 0 check (request_count >= 0),
  input_tokens bigint not null default 0 check (input_tokens >= 0),
  output_tokens bigint not null default 0 check (output_tokens >= 0),
  estimated_cost_usd numeric(12, 6) not null default 0 check (estimated_cost_usd >= 0),
  reserved_cost_usd numeric(12, 6) not null default 0 check (reserved_cost_usd >= 0),
  updated_at timestamptz not null default now()
);

alter table public.llm_daily_usage enable row level security;

-- -----------------------------------------------------------------------------
-- 3. Atomic Budget Reservation & Finalization Functions (Concurrency-Safe)
-- -----------------------------------------------------------------------------
create or replace function public.reserve_gemini_budget(
  p_usage_date date,
  p_estimated_cost numeric,
  p_daily_limit numeric default 5.0
)
returns table (
  allowed boolean,
  estimated_cost_usd numeric,
  reserved_cost_usd numeric,
  request_count integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.llm_daily_usage%rowtype;
begin
  if p_estimated_cost < 0 then
    raise exception 'p_estimated_cost must be non-negative';
  end if;

  insert into public.llm_daily_usage as u (usage_date)
  values (p_usage_date)
  on conflict (usage_date) do nothing;

  select u.*
  into v_row
  from public.llm_daily_usage as u
  where u.usage_date = p_usage_date
  for update;

  if (v_row.estimated_cost_usd + v_row.reserved_cost_usd + p_estimated_cost) > p_daily_limit then
    return query
    select false, v_row.estimated_cost_usd, v_row.reserved_cost_usd, v_row.request_count;
    return;
  end if;

  update public.llm_daily_usage as u
  set
    reserved_cost_usd = u.reserved_cost_usd + p_estimated_cost,
    request_count = u.request_count + 1,
    updated_at = now()
  where u.usage_date = p_usage_date
  returning u.* into v_row;

  return query
  select true, v_row.estimated_cost_usd, v_row.reserved_cost_usd, v_row.request_count;
end;
$$;

create or replace function public.finalize_gemini_usage(
  p_usage_date date,
  p_reserved_cost numeric,
  p_actual_cost numeric,
  p_input_tokens bigint default 0,
  p_output_tokens bigint default 0
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.llm_daily_usage as u
  set
    reserved_cost_usd = greatest(0, u.reserved_cost_usd - greatest(0, p_reserved_cost)),
    estimated_cost_usd = u.estimated_cost_usd + greatest(0, p_actual_cost),
    input_tokens = u.input_tokens + greatest(0, p_input_tokens),
    output_tokens = u.output_tokens + greatest(0, p_output_tokens),
    updated_at = now()
  where u.usage_date = p_usage_date;
end;
$$;

-- Restrict RPC execution to backend secret/service_role only
revoke all on function public.reserve_gemini_budget(date, numeric, numeric) from public;
revoke all on function public.finalize_gemini_usage(date, numeric, numeric, bigint, bigint) from public;
grant execute on function public.reserve_gemini_budget(date, numeric, numeric) to service_role;
grant execute on function public.finalize_gemini_usage(date, numeric, numeric, bigint, bigint) to service_role;

-- -----------------------------------------------------------------------------
-- 4. Public Shareable Reports Table (Privacy-Safe — No Email / Company / Leads)
-- -----------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  public_slug text not null unique,
  total_current_monthly_cost numeric(12, 2) not null check (total_current_monthly_cost >= 0),
  total_optimized_monthly_cost numeric(12, 2) not null check (total_optimized_monthly_cost >= 0),
  total_monthly_savings numeric(12, 2) not null check (total_monthly_savings >= 0),
  total_annual_savings numeric(12, 2) not null check (total_annual_savings >= 0),
  savings_percentage numeric(6, 2) not null check (savings_percentage >= 0 and savings_percentage <= 100),
  savings_by_lever jsonb not null,
  workloads_summary jsonb not null,
  pricing_last_updated text,
  created_at timestamptz not null default now()
);

create index if not exists reports_public_slug_idx
  on public.reports (public_slug);

-- Enable Row Level Security (RLS) so all reads go through our sanitized backend API
alter table public.reports enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.reports to service_role;

-- Refresh PostgREST schema cache so new/updated tables & RPCs appear immediately
notify pgrst, 'reload schema';

