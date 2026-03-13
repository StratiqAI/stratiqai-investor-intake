-- StratiqAI Investor Intake — baseline schema (multi-tenant, subscriber_id scoping)
-- Core: stratiqai_subscribers → companies → participants → transcripts
-- Extraction: experience, investment_criteria, geographic_locations, asset_types (table), capital_availability, decision_process, key_quotes, motivation
-- RLS on all subscriber-scoped tables

-- =============================================================================
-- HELPER: resolve subscriber from JWT (app_metadata.subscriber_id)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.auth_subscriber_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(
    (auth.jwt() -> 'app_metadata' ->> 'subscriber_id')::uuid,
    (auth.jwt() ->> 'subscriber_id')::uuid
  );
$$;

COMMENT ON FUNCTION public.auth_subscriber_id() IS 'Returns subscriber_id from JWT for RLS. Set app_metadata.subscriber_id or subscriber_id in JWT for authenticated users.';

-- =============================================================================
-- CORE TABLES
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.stratiqai_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE,
  subscription_status text DEFAULT 'active' CHECK (subscription_status IN ('active', 'trialing', 'past_due', 'cancelled')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

COMMENT ON TABLE public.stratiqai_subscribers IS 'Paying StratiqAI accounts (brokers, investment firms, banks). All other data is scoped by subscriber_id.';

CREATE TABLE IF NOT EXISTS public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscriber_id uuid NOT NULL REFERENCES public.stratiqai_subscribers(id) ON DELETE CASCADE,
  name text NOT NULL,
  org_type text CHECK (org_type IN ('family_office', 'institutional', 'syndicator', 'fund', 'other')),
  approximate_aum_band text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

COMMENT ON TABLE public.companies IS 'Investing companies; belong to a subscriber. Optional for participants (null = individual investor).';

CREATE TABLE IF NOT EXISTS public.participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscriber_id uuid NOT NULL REFERENCES public.stratiqai_subscribers(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  name text NOT NULL,
  email text,
  role_title text,
  role_classification text CHECK (role_classification IN ('capital_allocator', 'principal', 'family_office', 'institutional', 'lp', 'other')),
  interview_status text DEFAULT 'pending' CHECK (interview_status IN ('pending', 'in_progress', 'completed', 'needs_followup')),
  interview_started_at timestamptz,
  interview_completed_at timestamptz,
  narrative_insights text,
  years_in_cre numeric,
  aum_band text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

COMMENT ON TABLE public.participants IS 'Intake interviewees. One row per person; company_id null for individual investors.';
COMMENT ON COLUMN public.participants.company_id IS 'Nullable: individual investors have no investing company.';

CREATE TABLE IF NOT EXISTS public.transcripts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  total_exchanges integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  extraction_status text CHECK (extraction_status IN ('in_progress', 'completed'))
);

COMMENT ON COLUMN public.transcripts.extraction_status IS 'Idempotency guard: null -> in_progress -> completed.';

-- =============================================================================
-- EXTRACTION TABLES (all participant_id + subscriber_id)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.experience (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  subscriber_id uuid NOT NULL REFERENCES public.stratiqai_subscribers(id) ON DELETE CASCADE,
  asset_types text[] DEFAULT '{}',
  geographic_focus text[] DEFAULT '{}',
  years_in_cre numeric,
  typical_hold_period text,
  typical_deal_size_band text,
  prior_roles text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.investment_criteria (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  subscriber_id uuid NOT NULL REFERENCES public.stratiqai_subscribers(id) ON DELETE CASCADE,
  target_irr_min numeric,
  target_irr_max numeric,
  equity_multiple_min numeric,
  risk_tolerance text CHECK (risk_tolerance IN ('core', 'value_add', 'opportunistic', 'other')),
  min_check_size numeric,
  max_check_size numeric,
  preferred_structures text[] DEFAULT '{}',
  required_asset_types text[] DEFAULT '{}',
  preferred_asset_types text[] DEFAULT '{}',
  required_regions text[] DEFAULT '{}',
  preferred_regions text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.geographic_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  subscriber_id uuid NOT NULL REFERENCES public.stratiqai_subscribers(id) ON DELETE CASCADE,
  region_or_msa text NOT NULL,
  requirement_level text NOT NULL CHECK (requirement_level IN ('required', 'preferred', 'excluded')),
  notes text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.investor_asset_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  subscriber_id uuid NOT NULL REFERENCES public.stratiqai_subscribers(id) ON DELETE CASCADE,
  asset_type text NOT NULL,
  sub_type text,
  min_size numeric,
  max_size numeric,
  requirement_level text CHECK (requirement_level IN ('required', 'preferred')),
  notes text,
  created_at timestamptz DEFAULT now()
);

COMMENT ON TABLE public.investor_asset_types IS 'Asset type criteria per participant; requirement_level for matching (required vs preferred).';

CREATE TABLE IF NOT EXISTS public.capital_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  subscriber_id uuid NOT NULL REFERENCES public.stratiqai_subscribers(id) ON DELETE CASCADE,
  dry_powder_band text,
  timeline_to_deploy text,
  co_invest_preference text,
  lp_preference text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.decision_process (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  subscriber_id uuid NOT NULL REFERENCES public.stratiqai_subscribers(id) ON DELETE CASCADE,
  who_decides text[] DEFAULT '{}',
  typical_timeline_days integer,
  key_drivers text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.key_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  subscriber_id uuid NOT NULL REFERENCES public.stratiqai_subscribers(id) ON DELETE CASCADE,
  quote text NOT NULL,
  context text,
  significance text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.motivation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
  subscriber_id uuid NOT NULL REFERENCES public.stratiqai_subscribers(id) ON DELETE CASCADE,
  trigger_event text,
  urgency_level text,
  what_they_need text,
  previous_attempts text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

-- Optional: organization-level context for Barbara (like PropTech company_context)
CREATE TABLE IF NOT EXISTS public.organization_context (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscriber_id uuid NOT NULL REFERENCES public.stratiqai_subscribers(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.companies(id) ON DELETE CASCADE,
  context_text text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- =============================================================================
-- UPDATED_AT TRIGGER
-- =============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stratiqai_subscribers_updated_at ON public.stratiqai_subscribers;
CREATE TRIGGER stratiqai_subscribers_updated_at BEFORE UPDATE ON public.stratiqai_subscribers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS companies_updated_at ON public.companies;
CREATE TRIGGER companies_updated_at BEFORE UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS participants_updated_at ON public.participants;
CREATE TRIGGER participants_updated_at BEFORE UPDATE ON public.participants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS transcripts_updated_at ON public.transcripts;
CREATE TRIGGER transcripts_updated_at BEFORE UPDATE ON public.transcripts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS organization_context_updated_at ON public.organization_context;
CREATE TRIGGER organization_context_updated_at BEFORE UPDATE ON public.organization_context
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- =============================================================================
-- RLS (subscriber-scoped; service_role bypasses)
-- =============================================================================
ALTER TABLE public.stratiqai_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experience ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investment_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.geographic_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investor_asset_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capital_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.decision_process ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.key_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.motivation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_context ENABLE ROW LEVEL SECURITY;

-- Subscribers: users can read their own subscriber row (where id = auth_subscriber_id())
CREATE POLICY "subscribers_select_own" ON public.stratiqai_subscribers
  FOR SELECT USING (id = public.auth_subscriber_id());

-- Companies: subscriber-scoped
CREATE POLICY "companies_select" ON public.companies
  FOR SELECT USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "companies_insert" ON public.companies
  FOR INSERT WITH CHECK (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "companies_update" ON public.companies
  FOR UPDATE USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "companies_delete" ON public.companies
  FOR DELETE USING (subscriber_id = public.auth_subscriber_id());

-- Participants: subscriber-scoped
CREATE POLICY "participants_select" ON public.participants
  FOR SELECT USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "participants_insert" ON public.participants
  FOR INSERT WITH CHECK (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "participants_update" ON public.participants
  FOR UPDATE USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "participants_delete" ON public.participants
  FOR DELETE USING (subscriber_id = public.auth_subscriber_id());

-- Transcripts: via participant (subscriber_id from participants)
CREATE POLICY "transcripts_select" ON public.transcripts
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.participants p WHERE p.id = transcripts.participant_id AND p.subscriber_id = public.auth_subscriber_id())
  );
CREATE POLICY "transcripts_insert" ON public.transcripts
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.participants p WHERE p.id = transcripts.participant_id AND p.subscriber_id = public.auth_subscriber_id())
  );
CREATE POLICY "transcripts_update" ON public.transcripts
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.participants p WHERE p.id = transcripts.participant_id AND p.subscriber_id = public.auth_subscriber_id())
  );
CREATE POLICY "transcripts_delete" ON public.transcripts
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.participants p WHERE p.id = transcripts.participant_id AND p.subscriber_id = public.auth_subscriber_id())
  );

