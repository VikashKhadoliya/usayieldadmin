-- ==============================================================================
-- USAYield (USAYield.com) Complete CMS & Real-Time API Database Schema
-- Compatible with PostgreSQL 15+ / Supabase
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. TABLE: system_settings
-- Stores encrypted/masked API credentials, live sync state, AdSense/GA IDs,
-- and site-wide FTC disclosures & footer compliance copy.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.system_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'general'
        CHECK (category IN ('api', 'analytics', 'compliance', 'sync', 'general')),
    is_secret BOOLEAN NOT NULL DEFAULT false,
    description TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_system_settings_category ON public.system_settings(category);

-- ------------------------------------------------------------------------------
-- 2. TABLE: bank_rates
-- Stores real-time and curated HYSA and CD offers from US chartered banks
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bank_rates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    bank_name TEXT NOT NULL,
    brand_domain TEXT,
    logo_url TEXT,
    initials TEXT,
    account_name TEXT NOT NULL,
    account_type TEXT NOT NULL CHECK (account_type IN ('HYSA', 'High-Yield Savings', 'CD')),
    apy NUMERIC(5, 2) NOT NULL,
    min_deposit NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    monthly_fee NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    term_months INTEGER,
    cd_term_months INTEGER,
    fdic_cert TEXT,
    fdic_verified BOOLEAN NOT NULL DEFAULT false,
    fdic_verified_at TIMESTAMPTZ,
    fdic_institution_name TEXT,
    affiliate_url TEXT NOT NULL,
    editorial_badge TEXT,
    rating NUMERIC(2, 1) DEFAULT 4.8,
    review_count INTEGER DEFAULT 1000,
    key_features JSONB DEFAULT '[]'::jsonb,
    pros JSONB DEFAULT '[]'::jsonb,
    cons JSONB DEFAULT '[]'::jsonb,
    compounding_frequency TEXT DEFAULT 'Daily',
    customer_support TEXT,
    is_featured BOOLEAN DEFAULT true,
    benchmark_spread NUMERIC(5, 2) DEFAULT 0.00,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Safe migrations for pre-existing bank_rates tables
ALTER TABLE public.bank_rates ADD COLUMN IF NOT EXISTS logo_url TEXT;
ALTER TABLE public.bank_rates ADD COLUMN IF NOT EXISTS initials TEXT;
ALTER TABLE public.bank_rates ADD COLUMN IF NOT EXISTS cd_term_months INTEGER;
ALTER TABLE public.bank_rates ADD COLUMN IF NOT EXISTS fdic_verified BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.bank_rates ADD COLUMN IF NOT EXISTS fdic_verified_at TIMESTAMPTZ;
ALTER TABLE public.bank_rates ADD COLUMN IF NOT EXISTS fdic_institution_name TEXT;

CREATE INDEX IF NOT EXISTS idx_bank_rates_account_type ON public.bank_rates(account_type);
CREATE INDEX IF NOT EXISTS idx_bank_rates_apy ON public.bank_rates(apy DESC);
CREATE INDEX IF NOT EXISTS idx_bank_rates_slug ON public.bank_rates(slug);
CREATE INDEX IF NOT EXISTS idx_bank_rates_featured ON public.bank_rates(is_featured);

-- ------------------------------------------------------------------------------
-- 3. TABLE: state_rates
-- Stores 50 US state tax & yield metrics managed via /admin State Rates CMS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.state_rates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    state_code TEXT UNIQUE NOT NULL,
    state_name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    region TEXT NOT NULL CHECK (region IN ('Northeast', 'Midwest', 'South', 'West')),
    state_tax_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    local_avg_apy NUMERIC(5, 2) NOT NULL DEFAULT 0.44,
    top_available_apy NUMERIC(5, 2) NOT NULL DEFAULT 4.70,
    custom_badge TEXT DEFAULT '',
    custom_notes TEXT DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_state_rates_region ON public.state_rates(region);
CREATE INDEX IF NOT EXISTS idx_state_rates_slug ON public.state_rates(slug);

-- ------------------------------------------------------------------------------
-- 4. TABLE: articles
-- WordPress-style Editorial & Guides CMS powering /learn and /learn/[slug]
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Savings Guide'
        CHECK (category IN (
            'Savings Guide',
            'Rate Strategy',
            'Safety & FDIC',
            'Fed News',
            'Fundamentals',
            'Account Comparison',
            'Security & Regulations',
            'Banking Strategy'
        )),
    excerpt TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL DEFAULT '',
    read_time INTEGER NOT NULL DEFAULT 5,
    meta_title TEXT,
    meta_description TEXT,
    author TEXT NOT NULL DEFAULT 'USAYield Research Desk',
    author_role TEXT DEFAULT 'Banking & Yield Analysts',
    reviewed_by TEXT DEFAULT 'Independent Rate Review Board',
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft')),
    published_at TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_articles_slug ON public.articles(slug);
