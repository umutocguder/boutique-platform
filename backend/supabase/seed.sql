-- Sample Seed Data for Demo Boutique
INSERT INTO boutiques (id, user_id, name, slug, tagline, description, whatsapp_number, instagram_handle, theme_preset)
VALUES (
    'b0000001-0000-0000-0000-000000000001',
    gen_random_uuid(),
    'Maison Blanche Boutique',
    'maison-blanche',
    'Zamansız Şıklık & Özel Tasarım Parçalar',
    'Doğal kumaşlar, zarif kesimler ve modern İtalyan çizgilerini butik deneyimiyle buluşturuyoruz.',
    '+905074902605',
    'maisonblanche.boutique',
    'luxury'
) ON CONFLICT (id) DO NOTHING;

INSERT INTO branding_profiles (boutique_id, primary_color, secondary_color, accent_color, font_heading, font_body, brand_voice)
VALUES (
    'b0000001-0000-0000-0000-000000000001',
    '#1A1A1A',
    '#D4AF37',
    '#E2D4C9',
    'Playfair Display',
    'Montserrat',
    'Minimal, sofistike ve kaliteli'
) ON CONFLICT DO NOTHING;

INSERT INTO products (boutique_id, title, slug, description, price, discount_price, category, sizes, colors, is_featured)
VALUES 
(
    'b0000001-0000-0000-0000-000000000001',
    'İpek Karışımlı Kruvaze Ceket',
    'ipek-karisimli-kruvaze-ceket',
    'Özel dikiş detaylı, astarlı ve gold düğmeli şık ceket.',
    3250.00,
    2750.00,
    'Ceket & Takım',
    ARRAY['S', 'M', 'L'],
    ARRAY['Krem', 'Siyah', 'Taba'],
    true
),
(
    'b0000001-0000-0000-0000-000000000001',
    'Keten Piliseli Palazzo Pantolon',
    'keten-piliseli-palazzo-pantolon',
    'Yüksek bel, nefes alan %100 keten rahat kesim pantolon.',
    1850.00,
    NULL,
    'Pantolon',
    ARRAY['36', '38', '40'],
    ARRAY['Taş', 'Haki'],
    true
),
(
    'b0000001-0000-0000-0000-000000000001',
    'Minimal Askılı Saten Elbise',
    'minimal-askili-saten-elbise',
    'Gece davetleri ve yaz akşamları için akıcı kumaş zarif kesim.',
    2400.00,
    1950.00,
    'Elbise',
    ARRAY['XS', 'S', 'M'],
    ARRAY['Zümrüt Yeşili', 'Bordo'],
    true
);

INSERT INTO social_posts (boutique_id, platform, caption, hashtags, scheduled_at, status)
VALUES (
    'b0000001-0000-0000-0000-000000000001',
    'instagram',
    'Zarafetin yeni tanımı: Maison Blanche Sonbahar Kapsül Koleksiyonu şimdi mağazamızda ve web sitemizde! 🤍✨ Bio''daki linkten WhatsApp ile hızlı sipariş verebilirsiniz.',
    ARRAY['butik', 'stil', 'zamansizmoda', 'sonbahartrendleri', 'kombinonerileri'],
    NOW() + INTERVAL '2 hours',
    'scheduled'
);
