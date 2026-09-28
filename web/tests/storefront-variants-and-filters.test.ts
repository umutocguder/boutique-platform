/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
 */

import test from 'node:test';
import assert from 'node:assert';
import {
  DEFAULT_STORE_PRODUCTS,
  getProductImages,
  getProductAllColors,
  getProductAllSizes,
  getProductSizesForColor,
  parseColorVariantsInput,
  formatColorVariantsToString,
  COMMON_BOUTIQUE_SIZES,
  COMMON_BOUTIQUE_COLORS,
  getProductSizeStock,
  type StoreProduct
} from '../src/lib/store-service.ts';
import type { ColorVariant } from '../src/types/index.ts';

test('Color Variants: getProductSizesForColor returns color-specific sizes correctly', () => {
  const sampleProduct: StoreProduct = {
    id: 'test-var-1',
    boutiqueId: 'b_misbetyy',
    title: 'İki Renkli İpek Elbise',
    slug: 'iki-renkli-ipek-elbise',
    description: 'Özel tasarım elbise',
    price: 3200,
    category: 'Elbise',
    sizes: ['36', '38', '40', '42'],
    colors: ['Siyah', 'Beyaz'],
    colorVariants: [
      { color: 'Siyah', sizes: ['36', '38'] },
      { color: 'Beyaz', sizes: ['40', '42'] }
    ],
    inStock: true
  };

  // Black color should only have 36 and 38
  const blackSizes = getProductSizesForColor(sampleProduct, 'Siyah');
  assert.deepStrictEqual(blackSizes, ['36', '38'], 'Siyah must only return [36, 38]');

  // White color should only have 40 and 42
  const whiteSizes = getProductSizesForColor(sampleProduct, 'Beyaz');
  assert.deepStrictEqual(whiteSizes, ['40', '42'], 'Beyaz must only return [40, 42]');

  // Case insensitive match
  const blackSizesLower = getProductSizesForColor(sampleProduct, 'siyah');
  assert.deepStrictEqual(blackSizesLower, ['36', '38'], 'Color matching should be case-insensitive');

  // Fallback when color variant is not found: falls back to product sizes
  const unknownColorSizes = getProductSizesForColor(sampleProduct, 'Kırmızı');
  assert.deepStrictEqual(unknownColorSizes, ['36', '38', '40', '42'], 'Unknown color should fallback to product sizes');
});

test('Color Variants: getProductAllColors aggregates variant colors and root colors without duplicates', () => {
  const productWithVariants: StoreProduct = {
    id: 'test-var-2',
    boutiqueId: 'b_misbetyy',
    title: 'Volanlı Takım',
    slug: 'volanli-takim',
    description: 'Şık takım',
    price: 2800,
    category: 'Takım',
    sizes: ['38', '40'],
    colors: ['Ekru'],
    colorVariants: [
      { color: 'Ekru', sizes: ['38'] },
      { color: 'İndigo', sizes: ['40', '42'] }
    ],
    inStock: true
  };

  const allColors = getProductAllColors(productWithVariants);
  assert.deepStrictEqual(allColors, ['Ekru', 'İndigo'], 'Should combine colors without duplicates');

  const allSizes = getProductAllSizes(productWithVariants);
  assert.ok(allSizes.includes('38'));
  assert.ok(allSizes.includes('40'));
  assert.ok(allSizes.includes('42'));
});

test('Color Variants: Fallback when product has no colorVariants', () => {
  const legacyProduct: StoreProduct = {
    id: 'test-var-3',
    boutiqueId: 'b_misbetyy',
    title: 'Klasik Gömlek',
    slug: 'klasik-gomlek',
    description: 'Sade gömlek',
    price: 1500,
    category: 'Gömlek & Tunik',
    sizes: ['36', '38', '40'],
    colors: ['Mavi', 'Beyaz'],
    inStock: true
  };

  const colors = getProductAllColors(legacyProduct);
  assert.deepStrictEqual(colors, ['Mavi', 'Beyaz']);

  const sizes = getProductAllSizes(legacyProduct);
  assert.deepStrictEqual(sizes, ['36', '38', '40']);

  const sizesForMavi = getProductSizesForColor(legacyProduct, 'Mavi');
  assert.deepStrictEqual(sizesForMavi, ['36', '38', '40'], 'Legacy products should return general sizes for any color');
});