-- Extraction tables: subscriber-scoped
CREATE POLICY "experience_select" ON public.experience FOR SELECT USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "experience_insert" ON public.experience FOR INSERT WITH CHECK (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "experience_update" ON public.experience FOR UPDATE USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "experience_delete" ON public.experience FOR DELETE USING (subscriber_id = public.auth_subscriber_id());

CREATE POLICY "investment_criteria_select" ON public.investment_criteria FOR SELECT USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "investment_criteria_insert" ON public.investment_criteria FOR INSERT WITH CHECK (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "investment_criteria_update" ON public.investment_criteria FOR UPDATE USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "investment_criteria_delete" ON public.investment_criteria FOR DELETE USING (subscriber_id = public.auth_subscriber_id());

CREATE POLICY "geographic_locations_select" ON public.geographic_locations FOR SELECT USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "geographic_locations_insert" ON public.geographic_locations FOR INSERT WITH CHECK (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "geographic_locations_update" ON public.geographic_locations FOR UPDATE USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "geographic_locations_delete" ON public.geographic_locations FOR DELETE USING (subscriber_id = public.auth_subscriber_id());

CREATE POLICY "investor_asset_types_select" ON public.investor_asset_types FOR SELECT USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "investor_asset_types_insert" ON public.investor_asset_types FOR INSERT WITH CHECK (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "investor_asset_types_update" ON public.investor_asset_types FOR UPDATE USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "investor_asset_types_delete" ON public.investor_asset_types FOR DELETE USING (subscriber_id = public.auth_subscriber_id());

CREATE POLICY "capital_availability_select" ON public.capital_availability FOR SELECT USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "capital_availability_insert" ON public.capital_availability FOR INSERT WITH CHECK (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "capital_availability_update" ON public.capital_availability FOR UPDATE USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "capital_availability_delete" ON public.capital_availability FOR DELETE USING (subscriber_id = public.auth_subscriber_id());

CREATE POLICY "decision_process_select" ON public.decision_process FOR SELECT USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "decision_process_insert" ON public.decision_process FOR INSERT WITH CHECK (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "decision_process_update" ON public.decision_process FOR UPDATE USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "decision_process_delete" ON public.decision_process FOR DELETE USING (subscriber_id = public.auth_subscriber_id());

CREATE POLICY "key_quotes_select" ON public.key_quotes FOR SELECT USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "key_quotes_insert" ON public.key_quotes FOR INSERT WITH CHECK (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "key_quotes_update" ON public.key_quotes FOR UPDATE USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "key_quotes_delete" ON public.key_quotes FOR DELETE USING (subscriber_id = public.auth_subscriber_id());

CREATE POLICY "motivation_select" ON public.motivation FOR SELECT USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "motivation_insert" ON public.motivation FOR INSERT WITH CHECK (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "motivation_update" ON public.motivation FOR UPDATE USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "motivation_delete" ON public.motivation FOR DELETE USING (subscriber_id = public.auth_subscriber_id());

CREATE POLICY "organization_context_select" ON public.organization_context FOR SELECT USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "organization_context_insert" ON public.organization_context FOR INSERT WITH CHECK (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "organization_context_update" ON public.organization_context FOR UPDATE USING (subscriber_id = public.auth_subscriber_id());
CREATE POLICY "organization_context_delete" ON public.organization_context FOR DELETE USING (subscriber_id = public.auth_subscriber_id());
