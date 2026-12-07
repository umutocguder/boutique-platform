/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { toOptimizedImageUrl } from "../src/lib/image-url.ts";

const PRODUCTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/products");

test("local product JPEG paths map to their WebP sibling", () => {
  assert.equal(toOptimizedImageUrl("/products/uclu-takim.jpg"), "/products/uclu-takim.webp");
  assert.equal(toOptimizedImageUrl("/products/001-spor-ikili-takim.JPEG"), "/products/001-spor-ikili-takim.webp");
  assert.equal(toOptimizedImageUrl("/products/a.b.jpg"), "/products/a.b.webp");
});

test("remote URLs, R2 media keys and non-JPEG paths pass through unchanged", () => {
  assert.equal(toOptimizedImageUrl("https://cdn.shopier.com/products/49577981/main.jpg"), "https://cdn.shopier.com/products/49577981/main.jpg");
  assert.equal(toOptimizedImageUrl("/api/media?key=products%2Fabc.jpg"), "/api/media?key=products%2Fabc.jpg");
  assert.equal(toOptimizedImageUrl("/products/already.webp"), "/products/already.webp");
  assert.equal(toOptimizedImageUrl("/products/x.jpg?v=2"), "/products/x.jpg?v=2");
});

test("a missing image URL passes through as undefined instead of throwing", () => {
  assert.equal(toOptimizedImageUrl(undefined), undefined);
});

test("every local product JPEG has a WebP sibling in public/products", () => {
  const jpegs = readdirSync(PRODUCTS_DIR).filter((name) => /\.jpe?g$/i.test(name));
  assert.ok(jpegs.length > 0);
  for (const name of jpegs) {
    const webp = name.replace(/\.jpe?g$/i, ".webp");
    assert.ok(existsSync(path.join(PRODUCTS_DIR, webp)), `missing WebP for ${name}`);
  }
});