CREATE INDEX IF NOT EXISTS idx_articles_status ON public.articles(status);
CREATE INDEX IF NOT EXISTS idx_articles_category ON public.articles(category);

-- ------------------------------------------------------------------------------
-- 5. TABLE: affiliate_clicks
-- Tracks outbound click events with source pages and localized user geo
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.affiliate_clicks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    bank_slug TEXT NOT NULL,
    source_page TEXT,
    user_state TEXT,
    referrer TEXT,
    user_agent TEXT,
    ip_hash TEXT,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_bank ON public.affiliate_clicks(bank_slug);
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_created ON public.affiliate_clicks(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_state ON public.affiliate_clicks(user_state);

-- ------------------------------------------------------------------------------
-- 6. TABLE: rate_alerts
-- Email subscriber subscriptions for daily or threshold APY shifts
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rate_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    target_apy NUMERIC(5, 2) DEFAULT 4.50,
    state_slug TEXT DEFAULT 'all',
    is_active BOOLEAN DEFAULT true NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_alerts_email ON public.rate_alerts(email);

-- ------------------------------------------------------------------------------
-- 7. TABLE: contact_messages
-- User feedback, rate correction reports, and editorial inquiries
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contact_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT DEFAULT 'unread' CHECK (status IN ('unread', 'in_progress', 'resolved')),
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created ON public.contact_messages(created_at DESC);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.state_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.affiliate_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- system_settings: Public can read ONLY non-secret settings (compliance, analytics IDs, public sync timestamps)
DROP POLICY IF EXISTS "Allow public read non-secret settings" ON public.system_settings;
CREATE POLICY "Allow public read non-secret settings"
    ON public.system_settings FOR SELECT
    USING (is_secret = false);

DROP POLICY IF EXISTS "Allow service role full access to system settings" ON public.system_settings;
CREATE POLICY "Allow service role full access to system settings"
    ON public.system_settings FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- bank_rates: Public can read all active rates
DROP POLICY IF EXISTS "Allow public read access to bank rates" ON public.bank_rates;
CREATE POLICY "Allow public read access to bank rates"
    ON public.bank_rates FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Allow service role full access to bank rates" ON public.bank_rates;
CREATE POLICY "Allow service role full access to bank rates"
    ON public.bank_rates FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- state_rates: Public can read all state rates
DROP POLICY IF EXISTS "Allow public read access to state rates" ON public.state_rates;
CREATE POLICY "Allow public read access to state rates"
    ON public.state_rates FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Allow service role full access to state rates" ON public.state_rates;
CREATE POLICY "Allow service role full access to state rates"
    ON public.state_rates FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- articles: Public can read published articles only
DROP POLICY IF EXISTS "Allow public read published articles" ON public.articles;
CREATE POLICY "Allow public read published articles"
    ON public.articles FOR SELECT
    USING (status = 'published');

DROP POLICY IF EXISTS "Allow service role full access to articles" ON public.articles;
CREATE POLICY "Allow service role full access to articles"
    ON public.articles FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- affiliate_clicks
DROP POLICY IF EXISTS "Allow anonymous insert of affiliate clicks" ON public.affiliate_clicks;
CREATE POLICY "Allow anonymous insert of affiliate clicks"
    ON public.affiliate_clicks FOR INSERT
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow service role read affiliate clicks" ON public.affiliate_clicks;
CREATE POLICY "Allow service role read affiliate clicks"
    ON public.affiliate_clicks FOR SELECT
    TO service_role
    USING (true);

-- rate_alerts
DROP POLICY IF EXISTS "Allow anonymous rate alert subscription" ON public.rate_alerts;
CREATE POLICY "Allow anonymous rate alert subscription"
    ON public.rate_alerts FOR INSERT
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow service role access to rate alerts" ON public.rate_alerts;
CREATE POLICY "Allow service role access to rate alerts"
    ON public.rate_alerts FOR ALL
    TO service_role
    USING (true);

-- contact_messages
DROP POLICY IF EXISTS "Allow anonymous contact submissions" ON public.contact_messages;
CREATE POLICY "Allow anonymous contact submissions"
    ON public.contact_messages FOR INSERT
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow service role access to contact messages" ON public.contact_messages;
CREATE POLICY "Allow service role access to contact messages"
    ON public.contact_messages FOR ALL
    TO service_role
    USING (true);

-- ==============================================================================
-- DEFAULT SEED DATA
-- ==============================================================================

INSERT INTO public.system_settings (key, value, category, is_secret, description) VALUES
('FDIC_API_ENDPOINT', 'https://banks.data.fdic.gov/api/institutions', 'api', false, 'Official US FDIC BankFind Institutions API endpoint'),
('FRED_API_KEY', '', 'api', true, 'St. Louis Federal Reserve FRED API Key'),
('CUSTOM_RATES_API_URL', '', 'api', false, 'Optional external JSON/affiliate bank rate feed URL'),
('AFFILIATE_API_KEY', '', 'api', true, 'Bearer/API key for external affiliate rate feed'),
('ADSENSE_PUBLISHER_ID', '', 'analytics', false, 'Google AdSense Publisher ID (e.g., ca-pub-XXXXXXXXXXXXXXXX)'),
('GA_MEASUREMENT_ID', '', 'analytics', false, 'Google Analytics 4 Measurement ID (e.g., G-XXXXXXXXXX)'),
('FTC_DISCLOSURE_SHORT', 'USAYield is an independent comparison service. We may receive partner compensation which keeps our tools free.', 'compliance', false, 'Inline FTC Advertiser Disclosure text shown on rate comparison tables'),
('FTC_DISCLOSURE_FULL', 'USAYield.com is an independent rate comparison platform and publisher. We may receive compensation from the financial institutions, banks, or partner platforms that appear on this site. This compensation may impact how and where products appear, including the order in which they appear within listing tables. However, this compensation does not influence our objective calculations, mathematical models, editorial integrity, or the rate data reported.', 'compliance', false, 'Full FTC Advertiser Disclosure copy for modals and /disclaimer'),
('VERIFICATION_AUDIT_TIMESTAMP', 'Audited Daily • Updated Dec 2026', 'compliance', false, 'Verification Board audit timestamp displayed on methodology badges'),
('FOOTER_LEGAL_DISCLAIMER', 'Independent financial rate comparison platform. Deposits FDIC-insured up to $250,000 at partner banks. Rates are subject to change without notice.', 'compliance', false, 'Site-wide legal disclaimer shown in the global footer')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.bank_rates (
    slug, bank_name, brand_domain, initials, account_name, account_type, apy, min_deposit, monthly_fee, term_months, cd_term_months, fdic_cert, affiliate_url, editorial_badge, rating, review_count, compounding_frequency, customer_support, is_featured
) VALUES
('ally-bank', 'Ally Bank', 'ally.com', 'AL', '12-Month High Yield CD', 'CD', 4.70, 0, 0, 12, 12, '57803', 'https://www.ally.com', 'Top Overall CD', 4.9, 19400, 'Daily', '24/7 US-Based Phone & Chat', true),
('cit-bank', 'CIT Bank', 'cit.com', 'CB', 'Platinum Savings Account', 'HYSA', 4.85, 100, 0, NULL, NULL, '11063', 'https://www.cit.com', 'Highest APY', 4.8, 9100, 'Daily', 'Mon-Fri 9am-9pm ET', true),
('sofi', 'SoFi Bank', 'sofi.com', 'SF', 'Checking and Savings', 'HYSA', 4.50, 0, 0, NULL, NULL, '26878', 'https://www.sofi.com', 'Best for Direct Deposit', 4.8, 22800, 'Daily', 'Mon-Sun 5am-5pm PT', true),
('marcus-by-goldman-sachs', 'Marcus by Goldman Sachs', 'marcus.com', 'MG', 'Online Savings Account', 'HYSA', 4.40, 0, 0, NULL, NULL, '33124', 'https://www.marcus.com', 'Best Overall', 4.9, 14200, 'Daily', '24/7 Phone & Digital', false),
('discover-bank-cd-24m', 'Discover Bank', 'discover.com', 'DB', '24-Month Term CD', 'CD', 4.45, 2500, 0, 24, 24, '5649', 'https://www.discover.com', 'Best 2-Year Term CD', 4.8, 15100, 'Daily', '24/7 100% US-Based', false),
('synchrony-bank', 'Synchrony Bank', 'synchronybank.com', 'SY', 'Synchrony High Yield Savings', 'HYSA', 4.30, 0, 0, NULL, NULL, '27314', 'https://www.synchronybank.com', 'Best with Optional ATM Card', 4.6, 16800, 'Daily', 'Mon-Fri 8am-10pm ET', false),
('capital-one', 'Capital One', 'capitalone.com', 'CO', '360 Performance Savings', 'HYSA', 4.25, 0, 0, NULL, NULL, '33954', 'https://www.capitalone.com', 'Best Digital/Branch Hybrid', 4.7, 45200, 'Daily', '8am-11pm ET 7 Days/Week', false),
('everbank', 'EverBank', 'everbank.com', 'EB', 'Performance Savings', 'HYSA', 4.75, 0, 0, NULL, NULL, '34775', 'https://www.everbank.com', 'Top Rate Stability', 4.6, 7200, 'Daily', 'Mon-Fri 8am-8pm ET', false),
('synchrony-bank-cd-6m', 'Synchrony Bank', 'synchronybank.com', 'SY', '6-Month Fixed CD', 'CD', 4.90, 0, 0, 6, 6, '27314', 'https://www.synchronybank.com', 'Top Short-Term CD', 4.6, 10400, 'Daily', 'Mon-Fri 8am-10pm ET', false)
ON CONFLICT (slug) DO UPDATE SET
    apy = EXCLUDED.apy,
    min_deposit = EXCLUDED.min_deposit,
    cd_term_months = EXCLUDED.cd_term_months,
    updated_at = now();
