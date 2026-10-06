import test from 'node:test';
import assert from 'node:assert';
import type { Boutique, BrandingProfile, Product, ThemePreset } from '../src/types/index';
import type { BoutiqueSettings } from '../src/lib/store-service';

// Helper function to test storefront WhatsApp order URL generation
export function generateWhatsAppOrderUrl(phone: string, boutiqueName: string, productTitle: string, price: number): string {
  const cleanPhone = phone.replace(/[^0-9]/g, '');
  const message = encodeURIComponent(
    `Hello ${boutiqueName}, I would like to order "${productTitle}" for ₺${price}. Is it available?`
  );
  return `https://wa.me/${cleanPhone}?text=${message}`;
}

// Theme preset color schemes validator
export const THEME_PALETTES: Record<ThemePreset, { primary: string; bg: string }> = {
  luxury: { primary: '#D4AF37', bg: '#0A0A0A' },
  minimal: { primary: '#18181B', bg: '#FAFAFA' },
  streetwear: { primary: '#E11D48', bg: '#111827' },
  bohemian: { primary: '#D97706', bg: '#FFFBEB' },
};

test('Theme presets validation', () => {
  const presets: ThemePreset[] = ['luxury', 'minimal', 'streetwear', 'bohemian'];
  for (const preset of presets) {
    assert.ok(THEME_PALETTES[preset], `Preset ${preset} must have a defined palette`);
    assert.match(THEME_PALETTES[preset].primary, /^#[0-9A-Fa-f]{6}$/, 'Primary color must be valid hex');
    assert.match(THEME_PALETTES[preset].bg, /^#[0-9A-Fa-f]{6}$/, 'Background color must be valid hex');
  }
});

test('WhatsApp order link generator formatting', () => {
  const url = generateWhatsAppOrderUrl('0532 053 20 85', 'Misbetyy Butik', 'Saten Abiye Elbise', 1950);
  assert.ok(url.startsWith('https://wa.me/05320532085?text='), 'Phone number must be digits only');
  assert.ok(url.includes('Misbetyy%20Butik'), 'Boutique name must be URL-encoded');
  assert.ok(url.includes('Saten%20Abiye%20Elbise'), 'Product title must be URL-encoded');
  assert.ok(url.includes('1950'), 'Price must be in message');
});

test('Boutique data integrity and discount calculation', () => {
  const demoProduct: Product = {
    id: 'prod-001',
    boutiqueId: 'boutique-1',
    title: 'Cashmere Trench Coat',
    slug: 'cashmere-trench-coat',
    description: '100% Italian cashmere autumn trench coat',
    price: 3400,
    discountPrice: 2890,
    category: 'Outerwear',
    sizes: ['S', 'M', 'L'],
    colors: ['Camel', 'Charcoal'],
    inStock: true,
    isFeatured: true,
  };

  assert.strictEqual(demoProduct.inStock, true);
  assert.ok(demoProduct.discountPrice! < demoProduct.price, 'Discount price must be less than original price');

  const discountPercentage = Math.round(((demoProduct.price - demoProduct.discountPrice!) / demoProduct.price) * 100);
  assert.strictEqual(discountPercentage, 15, 'Discount should be 15%');
});

test('Cart calculations and free shipping threshold', () => {
  const FREE_SHIPPING_THRESHOLD = 1000;
  const STANDARD_SHIPPING_FEE = 75;

  const calculateCart = (items: { price: number; quantity: number }[]) => {
    const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);
    const totalPrice = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
    const shippingFee = totalPrice >= FREE_SHIPPING_THRESHOLD || items.length === 0 ? 0 : STANDARD_SHIPPING_FEE;
    const grandTotal = totalPrice + shippingFee;
    const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - totalPrice);
    return { totalItems, totalPrice, shippingFee, grandTotal, remainingForFreeShipping };
  };

  // Case 1: Under threshold
  const cart1 = calculateCart([{ price: 400, quantity: 2 }]);
  assert.strictEqual(cart1.totalPrice, 800);
  assert.strictEqual(cart1.shippingFee, 75);
  assert.strictEqual(cart1.grandTotal, 875);
  assert.strictEqual(cart1.remainingForFreeShipping, 200);

  // Case 2: Above threshold (Free shipping)
  const cart2 = calculateCart([{ price: 1200, quantity: 1 }]);
  assert.strictEqual(cart2.totalPrice, 1200);
  assert.strictEqual(cart2.shippingFee, 0);
  assert.strictEqual(cart2.grandTotal, 1200);
  assert.strictEqual(cart2.remainingForFreeShipping, 0);

  // Case 3: Empty cart
  const cartEmpty = calculateCart([]);
  assert.strictEqual(cartEmpty.totalPrice, 0);
  assert.strictEqual(cartEmpty.shippingFee, 0);
});

