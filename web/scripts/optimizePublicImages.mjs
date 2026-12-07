/**
 * Creates WebP siblings for the local JPEG product photos in web/public/products.
 * Originals are kept because live D1 rows and admin-entered URLs still point at them.
 * Usage: node scripts/optimizePublicImages.mjs
 */
import sharp from "sharp";
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PUBLIC_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public");
const PRODUCTS_DIR = path.join(PUBLIC_DIR, "products");
const MAX_WIDTH = 1600;
const WEBP_QUALITY = 80;
const JPEG_PATTERN = /\.jpe?g$/i;

async function listProductJpegs() {
  const entries = await readdir(PRODUCTS_DIR);
  return entries.filter((name) => JPEG_PATTERN.test(name)).map((name) => path.join(PRODUCTS_DIR, name));
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function main() {
  const inputs = await listProductJpegs();
  let totalBefore = 0;
  let totalAfter = 0;

  for (const input of inputs) {
    const output = input.replace(JPEG_PATTERN, ".webp");
    await sharp(input)
      .rotate()
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY })
      .toFile(output);

    const before = (await stat(input)).size;
    const after = (await stat(output)).size;
    totalBefore += before;
    totalAfter += after;
    console.log(`${path.relative(PUBLIC_DIR, input)} -> ${path.basename(output)}: ${formatKb(before)} -> ${formatKb(after)}`);
  }

  console.log(`Total: ${formatKb(totalBefore)} -> ${formatKb(totalAfter)} (${inputs.length} files)`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