test('Color Variants: Text parser and serializer handle multi-line variant inputs', () => {
  const rawInput = `
    Siyah: 36, 38
    Beyaz: 40, 42
    Ekru: Standart
  `;

  const parsed = parseColorVariantsInput(rawInput);
  assert.strictEqual(parsed.length, 3);
  assert.strictEqual(parsed[0].color, 'Siyah');
  assert.deepStrictEqual(parsed[0].sizes, ['36', '38']);
  assert.strictEqual(parsed[1].color, 'Beyaz');
  assert.deepStrictEqual(parsed[1].sizes, ['40', '42']);
  assert.strictEqual(parsed[2].color, 'Ekru');
  assert.deepStrictEqual(parsed[2].sizes, ['Standart']);

  const serialized = formatColorVariantsToString(parsed);
  assert.ok(serialized.includes('Siyah: 36, 38'));
  assert.ok(serialized.includes('Beyaz: 40, 42'));
  assert.ok(serialized.includes('Ekru: Standart'));
});

test('Multi-Image Support: getProductImages resolves images array, single imageUrl, and fallback', () => {
  // Case 1: Multiple images in images array
  const multiImgProd: Partial<StoreProduct> = {
    imageUrl: '/products/001.jpg',
    images: ['/products/001.jpg', '/products/002.jpg', '/products/003.jpg']
  };
  const resolved1 = getProductImages(multiImgProd);
  assert.strictEqual(resolved1.length, 3);
  assert.strictEqual(resolved1[0], '/products/001.jpg');
  assert.strictEqual(resolved1[1], '/products/002.jpg');
  assert.strictEqual(resolved1[2], '/products/003.jpg');

  // Case 2: Only single imageUrl defined
  const singleImgProd: Partial<StoreProduct> = {
    imageUrl: '/products/005-leopar-desenli-elbise.jpg'
  };
  const resolved2 = getProductImages(singleImgProd);
  assert.strictEqual(resolved2.length, 1);
  assert.strictEqual(resolved2[0], '/products/005-leopar-desenli-elbise.jpg');

  // Case 3: Empty product returns default fallback
  const emptyProd: Partial<StoreProduct> = {};
  const resolved3 = getProductImages(emptyProd);
  assert.strictEqual(resolved3.length, 1);
  assert.strictEqual(resolved3[0], '/products/003-kabartma-cicek-desenli-elbise.jpg');

  // Case 4: Null product returns default fallback
  const resolved4 = getProductImages(null);
  assert.strictEqual(resolved4.length, 1);
  assert.strictEqual(resolved4[0], '/products/003-kabartma-cicek-desenli-elbise.jpg');
});

test('Storefront Catalog Filtering: Size and Color filtering logic', () => {
  const catalog: StoreProduct[] = [
    {
      id: 'p1',
      boutiqueId: 'b_misbetyy',
      title: 'Siyah Elbise',
      slug: 'siyah-elbise',
      description: 'Zarif elbise',
      price: 2000,
      category: 'Elbise',
      sizes: ['36', '38'],
      colors: ['Siyah'],
      colorVariants: [{ color: 'Siyah', sizes: ['36', '38'] }],
      inStock: true
    },
    {
      id: 'p2',
      boutiqueId: 'b_misbetyy',
      title: 'Ekru Abiye',
      slug: 'ekru-abiye',
      description: 'Özel gün abiyesi',
      price: 3500,
      category: 'Elbise',
      sizes: ['40', '42'],
      colors: ['Ekru'],
      colorVariants: [{ color: 'Ekru', sizes: ['40', '42'] }],
      inStock: true
    },
    {
      id: 'p3',
      boutiqueId: 'b_misbetyy',
      title: 'İki Renkli Takım',
      slug: 'iki-renkli-takim',
      description: 'Şık ikili takım',
      price: 3000,
      category: 'Takım',
      sizes: ['36', '38', '40', '42'],
      colors: ['Siyah', 'Ekru'],
      colorVariants: [
        { color: 'Siyah', sizes: ['36', '38'] },
        { color: 'Ekru', sizes: ['40', '42'] }
      ],
      inStock: true
    }
  ];

  // Filter by size 36
  const size36Products = catalog.filter((p) =>
    getProductAllSizes(p).some((s) => s.toLowerCase() === '36')
  );
  assert.strictEqual(size36Products.length, 2, 'Should match p1 and p3');
  assert.ok(size36Products.some((p) => p.id === 'p1'));
  assert.ok(size36Products.some((p) => p.id === 'p3'));

  // Filter by color Ekru
  const ekruProducts = catalog.filter((p) =>
    getProductAllColors(p).some((c) => c.toLowerCase() === 'ekru')
  );
  assert.strictEqual(ekruProducts.length, 2, 'Should match p2 and p3');
  assert.ok(ekruProducts.some((p) => p.id === 'p2'));
  assert.ok(ekruProducts.some((p) => p.id === 'p3'));

  // Combined filter: size 42 and color Siyah (p3 has 42 in Ekru, but p3 has both in catalog)
  const combinedProducts = catalog.filter((p) => {
    const hasSize = getProductAllSizes(p).some((s) => s.toLowerCase() === '42');
    const hasColor = getProductAllColors(p).some((c) => c.toLowerCase() === 'siyah');
    return hasSize && hasColor;
  });
  assert.strictEqual(combinedProducts.length, 1, 'Only p3 has both Siyah and size 42 in its catalog variants');
  assert.strictEqual(combinedProducts[0].id, 'p3');
});