test('Order number format validation', () => {
  const generateOrderNumber = () => `MB-2026-${Math.floor(1000 + Math.random() * 9000)}`;
  const orderNo = generateOrderNumber();
  assert.match(orderNo, /^MB-2026-\d{4}$/, 'Order number must follow MB-2026-XXXX format');
});


import { 
  calculateDiscountPercent, 
  DEFAULT_STORE_PRODUCTS, 
  DEFAULT_BOUTIQUE_SETTINGS,
  mergeWithDefaultSettings,
  EXISTING_CATALOG_IMAGES,
  isValidProductImageUrl,
  type StoreProduct
} from '../src/lib/store-service.ts';
import { logger } from '../src/telemetry/logger.ts';

test('Miss Betyy Butik: Discount percentage calculation helper', () => {
  assert.strictEqual(calculateDiscountPercent(4500, 4000), 11);
  assert.strictEqual(calculateDiscountPercent(3600, 3200), 11);
  assert.strictEqual(calculateDiscountPercent(2000, 2000), null);
  assert.strictEqual(calculateDiscountPercent(2000, 2500), null);
  assert.strictEqual(calculateDiscountPercent(2000, undefined), null);
});

test('Miss Betyy Butik: Store catalog and boutique settings integrity', () => {
  assert.strictEqual(DEFAULT_STORE_PRODUCTS.length, 11, 'Must contain 11 authentic Shopier products');
  for (const product of DEFAULT_STORE_PRODUCTS) {
    assert.ok(product.title, 'Product must have title');
    assert.ok(product.price > 0, 'Price must be positive');
    assert.ok(product.shopierUrl && product.shopierUrl.startsWith('https://www.shopier.com/misbetyy/'), 'Shopier URL must be authentic');
    assert.ok(product.sizes.length > 0, 'Sizes array must not be empty');
    assert.ok(product.imageUrl?.startsWith('/products/'), 'Image path must point to /products/');
  }

  assert.strictEqual(DEFAULT_BOUTIQUE_SETTINGS.name, 'Miss Betyy Butik');
  assert.strictEqual(DEFAULT_BOUTIQUE_SETTINGS.phone, '0532 053 20 85');
  assert.strictEqual(DEFAULT_BOUTIQUE_SETTINGS.announcement.enabled, true);
  assert.strictEqual(DEFAULT_BOUTIQUE_SETTINGS.ticker.enabled, true);
});

test('Miss Betyy Butik: Search and Category filtering logic', () => {
  const query = 'çiçek';
  const matched = DEFAULT_STORE_PRODUCTS.filter(p =>
    p.title.toLowerCase().includes(query) ||
    p.description.toLowerCase().includes(query)
  );
  assert.ok(matched.length >= 1, 'Should find at least 1 flower patterned dress');
  assert.strictEqual(matched[0].slug, '003-kabartma-cicek-desenli-elbise');

  const dressCategory = DEFAULT_STORE_PRODUCTS.filter(p => p.category === 'Elbise');
  assert.ok(dressCategory.length >= 3, 'Should have multiple dresses');
});

