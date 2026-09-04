-- Enums
CREATE TYPE post_status AS ENUM ('draft', 'scheduled', 'published');
CREATE TYPE social_platform AS ENUM ('instagram', 'tiktok', 'pinterest', 'facebook');

-- 1. Boutiques Table
CREATE TABLE IF NOT EXISTS boutiques (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    tagline TEXT,
    description TEXT,
    whatsapp_number TEXT,
    instagram_handle TEXT,
    logo_url TEXT,
    cover_image_url TEXT,
    theme_preset TEXT DEFAULT 'minimal',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Branding Profiles
CREATE TABLE IF NOT EXISTS branding_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    boutique_id UUID NOT NULL REFERENCES boutiques(id) ON DELETE CASCADE,
    primary_color TEXT DEFAULT '#1E293B',
    secondary_color TEXT DEFAULT '#F59E0B',
    accent_color TEXT DEFAULT '#EC4899',
    background_color TEXT DEFAULT '#FAFAFA',
    font_heading TEXT DEFAULT 'Playfair Display',
    font_body TEXT DEFAULT 'Inter',
    brand_voice TEXT DEFAULT 'Elegant, modern and confident',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Products Showcase
CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    boutique_id UUID NOT NULL REFERENCES boutiques(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT,
    price NUMERIC(10,2) NOT NULL,
    discount_price NUMERIC(10,2),
    currency TEXT DEFAULT 'TRY',
    images TEXT[] DEFAULT '{}',
    category TEXT NOT NULL,
    sizes TEXT[] DEFAULT '{}',
    colors TEXT[] DEFAULT '{}',
    in_stock BOOLEAN DEFAULT true,
    is_featured BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Social Media Posts & Schedule
CREATE TABLE IF NOT EXISTS social_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    boutique_id UUID NOT NULL REFERENCES boutiques(id) ON DELETE CASCADE,
    platform social_platform DEFAULT 'instagram',
    caption TEXT NOT NULL,
    hashtags TEXT[] DEFAULT '{}',
    image_url TEXT,
    scheduled_at TIMESTAMPTZ,
    status post_status DEFAULT 'draft',
    ai_generated BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_boutiques_slug ON boutiques(slug);
CREATE INDEX IF NOT EXISTS idx_products_boutique ON products(boutique_id);
CREATE INDEX IF NOT EXISTS idx_social_posts_boutique ON social_posts(boutique_id);

-- RLS
ALTER TABLE boutiques ENABLE ROW LEVEL SECURITY;
ALTER TABLE branding_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public boutiques read" ON boutiques FOR SELECT USING (true);
CREATE POLICY "Public products read" ON products FOR SELECT USING (true);
CREATE POLICY "Public branding read" ON branding_profiles FOR SELECT USING (true);
