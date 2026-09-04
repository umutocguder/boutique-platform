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
  const url = generateWhatsAppOrderUrl('+90 (555) 123-4567', 'Maison Blanche', 'Silk Dress', 1250);
  assert.ok(url.startsWith('https://wa.me/905551234567?text='), 'Phone number must be digits only');
  assert.ok(url.includes('Silk%20Dress'), 'Product title must be URL-encoded');
  assert.ok(url.includes('1250'), 'Price must be in message');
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