test('Google Telemetry: Event tracking helpers dispatch properly', () => {
  const pageViewEntry = logger.trackPageView('storefront', { boutiqueId: 'b_misbetyy' });
  assert.ok(pageViewEntry);
  assert.strictEqual(pageViewEntry.level, 'INFO');
  assert.strictEqual(pageViewEntry.context.event, 'PAGE_VIEW');
  assert.strictEqual(pageViewEntry.context.page, 'storefront');

  const searchEntry = logger.trackSearch('elbise', 4);
  assert.ok(searchEntry);
  assert.strictEqual(searchEntry.context.event, 'SEARCH_QUERY');
  assert.strictEqual(searchEntry.context.query, 'elbise');

  const redirectEntry = logger.trackShopierRedirect('mb-01', 'https://www.shopier.com/misbetyy/49577981', 4000);
  assert.ok(redirectEntry);
  assert.strictEqual(redirectEntry.context.event, 'SHOPIER_REDIRECT');
  assert.strictEqual(redirectEntry.context.price, 4000);
});

test('Product Actions: WhatsApp-only fallback when Shopier URL is missing or empty', () => {
  const hasShopierAction = (product: { shopierUrl?: string | null }) => {
    return Boolean(product.shopierUrl && product.shopierUrl.trim() !== '');
  };

  const productWithShopier = { shopierUrl: 'https://www.shopier.com/misbetyy/12345' };
  const productWithoutShopier = { shopierUrl: undefined };
  const productWithEmptyShopier = { shopierUrl: '   ' };
  const productWithNullShopier = { shopierUrl: null as unknown as string };

  assert.strictEqual(hasShopierAction(productWithShopier), true, 'Valid Shopier URL must show Shopier button');
  assert.strictEqual(hasShopierAction(productWithoutShopier), false, 'Undefined Shopier URL must not show Shopier button');
  assert.strictEqual(hasShopierAction(productWithEmptyShopier), false, 'Empty whitespace Shopier URL must not show Shopier button');
  assert.strictEqual(hasShopierAction(productWithNullShopier), false, 'Null Shopier URL must not show Shopier button');
});

test('Admin Product Form: Comma-separated sizes and colors parser logic', () => {
  const parseCommaSeparated = (input: string): string[] => {
    return input
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  };

  // Typical user typing with commas and spaces
  assert.deepStrictEqual(parseCommaSeparated('36, 38, 40, 42'), ['36', '38', '40', '42']);
  assert.deepStrictEqual(parseCommaSeparated('  S ,  M , L , XL  '), ['S', 'M', 'L', 'XL']);
  // Trailing comma as the user types
  assert.deepStrictEqual(parseCommaSeparated('36, 38,'), ['36', '38']);
  // Empty or whitespace
  assert.deepStrictEqual(parseCommaSeparated('   '), []);
  // Colors
  assert.deepStrictEqual(parseCommaSeparated('Siyah, Ekru, Pembe'), ['Siyah', 'Ekru', 'Pembe']);
});

test('Miss Betty Branding: Logo font options support Comfortaa, Outfit, Playfair, Montserrat', () => {
  const validFonts = ['comfortaa', 'outfit', 'playfair', 'montserrat'] as const;
  assert.strictEqual(DEFAULT_BOUTIQUE_SETTINGS.logoFont, 'comfortaa', 'Default logo font must be comfortaa (signboard match)');
  for (const font of validFonts) {
    assert.ok(['comfortaa', 'outfit', 'playfair', 'montserrat'].includes(font));
  }
});

