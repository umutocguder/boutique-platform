-- Seed Data for Misbetyy Butik (Konya Karatay)
INSERT INTO boutiques (id, user_id, name, slug, tagline, description, whatsapp_number, instagram_handle, theme_preset)
VALUES (
    'b0000001-0000-0000-0000-000000000001',
    gen_random_uuid(),
    'Misbetyy Butik',
    'misbetyy',
    'Konya Karatay''ın En Özel Kadın Giyim & Butik Koleksiyonları',
    'Sarıyakup, Karaman Caddesi''ndeki mağazamızda şık elbiseler, takımlar, dış giyim ve modern kombin parçalarını sizlerle buluşturuyoruz.',
    '+905320532085',
    'misbetyy',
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
    'Zarif, samimi ve kaliteli Konya butik stili'
) ON CONFLICT DO NOTHING;

INSERT INTO products (boutique_id, title, slug, description, price, discount_price, category, sizes, colors, is_featured)
VALUES 
(
    'b0000001-0000-0000-0000-000000000001',
    'Saten Dökümlü Kuşaklı Abiye Elbise',
    'saten-dokumlu-kusakli-abiye-elbise',
    'Özel davetler için dökümlü ithal saten kumaş, kuşak ve gizli fermuar detayı.',
    2450.00,
    1950.00,
    'Elbise & Abiye',
    ARRAY['36', '38', '40', '42', '44'],
    ARRAY['Zümrüt Yeşili', 'Bordo', 'Gece Mavisi', 'Siyah'],
    true
),
(
    'b0000001-0000-0000-0000-000000000001',
    'Keten İkili Yelek & Palazzo Takım',
    'keten-ikili-yelek-palazzo-takim',
    'Nefes alan doğal keten kumaş. Yüksek bel palazzo pantolon ve yelek kombini.',
    2150.00,
    1750.00,
    'Takım & Ceket',
    ARRAY['S', 'M', 'L', 'XL'],
    ARRAY['Taş', 'Krem', 'Haki'],
    true
),
(
    'b0000001-0000-0000-0000-000000000001',
    'Oversize Klasik Kuşaklı Trençkot',
    'oversize-klasik-kusakli-trenckot',
    'Su itici lüks gabardin kumaş, apolet detayları ve kemer tokalı şık tasarım.',
    2850.00,
    2350.00,
    'Dış Giyim',
    ARRAY['Standart (36-44)'],
    ARRAY['Camel', 'Haki', 'Siyah'],
    true
);

INSERT INTO social_posts (boutique_id, platform, caption, hashtags, scheduled_at, status)
VALUES (
    'b0000001-0000-0000-0000-000000000001',
    'instagram',
    'Yeni sezonun en göz alıcı parçası: Saten Dökümlü Abiye Elbisemiz Konya Karatay mağazamızda ve web vitrinimizde yayında! 💚 Hızlı ziyaret ve deneme için mağazamıza bekliyoruz.',
    ARRAY['misbetyy', 'konyabutik', 'karataybutik', 'abiyeelbise', 'konyamoda'],
    NOW() + INTERVAL '2 hours',
    'scheduled'
);