test('Constants: COMMON_BOUTIQUE_SIZES and COMMON_BOUTIQUE_COLORS have essential boutique options', () => {
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('1'), 'Must include 1');
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('2'), 'Must include 2');
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('3'), 'Must include 3');
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('4'), 'Must include 4');
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('5'), 'Must include 5');
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('36'));
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('38'));
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('40'));
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('42'));
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('Standart'));

  assert.ok(COMMON_BOUTIQUE_COLORS.includes('Siyah'));
  assert.ok(COMMON_BOUTIQUE_COLORS.includes('Beyaz'));
  assert.ok(COMMON_BOUTIQUE_COLORS.includes('Ekru'));
  assert.ok(COMMON_BOUTIQUE_COLORS.includes('Bej'));
  assert.ok(COMMON_BOUTIQUE_COLORS.includes('Pembe'));
});

test('Size Stocks: getProductSizeStock returns stock per size and variant accurately', () => {
  const productWithStocks: StoreProduct = {
    id: 'stock-test-1',
    boutiqueId: 'b_misbetyy',
    title: 'Stoklu Ürün',
    slug: 'stoklu-urun',
    description: 'Açıklama',
    price: 1500,
    category: 'Elbise',
    sizes: ['1', '2', '3', '36', '38'],
    colors: ['Siyah', 'Beyaz'],
    sizeStocks: {
      '1': 5,
      '2': 0,
      '36': 2
    },
    colorVariants: [
      {
        color: 'Siyah',
        sizes: ['1', '2'],
        sizeStocks: { '1': 3, '2': 0 }
      },
      {
        color: 'Beyaz',
        sizes: ['3'],
        sizeStocks: { '3': 8 }
      }
    ],
    inStock: true
  };

  // Test variant specific stock
  assert.strictEqual(getProductSizeStock(productWithStocks, '1', 'Siyah'), 3);
  assert.strictEqual(getProductSizeStock(productWithStocks, '2', 'Siyah'), 0);
  assert.strictEqual(getProductSizeStock(productWithStocks, '3', 'Beyaz'), 8);

  // Test root product stock fallback when no variant match
  assert.strictEqual(getProductSizeStock(productWithStocks, '36', 'Pembe'), 2);
  assert.strictEqual(getProductSizeStock(productWithStocks, '36'), 2);
  assert.strictEqual(getProductSizeStock(productWithStocks, '38'), undefined);
  assert.strictEqual(getProductSizeStock(null, '36'), undefined);
});

test('Color Variants: Strict isolation prevents root sizes (e.g. 1, 2, 3, 4) from leaking into variants (e.g. Krem)', () => {
  const lavinElbise: StoreProduct = {
    id: 'lavin-0007',
    boutiqueId: 'b_misbetyy',
    title: '0007 Lavin Fırfır Yaka Elbise',
    slug: '0007-lavin-firfir-yaka-elbise',
    description: 'Şık elbise',
    price: 1800,
    category: 'Elbise',
    // Suppose root had general sizes 1, 2, 3, 4
    sizes: ['1', '2', '3', '4', '36', '38'],
    colors: ['Krem'],
    colorVariants: [
      { color: 'Krem', sizes: ['36', '38'] },
      { color: 'Siyah', sizes: ['40', '42', '44', '46', '48'] }
    ],
    inStock: true
  };

  // When Krem is selected, ONLY ['36', '38'] must be returned
  const kremSizes = getProductSizesForColor(lavinElbise, 'Krem');
  assert.deepStrictEqual(kremSizes, ['36', '38'], 'Krem must only have 36 and 38, never 1, 2, 3, 4');
  assert.strictEqual(kremSizes.includes('1'), false, '1 must not be in Krem sizes');
  assert.strictEqual(kremSizes.includes('2'), false, '2 must not be in Krem sizes');

  // When Siyah is selected, only the 40-48 series must be returned
  const siyahSizes = getProductSizesForColor(lavinElbise, 'Siyah');
  assert.deepStrictEqual(siyahSizes, ['40', '42', '44', '46', '48']);

  // When no color is selected, returns first variant's sizes
  const defaultSizes = getProductSizesForColor(lavinElbise, null);
  assert.deepStrictEqual(defaultSizes, ['36', '38']);
});

test('Size Presets & Extended Range: COMMON_BOUTIQUE_SIZES includes 46, 48, 50 and numeric series', () => {
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('46'), 'Should include 46');
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('48'), 'Should include 48');
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('50'), 'Should include 50');
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('1-2'), 'Should include 1-2');
  assert.ok(COMMON_BOUTIQUE_SIZES.includes('3-4'), 'Should include 3-4');
});