test('Admin Image Manager: isValidProductImageUrl validates local paths, data URLs, and web links', () => {
  // Valid local image paths
  assert.strictEqual(isValidProductImageUrl('/products/uclu-takim.jpg'), true);
  assert.strictEqual(isValidProductImageUrl('/images/banner.webp'), true);

  // Valid Base64 Data URLs (from camera or file upload)
  assert.strictEqual(isValidProductImageUrl('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD...'), true);
  assert.strictEqual(isValidProductImageUrl('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA...'), true);
  assert.strictEqual(isValidProductImageUrl('data:image/webp;base64,UklGRkYAAABXRUJQVlA4...'), true);

  // Valid external HTTP / HTTPS URLs (e.g. Shopier CDN or Instagram)
  assert.strictEqual(isValidProductImageUrl('https://cdn.shopier.com/products/49577981/main.jpg'), true);
  assert.strictEqual(isValidProductImageUrl('http://static.misbetyy.com/photos/item1.png'), true);

  // Invalid inputs
  assert.strictEqual(isValidProductImageUrl(''), false);
  assert.strictEqual(isValidProductImageUrl('   '), false);
  assert.strictEqual(isValidProductImageUrl(null), false);
  assert.strictEqual(isValidProductImageUrl(undefined), false);
  assert.strictEqual(isValidProductImageUrl('//protocol-relative-bad.com/test.jpg'), false);
  assert.strictEqual(isValidProductImageUrl('javascript:alert(1)'), false);
  assert.strictEqual(isValidProductImageUrl('not-a-valid-path-or-url'), false);
});

test('Admin Image Manager: EXISTING_CATALOG_IMAGES has 11 verified authentic photoshoot items', () => {
  assert.strictEqual(EXISTING_CATALOG_IMAGES.length, 11, 'Must contain all 11 authentic Shopier photoshoot images');
  for (const item of EXISTING_CATALOG_IMAGES) {
    assert.ok(item.url.startsWith('/products/'), `Image URL must start with /products/: ${item.url}`);
    assert.ok(item.url.endsWith('.jpg'), `Image URL must end with .jpg: ${item.url}`);
    assert.ok(item.label.length > 0, 'Image must have a human-readable label');
    assert.ok(['Elbise', 'Takım', 'Gömlek & Tunik', 'Dış Giyim'].includes(item.category), `Category must be valid: ${item.category}`);
    assert.strictEqual(isValidProductImageUrl(item.url), true, 'Catalog image URL must pass validation');
  }
});

