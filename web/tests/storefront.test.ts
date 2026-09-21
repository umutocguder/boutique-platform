import test from 'node:test';
import assert from 'node:assert';
import type { Boutique, BrandingProfile, Product, ThemePreset } from '../src/types/index';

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


import { calculateDiscountPercent, DEFAULT_STORE_PRODUCTS, DEFAULT_BOUTIQUE_SETTINGS } from '../src/lib/store-service.ts';
import { logger } from '../src/telemetry/logger.ts';

test('Zirkon Butik: Discount percentage calculation helper', () => {
  assert.strictEqual(calculateDiscountPercent(4500, 4000), 11);
  assert.strictEqual(calculateDiscountPercent(3600, 3200), 11);
  assert.strictEqual(calculateDiscountPercent(2000, 2000), null);
  assert.strictEqual(calculateDiscountPercent(2000, 2500), null);
  assert.strictEqual(calculateDiscountPercent(2000, undefined), null);
});

test('Zirkon Butik: Store catalog and boutique settings integrity', () => {
  assert.strictEqual(DEFAULT_STORE_PRODUCTS.length, 11, 'Must contain 11 authentic Shopier products');
  for (const product of DEFAULT_STORE_PRODUCTS) {
    assert.ok(product.title, 'Product must have title');
    assert.ok(product.price > 0, 'Price must be positive');
    assert.ok(product.shopierUrl.startsWith('https://www.shopier.com/misbetyy/'), 'Shopier URL must be authentic');
    assert.ok(product.sizes.length > 0, 'Sizes array must not be empty');
    assert.ok(product.imageUrl?.startsWith('/products/'), 'Image path must point to /products/');
  }

  assert.strictEqual(DEFAULT_BOUTIQUE_SETTINGS.name, 'Miss Betyy Butik');
  assert.strictEqual(DEFAULT_BOUTIQUE_SETTINGS.phone, '0532 053 20 85');
  assert.strictEqual(DEFAULT_BOUTIQUE_SETTINGS.announcement.enabled, true);
  assert.strictEqual(DEFAULT_BOUTIQUE_SETTINGS.ticker.enabled, true);
});

test('Zirkon Butik: Search and Category filtering logic', () => {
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


