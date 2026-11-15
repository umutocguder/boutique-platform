/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 *
 * Read-only migration from Firestore (hopem-software-cloud) to Cloudflare D1 (misbetyy-db),
 * plus initial Admin owner seeding.
 *
 * Usage:
 *   node --experimental-strip-types scripts/migrateFirestoreToD1.ts [--remote] [--upsert-admin]
 */

import { execSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { hashPassword } from "../src/lib/auth/crypto.ts";
import { D1AuthStore } from "../src/lib/auth/d1-store.ts";
import type { CustomerRecord } from "../src/lib/auth/types.ts";
import { LocalSqliteD1Adapter, applyInitialSchemaToSqlite } from "../src/lib/d1/sqlite-adapter.ts";
import {
  persistProductsCatalog,
  saveBoutiqueSettings,
  saveOrderRecord,
} from "../src/lib/d1/store-repository.ts";
import { firestoreGetDoc, firestoreListDocs, isFirestoreConfigured } from "../src/lib/firestore-rest.ts";
import { runWithWorkerContext } from "../src/lib/runtime-env.ts";
import {
  DEFAULT_BOUTIQUE_SETTINGS,
  DEFAULT_STORE_PRODUCTS,
  mergeWithDefaultSettings,
} from "../src/lib/store-service.ts";
import type { BoutiqueSettings, StoreProduct } from "../src/lib/store-service.ts";
import type { Order } from "../src/types/index.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const webDir = path.resolve(__dirname, "..");

function loadDotEnvLocal(): void {
  const envPath = path.join(webDir, ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function sqlLiteral(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "NULL";
  }
  if (typeof value === "bigint") return String(value);
  if (typeof value === "boolean") return value ? "1" : "0";
  const str = typeof value === "string" ? value : JSON.stringify(value);
  return `'${str.replace(/'/g, "''")}'`;
}

function buildUpsertStatement(
  table: string,
  columns: string[],
  conflictCols: string[],
  rows: Record<string, unknown>[],
  doNothingOnConflict = false
): string[] {
  if (rows.length === 0) return [];
  const colList = columns.join(", ");
  const conflictList = conflictCols.join(", ");
  const updateCols = columns.filter((c) => !conflictCols.includes(c));
  const conflictClause = doNothingOnConflict
    ? `ON CONFLICT(${conflictList}) DO NOTHING`
    : `ON CONFLICT(${conflictList}) DO UPDATE SET ${updateCols.map((c) => `${c} = excluded.${c}`).join(", ")}`;

  return rows.map((row) => {
    const vals = columns.map((c) => sqlLiteral(row[c])).join(", ");
    return `INSERT INTO ${table} (${colList}) VALUES (${vals}) ${conflictClause};`;
  });
}

function generateStrongPassword(length = 16): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*-_";
  const all = upper + lower + digits + symbols;
  const pick = (chars: string) => chars[crypto.randomInt(chars.length)];
  const required = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  while (required.length < length) {
    required.push(pick(all));
  }
  for (let i = required.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [required[i], required[j]] = [required[j], required[i]];
  }
  return required.join("");
}

async function main() {
  loadDotEnvLocal();
  const args = new Set(process.argv.slice(2));
  const applyRemote = args.has("--remote");
  const applyLocal = args.has("--local-db");
  const upsertAdmin = args.has("--upsert-admin");

  const tempDbPath = path.join(os.tmpdir(), `misbetyy_mig_${Date.now()}_${process.pid}.db`);
  const sqlFilePath = path.join(os.tmpdir(), `misbetyy_mig_${Date.now()}_${process.pid}.sql`);

  try {
    const stageDb = new LocalSqliteD1Adapter(tempDbPath);
    applyInitialSchemaToSqlite(stageDb);
    const sqlite = stageDb.rawDb;

    const adminEmail = (process.env.ADMIN_SEED_EMAIL || "admin@missbetyy.com").trim().toLowerCase();
    const adminName = (process.env.ADMIN_SEED_NAME || "Miss Betyy Admin").trim();
    const adminPassword = process.env.ADMIN_SEED_PASSWORD || generateStrongPassword(16);
    const passwordGenerated = !process.env.ADMIN_SEED_PASSWORD;

    const counts = await runWithWorkerContext(
      {
        DB: stageDb,
        ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET,
        CUSTOMER_SESSION_SECRET: process.env.CUSTOMER_SESSION_SECRET,
        FIREBASE_SERVICE_ACCOUNT_JSON: process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
        NODE_ENV: "development",
      },
      async () => {
        let products: StoreProduct[] = DEFAULT_STORE_PRODUCTS;
        let productsCustomized = false;
        let settings: BoutiqueSettings = DEFAULT_BOUTIQUE_SETTINGS;
        let settingsCustomized = false;
        let firestoreOrders: Order[] = [];
        let firestoreCustomers: CustomerRecord[] = [];

        if (isFirestoreConfigured()) {
          const catalogDoc = await firestoreGetDoc<{ products?: StoreProduct[]; customized?: boolean }>(
            "misbetyy_catalog",
            "main"
          );
          if (catalogDoc && Array.isArray(catalogDoc.products) && catalogDoc.products.length > 0) {
            products = catalogDoc.products;
            productsCustomized = Boolean(catalogDoc.customized);
          }

          const settingsDoc = await firestoreGetDoc<{ settings?: BoutiqueSettings; customized?: boolean }>(
            "misbetyy_settings",
            "main"
          );
          if (settingsDoc?.settings) {
            settings = mergeWithDefaultSettings(settingsDoc.settings);
            settingsCustomized = Boolean(settingsDoc.customized);
          }

          firestoreOrders = await firestoreListDocs<Order>("misbetyy_orders", 200);
          firestoreCustomers = await firestoreListDocs<CustomerRecord>("misbetyy_customers", 200);
        } else {
          console.warn("[Migration] Firestore not configured; seeding defaults only.");
        }

        await saveBoutiqueSettings(settings, settingsCustomized);
        await persistProductsCatalog(products, productsCustomized);

        for (const order of firestoreOrders) {
          if (!order || !order.id || !order.orderNumber) continue;
          await saveOrderRecord(order);
        }

        const nowIso = new Date().toISOString();
        let migratedCustomers = 0;
        for (const c of firestoreCustomers) {
          if (!c || !c.id || !c.email) continue;
          const cleanEmail = c.email.trim().toLowerCase();
          await stageDb
            .prepare(
              `INSERT INTO customers (
                id, email, full_name, password_hash, password_salt,
                email_verified_at, saved_addresses_json, token_version,
                last_login_at, anonymized_at, created_at, updated_at
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(email) DO UPDATE SET
                full_name = excluded.full_name,
                password_hash = excluded.password_hash,
                password_salt = excluded.password_salt,
                email_verified_at = excluded.email_verified_at,
                saved_addresses_json = excluded.saved_addresses_json,
                token_version = excluded.token_version,
                last_login_at = excluded.last_login_at,
                anonymized_at = excluded.anonymized_at,
                updated_at = excluded.updated_at`
            )
            .bind(
              c.id,
              cleanEmail,
              c.fullName || "",
              c.passwordHash || "",
              c.passwordSalt || "",
              c.emailVerifiedAt ?? null,
              JSON.stringify(Array.isArray(c.savedAddresses) ? c.savedAddresses : []),
              Number(c.tokenVersion) || 0,
              c.lastLoginAt ?? null,
              c.anonymizedAt ?? null,
              c.createdAt || nowIso,
              nowIso
            )
            .run();
          migratedCustomers++;
        }

        const authStore = new D1AuthStore();
        const { salt, hash } = await hashPassword(adminPassword);
        await authStore.upsertAdminUser({
          id: "adm_owner_primary",
          email: adminEmail,
          fullName: adminName,
          role: "owner",
          passwordHash: hash,
          passwordSalt: salt,
        });

        return {
          products: products.length,
          productsCustomized,
          settingsCustomized,
          orders: firestoreOrders.length,
          customers: migratedCustomers,
        };
      }
    );

    const dumpTable = (table: string) =>
      sqlite.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[];

    const sqlStatements: string[] = [
      ...buildUpsertStatement(
        "boutique_settings",
        ["id", "settings_json", "customized", "updated_at"],
        ["id"],
        dumpTable("boutique_settings")
      ),
      ...buildUpsertStatement(
        "products",
        [
          "id",
          "boutique_id",
          "title",
          "slug",
          "description",
          "price",
          "discount_price",
          "category",
          "sizes_json",
          "colors_json",
          "color_variants_json",
          "size_stocks_json",
          "in_stock",
          "is_featured",
          "image_url",
          "images_json",
          "shopier_url",
          "free_shipping",
          "sort_order",
          "created_at",
          "updated_at",
        ],
        ["id"],
        dumpTable("products")
      ),
      ...buildUpsertStatement(
        "product_stock",
        ["product_id", "color_key", "size_key", "stock", "updated_at"],
        ["product_id", "color_key", "size_key"],
        dumpTable("product_stock")
      ),
      ...buildUpsertStatement(
        "orders",
        [
          "id",
          "order_number",
          "boutique_id",
          "customer_name",
          "customer_email",
          "customer_phone",
          "customer_phone_digits",
          "encrypted_identity_number",
          "shipping_address",
          "shipping_city",
          "shipping_district",
          "shipping_postal_code",
          "notes",
          "payment_method",
          "payment_status",
          "order_status",
          "total_amount",
          "shipping_fee",
          "discount_amount",
          "coupon_code",
          "tracking_number",
          "stock_deducted",
          "refund_amount",
          "refunded_at",
          "refund_reason",
          "paytr_reference_no",
          "return_request_json",
          "anonymized_at",
          "created_at",
          "updated_at",
        ],
        ["id"],
        dumpTable("orders")
      ),
      ...buildUpsertStatement(
        "order_items",
        [
          "id",
          "order_id",
          "product_id",
          "product_title",
          "size",
          "color",
          "unit_price",
          "quantity",
          "subtotal",
          "image_url",
        ],
        ["id"],
        dumpTable("order_items")
      ),
      ...buildUpsertStatement(
        "customers",
        [
          "id",
          "email",
          "full_name",
          "password_hash",
          "password_salt",
          "email_verified_at",
          "saved_addresses_json",
          "token_version",
          "last_login_at",
          "anonymized_at",
          "created_at",
          "updated_at",
        ],
        ["email"],
        dumpTable("customers")
      ),
      ...buildUpsertStatement(
        "admin_users",
        [
          "id",
          "email",
          "full_name",
          "role",
          "password_hash",
          "password_salt",
          "token_version",
          "is_active",
          "last_login_at",
          "created_at",
          "updated_at",
        ],
        ["email"],
        dumpTable("admin_users"),
        !upsertAdmin
      ),
    ];

    fs.writeFileSync(sqlFilePath, sqlStatements.join("\n") + "\n", "utf8");
    sqlite.close();

    console.log("[Migration] Staged SQL statements:", sqlStatements.length, "Summary:", counts);

    if (applyLocal) {
      const localDb = new LocalSqliteD1Adapter(path.join(webDir, ".data", "local.db"));
      applyInitialSchemaToSqlite(localDb);
      await localDb.exec(fs.readFileSync(sqlFilePath, "utf8"));
      localDb.close();
      console.log("[Migration] Applied cleanly to local .data/local.db");
    }

    if (applyRemote) {
      console.log("[Migration] Executing against remote Cloudflare D1 (misbetyy-db)...");
      execSync(`npx wrangler d1 execute misbetyy-db --remote --file="${sqlFilePath}" --yes`, {
        cwd: webDir,
        stdio: "inherit",
      });
      console.log("[Migration] Remote D1 execution completed!");
    }

    if (!applyRemote && !applyLocal) {
      console.log("[Migration] Dry run complete. Pass --remote and/or --local-db to apply.");
    }

    if (passwordGenerated && (applyRemote || applyLocal)) {
      console.log("\n=== INITIAL ADMIN CREDENTIALS (SAVE & CHANGE AFTER FIRST LOGIN) ===");
      console.log("Admin Email:", adminEmail);
      console.log("Admin Password:", adminPassword);
      console.log("======================================================================\n");
    }
  } finally {
    try {
      if (fs.existsSync(tempDbPath)) fs.unlinkSync(tempDbPath);
    } catch {
      // ignore cleanup error
    }
    try {
      if (fs.existsSync(sqlFilePath)) fs.unlinkSync(sqlFilePath);
    } catch {
      // ignore cleanup error
    }
  }
}

main().catch((err) => {
  console.error("[Migration] Fatal error:", err);
  process.exit(1);
});