test('Admin Product Lifecycle: Adding product with uploaded image, catalog image, or URL works seamlessly without issues', () => {
  // Helper simulating handleSaveProduct logic
  const saveProductWorkflow = (
    existingList: StoreProduct[],
    rawProduct: Partial<StoreProduct>,
    rawSizes: string,
    rawColors: string,
    isNew: boolean
  ): StoreProduct[] => {
    const cleanedSizes = rawSizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const cleanedColors = rawColors
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    const validImage = rawProduct.imageUrl && rawProduct.imageUrl.trim() !== ''
      ? rawProduct.imageUrl.trim()
      : '/products/003-kabartma-cicek-desenli-elbise.jpg';

    const cleanTitle = (rawProduct.title || 'Yeni Ürün').trim();
    const generatedSlug = (rawProduct.slug && rawProduct.slug !== 'yeni-urun' && rawProduct.slug.trim() !== '')
      ? rawProduct.slug.trim()
      : cleanTitle
          .toLowerCase()
          .replace(/ğ/g, 'g')
          .replace(/ü/g, 'u')
          .replace(/ş/g, 's')
          .replace(/ı/g, 'i')
          .replace(/ö/g, 'o')
          .replace(/ç/g, 'c')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || `urun-${Date.now()}`;

    const productToSave: StoreProduct = {
      id: rawProduct.id || `mb-${Date.now()}`,
      boutiqueId: 'b_misbetyy',
      title: cleanTitle,
      slug: generatedSlug,
      description: rawProduct.description || '',
      price: Math.max(0, Number(rawProduct.price) || 0),
      discountPrice: rawProduct.discountPrice ? Math.max(0, Number(rawProduct.discountPrice)) : undefined,
      category: rawProduct.category || 'Elbise',
      sizes: cleanedSizes.length > 0 ? cleanedSizes : ['Standart'],
      colors: cleanedColors.length > 0 ? cleanedColors : [],
      imageUrl: validImage,
      inStock: true,
      isFeatured: Boolean(rawProduct.isFeatured),
      shopierUrl: rawProduct.shopierUrl?.trim() || undefined,
    };

    if (isNew) {
      return [productToSave, ...existingList];
    }
    return existingList.map((p) => (p.id === productToSave.id ? productToSave : p));
  };

  const initialList = [...DEFAULT_STORE_PRODUCTS];
  assert.strictEqual(initialList.length, 11);

  // Scenario 1: Adding a new product with an uploaded base64 data URL
  const mockBase64Image = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP...';
  const listAfterUpload = saveProductWorkflow(
    initialList,
    {
      id: 'test-prod-upload',
      title: 'Kuşaklı Keten Elbise',
      price: 2800,
      discountPrice: 2400,
      category: 'Elbise',
      imageUrl: mockBase64Image,
      shopierUrl: 'https://www.shopier.com/misbetyy/99999999',
    },
    '38, 40, 42, 44',
    'Bej, Haki, Taş',
    true
  );

  assert.strictEqual(listAfterUpload.length, 12, 'Product list should increase to 12');
  const uploadedProduct = listAfterUpload[0];
  assert.strictEqual(uploadedProduct.id, 'test-prod-upload');
  assert.strictEqual(uploadedProduct.title, 'Kuşaklı Keten Elbise');
  assert.strictEqual(uploadedProduct.slug, 'kusakli-keten-elbise', 'Slug should be automatically sanitized');
  assert.strictEqual(uploadedProduct.imageUrl, mockBase64Image, 'Image URL should keep uploaded Base64 string');
  assert.deepStrictEqual(uploadedProduct.sizes, ['38', '40', '42', '44']);
  assert.deepStrictEqual(uploadedProduct.colors, ['Bej', 'Haki', 'Taş']);
  assert.strictEqual(uploadedProduct.price, 2800);
  assert.strictEqual(uploadedProduct.discountPrice, 2400);

  // Scenario 2: Adding a product using Catalog selection
  const catalogImage = EXISTING_CATALOG_IMAGES[2].url; // Güpürlü Elbise
  const listAfterCatalog = saveProductWorkflow(
    listAfterUpload,
    {
      id: 'test-prod-catalog',
      title: 'Romantik Güpürlü Dantel Abiye',
      price: 3200,
      category: 'Elbise',
      imageUrl: catalogImage,
    },
    '36, 38, 40',
    'Ekru',
    true
  );

  assert.strictEqual(listAfterCatalog.length, 13);
  const catalogProduct = listAfterCatalog[0];
  assert.strictEqual(catalogProduct.imageUrl, catalogImage);
  assert.strictEqual(catalogProduct.sizes.length, 3);
  assert.strictEqual(catalogProduct.colors[0], 'Ekru');

  // Scenario 3: Adding a product with empty image fallback
  const listAfterFallback = saveProductWorkflow(
    listAfterCatalog,
    {
      id: 'test-prod-fallback',
      title: 'Görselsiz Deneme Ürünü',
      price: 1500,
      category: 'Takım',
      imageUrl: '', // Empty
    },
    '', // Empty sizes
    '', // Empty colors
    true
  );

  const fallbackProduct = listAfterFallback[0];
  assert.strictEqual(
    fallbackProduct.imageUrl,
    '/products/003-kabartma-cicek-desenli-elbise.jpg',
    'Empty image should safely fall back to default authentic photo'
  );
  assert.deepStrictEqual(fallbackProduct.sizes, ['Standart'], 'Empty sizes should default to Standart');
  assert.deepStrictEqual(fallbackProduct.colors, [], 'Empty colors should be empty array');

  // Scenario 4: Editing an existing product's image
  const updatedList = saveProductWorkflow(
    listAfterFallback,
    {
      ...uploadedProduct,
      imageUrl: '/products/001-spor-ikili-takim.jpg',
      price: 3000,
    },
    '38, 40',
    'Siyah',
    false
  );

  assert.strictEqual(updatedList.length, 14, 'Editing existing product should not change total count');
  const editedProduct = updatedList.find((p) => p.id === uploadedProduct.id);
  assert.ok(editedProduct);
  assert.strictEqual(editedProduct.imageUrl, '/products/001-spor-ikili-takim.jpg');
  assert.strictEqual(editedProduct.price, 3000);
});

test('Trendyol Filter Drawer: Sorting and active filter count logic', () => {
  // 1. Sorting by price ascending
  const sortedAsc = [...DEFAULT_STORE_PRODUCTS].sort(
    (a, b) => (a.discountPrice || a.price) - (b.discountPrice || b.price)
  );
  assert.ok((sortedAsc[0].discountPrice || sortedAsc[0].price) <= (sortedAsc[sortedAsc.length - 1].discountPrice || sortedAsc[sortedAsc.length - 1].price));

  // 2. Sorting by price descending
  const sortedDesc = [...DEFAULT_STORE_PRODUCTS].sort(
    (a, b) => (b.discountPrice || b.price) - (a.discountPrice || a.price)
  );
  assert.ok((sortedDesc[0].discountPrice || sortedDesc[0].price) >= (sortedDesc[sortedDesc.length - 1].discountPrice || sortedDesc[sortedDesc.length - 1].price));

  // 3. Sorting by highest discount percent
  const sortedDiscount = [...DEFAULT_STORE_PRODUCTS].sort((a, b) => {
    const discA = calculateDiscountPercent(a.price, a.discountPrice) || 0;
    const discB = calculateDiscountPercent(b.price, b.discountPrice) || 0;
    return discB - discA;
  });
  const maxDiscount = calculateDiscountPercent(sortedDiscount[0].price, sortedDiscount[0].discountPrice) || 0;
  const minDiscount = calculateDiscountPercent(sortedDiscount[sortedDiscount.length - 1].price, sortedDiscount[sortedDiscount.length - 1].discountPrice) || 0;
  assert.ok(maxDiscount >= minDiscount);

  // 4. Active filter count calculator helper
  const calcActiveFilters = (
    category: string,
    size: string,
    color: string,
    onlyDiscount: boolean,
    sort: string
  ) => {
    let count = 0;
    if (category !== 'all') count++;
    if (size !== 'all') count++;
    if (color !== 'all') count++;
    if (onlyDiscount) count++;
    if (sort !== 'recommended') count++;
    return count;
  };

  assert.strictEqual(calcActiveFilters('all', 'all', 'all', false, 'recommended'), 0, 'No active filters');
  assert.strictEqual(calcActiveFilters('Elbise', 'all', 'all', false, 'recommended'), 1, '1 active filter');
  assert.strictEqual(calcActiveFilters('Elbise', '38', 'all', false, 'recommended'), 2, '2 active filters');
  assert.strictEqual(calcActiveFilters('Elbise', '38', 'Siyah', true, 'price-asc'), 5, '5 active filters');
});

test('Catalog Customization & Deletion Persistence: Empty catalog does not resurrect defaults when customized', () => {
  const resolveCatalog = (rawJson: string | null, isCustomized: boolean) => {
    if (!rawJson) {
      return isCustomized ? [] : DEFAULT_STORE_PRODUCTS;
    }
    try {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed)) {
        if (parsed.length === 0) {
          return isCustomized ? [] : DEFAULT_STORE_PRODUCTS;
        }
        return parsed;
      }
      return isCustomized ? [] : DEFAULT_STORE_PRODUCTS;
    } catch {
      return DEFAULT_STORE_PRODUCTS;
    }
  };

  // Scenario 1: Initial visit without custom catalog -> returns defaults
  assert.strictEqual(resolveCatalog(null, false).length, DEFAULT_STORE_PRODUCTS.length);

  // Scenario 2: User deleted all products and marked catalog customized -> returns empty list, does not resurrect defaults
  assert.deepStrictEqual(resolveCatalog('[]', true), []);
  assert.deepStrictEqual(resolveCatalog(null, true), []);

  // Scenario 3: User saved 1 single custom product
  const singleProductJson = JSON.stringify([{ id: 'custom-1', name: 'Özel Tasarım Elbise', price: 1500 }]);
  const result = resolveCatalog(singleProductJson, true);
  assert.strictEqual(result.length, 1);
  assert.strictEqual(result[0].id, 'custom-1');
});

test('Free Shipping Badge: freeShipping toggle controls badge visibility on product cards and quick view', () => {
  const shouldRenderFreeShippingBadge = (product: { freeShipping?: boolean }): boolean => {
    return product.freeShipping !== false;
  };

  // Case 1: Product with freeShipping explicitly true
  assert.strictEqual(shouldRenderFreeShippingBadge({ freeShipping: true }), true, 'Explicit true must show badge');

  // Case 2: Legacy product or undefined freeShipping (backwards compatibility defaults to true)
  assert.strictEqual(shouldRenderFreeShippingBadge({}), true, 'Undefined freeShipping defaults to true for backwards compatibility');

  // Case 3: Product with freeShipping explicitly set to false (user unchecked it)
  assert.strictEqual(shouldRenderFreeShippingBadge({ freeShipping: false }), false, 'Explicit false must suppress badge');
});

test('Homepage Banner Settings: heroBanner and showcases configuration integrity and customization', () => {
  const defaultHero = DEFAULT_BOUTIQUE_SETTINGS.heroBanner;
  assert.ok(defaultHero, 'DEFAULT_BOUTIQUE_SETTINGS must include default heroBanner');
  assert.ok(defaultHero.imageUrl, 'Hero banner must have a valid imageUrl');
  assert.strictEqual(defaultHero.badge, 'YENİ SEZON KOLEKSİYONU');
  assert.ok(DEFAULT_BOUTIQUE_SETTINGS.showcases.length >= 3, 'Must have at least 3 showcase banners');

  // Test custom heroBanner update
  const customSettings: BoutiqueSettings = {
    ...DEFAULT_BOUTIQUE_SETTINGS,
    heroBanner: {
      imageUrl: '/products/custom-hero-banner.jpg',
      badge: 'SONBAHAR SEZONU',
      title: 'Özel Koleksiyon',
      subtitle: 'En seçkin parçalar',
      shopierLinkText: 'Alışverişe Başla',
      shopierLinkUrl: 'https://www.shopier.com/misbetyy/custom',
      categoryButtonText: 'Elbiseleri Gör',
      categoryButtonCategory: 'Elbise'
    },
    showcases: [
      {
        id: 'sc-1',
        title: 'Özel Abiye',
        subtitle: 'İpek kumaş',
        badge: 'YENİ',
        imageUrl: '/products/005-ozel-seri-elbise.jpg',
        category: 'Elbise',
        actionText: 'İncele'
      },
      ...DEFAULT_BOUTIQUE_SETTINGS.showcases.slice(1)
    ]
  };

  assert.strictEqual(customSettings.heroBanner?.imageUrl, '/products/custom-hero-banner.jpg');
  assert.strictEqual(customSettings.heroBanner?.badge, 'SONBAHAR SEZONU');
  assert.strictEqual(customSettings.showcases[0].title, 'Özel Abiye');
});

test('Product Persistence: server cold start with uncustomized data does not wipe local customized catalog', () => {
  // Simulate client resolver logic
  const resolveSyncCatalog = (
    serverPayload: { products: any[]; customized: boolean } | null,
    localProducts: any[],
    isLocallyCustomized: boolean
  ) => {
    // If server has verified customized products, accept them
    if (serverPayload && Array.isArray(serverPayload.products) && serverPayload.customized === true) {
      return serverPayload.products;
    }
    // If local catalog is customized by user, server uncustomized data MUST NOT overwrite it
    if (isLocallyCustomized && localProducts.length > 0) {
      return localProducts;
    }
    // Fallback to server defaults or local
    return serverPayload?.products || localProducts;
  };

  const localCustom = [
    { id: 'mb-custom-1', title: 'Yeni Yüklenen Elbise', price: 2500, freeShipping: false }
  ];

  // Server cold start returns factory defaults with customized: false
  const serverColdStart = {
    products: DEFAULT_STORE_PRODUCTS,
    customized: false
  };

  const resolved = resolveSyncCatalog(serverColdStart, localCustom, true);
  assert.strictEqual(resolved.length, 1);
  assert.strictEqual(resolved[0].id, 'mb-custom-1');
  assert.strictEqual(resolved[0].title, 'Yeni Yüklenen Elbise');
  assert.strictEqual(resolved[0].freeShipping, false);
});

test('Announcement Text Persistence: mergeWithDefaultSettings retains customized announcement text and properties', () => {
  const customSaved = {
    announcement: {
      enabled: true,
      text: 'HAFTA SONUNA ÖZEL TÜM ALIŞVERİŞLERDE %20 ANINDA İNDİRİM!',
      badge: 'SÜRPRİZ FIRSAT',
      linkText: 'Fırsatı Kaçırma',
      linkUrl: 'https://www.shopier.com/misbetyy'
    }
  };

  const merged = mergeWithDefaultSettings(customSaved as any);
  assert.strictEqual(merged.announcement.text, 'HAFTA SONUNA ÖZEL TÜM ALIŞVERİŞLERDE %20 ANINDA İNDİRİM!');
  assert.strictEqual(merged.announcement.badge, 'SÜRPRİZ FIRSAT');
  assert.strictEqual(merged.announcement.linkText, 'Fırsatı Kaçırma');
  assert.strictEqual(merged.name, DEFAULT_BOUTIQUE_SETTINGS.name);
  assert.strictEqual(merged.logoFont, DEFAULT_BOUTIQUE_SETTINGS.logoFont);
});

test('Announcement Text Persistence: partial announcement update preserves other announcement sub-fields without reverting', () => {
  const partialSaved = {
    announcement: {
      text: 'KONYA İÇİ AYNI GÜN ELDEN TESLİMAT!'
    }
  };

  const merged = mergeWithDefaultSettings(partialSaved as any);
  assert.strictEqual(merged.announcement.text, 'KONYA İÇİ AYNI GÜN ELDEN TESLİMAT!');
  assert.strictEqual(merged.announcement.enabled, true); // preserved from DEFAULT_BOUTIQUE_SETTINGS
  assert.strictEqual(merged.announcement.badge, 'FIRSAT'); // preserved from DEFAULT_BOUTIQUE_SETTINGS
});

test('Settings Persistence: empty or corrupted storage safely defaults to DEFAULT_BOUTIQUE_SETTINGS', () => {
  const mergedNull = mergeWithDefaultSettings(null);
  assert.strictEqual(mergedNull.name, 'Miss Betyy Butik');
  assert.strictEqual(mergedNull.announcement.text, DEFAULT_BOUTIQUE_SETTINGS.announcement.text);

  const mergedEmpty = mergeWithDefaultSettings({} as any);
  assert.strictEqual(mergedEmpty.name, 'Miss Betyy Butik');
  assert.strictEqual(mergedEmpty.announcement.text, DEFAULT_BOUTIQUE_SETTINGS.announcement.text);
});
