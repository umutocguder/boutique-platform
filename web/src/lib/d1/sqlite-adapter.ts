/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import type { D1Database, D1ExecResult, D1PreparedStatement, D1Result } from "./types.ts";

type SqliteModule = typeof import("node:sqlite");
type SqliteDbInstance = InstanceType<SqliteModule["DatabaseSync"]>;

const require = createRequire(import.meta.url);

function loadSqliteModule(): SqliteModule {
  return require("node:sqlite") as SqliteModule;
}

function normalizeSqlValue(val: unknown): string | number | bigint | Uint8Array | null {
  if (val === undefined || val === null) return null;
  if (typeof val === "boolean") return val ? 1 : 0;
  if (typeof val === "number" || typeof val === "string" || typeof val === "bigint") return val;
  if (val instanceof Uint8Array) return val;
  return JSON.stringify(val);
}

class SqlitePreparedStatement implements D1PreparedStatement {
  private readonly db: SqliteDbInstance;
  private readonly query: string;
  private readonly params: unknown[];

  constructor(db: SqliteDbInstance, query: string, params: unknown[] = []) {
    this.db = db;
    this.query = query;
    this.params = params;
  }

  bind(...values: unknown[]): D1PreparedStatement {
    return new SqlitePreparedStatement(
      this.db,
      this.query,
      values.map((v) => normalizeSqlValue(v))
    );
  }

  private execQuery<T>(): { rows: T[]; changes: number; lastInsertRowid: number } {
    const stmt = this.db.prepare(this.query);
    const trimmed = this.query.trim().toUpperCase();
    const returnsRows =
      trimmed.startsWith("SELECT") ||
      trimmed.startsWith("PRAGMA") ||
      trimmed.startsWith("WITH") ||
      /\bRETURNING\b/i.test(this.query);

    if (returnsRows) {
      const rows = stmt.all(...(this.params as never[])) as T[];
      return { rows, changes: 0, lastInsertRowid: 0 };
    }

    const res = stmt.run(...(this.params as never[]));
    return {
      rows: [],
      changes: Number(res.changes ?? 0),
      lastInsertRowid: Number(res.lastInsertRowid ?? 0),
    };
  }

  async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
    const stmt = this.db.prepare(this.query);
    const row = stmt.get(...(this.params as never[])) as Record<string, unknown> | undefined;
    if (!row) return null;
    if (colName) {
      return (row[colName] as T) ?? null;
    }
    return row as T;
  }

  async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const start = Date.now();
    const { rows, changes, lastInsertRowid } = this.execQuery<T>();
    return {
      results: rows,
      success: true,
      meta: {
        changes,
        last_row_id: lastInsertRowid,
        changed_db: changes > 0,
        duration: Date.now() - start,
      },
    };
  }

  async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    return this.run<T>();
  }

  async raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<T[]> {
    const { rows } = this.execQuery<Record<string, unknown>>();
    if (rows.length === 0) return [];
    const cols = Object.keys(rows[0]);
    const data = rows.map((row) => cols.map((c) => row[c])) as unknown as T[];
    if (options?.columnNames) {
      return [cols as unknown as T, ...data];
    }
    return data;
  }
}

export class LocalSqliteD1Adapter implements D1Database {
  public readonly rawDb: SqliteDbInstance;

  constructor(filename = ":memory:") {
    if (filename !== ":memory:") {
      fs.mkdirSync(path.dirname(filename), { recursive: true });
    }
    const { DatabaseSync } = loadSqliteModule();
    this.rawDb = new DatabaseSync(filename);
    this.rawDb.exec("PRAGMA foreign_keys = ON;");
    this.rawDb.exec("PRAGMA journal_mode = WAL;");
  }

  prepare(query: string): D1PreparedStatement {
    return new SqlitePreparedStatement(this.rawDb, query);
  }

  async batch<T = Record<string, unknown>>(
    statements: D1PreparedStatement[]
  ): Promise<D1Result<T>[]> {
    this.rawDb.exec("BEGIN IMMEDIATE;");
    try {
      const results: D1Result<T>[] = [];
      for (const stmt of statements) {
        results.push(await stmt.run<T>());
      }
      this.rawDb.exec("COMMIT;");
      return results;
    } catch (error) {
      try {
        this.rawDb.exec("ROLLBACK;");
      } catch {
        // Ignore rollback errors if already rolled back
      }
      throw error;
    }
  }

  async exec(query: string): Promise<D1ExecResult> {
    const start = Date.now();
    this.rawDb.exec(query);
    return { count: 1, duration: Date.now() - start };
  }

  close(): void {
    this.rawDb.close();
  }
}

export function applyInitialSchemaToSqlite(adapter: LocalSqliteD1Adapter): void {
  const candidates = [
    path.resolve(process.cwd(), "migrations"),
    path.resolve(process.cwd(), "web/migrations"),
    path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../../migrations"),
  ];
  const migrationsDir = candidates.find((dir) => fs.existsSync(path.join(dir, "0001_initial_schema.sql")));
  if (!migrationsDir) {
    throw new Error("INITIAL_SCHEMA_SQL_NOT_FOUND");
  }

  // The local dev DB file persists across restarts, so each migration (ALTER TABLE included) runs once.
  adapter.rawDb.exec("CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY);");
  const applied = new Set(
    adapter.rawDb
      .prepare("SELECT name FROM schema_migrations")
      .all()
      .map((row) => String((row as { name: unknown }).name))
  );
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => /^\d+_.*\.sql$/.test(file))
    .sort();
  for (const file of files) {
    if (applied.has(file)) continue;
    adapter.rawDb.exec(fs.readFileSync(path.join(migrationsDir, file), "utf-8"));
    adapter.rawDb.prepare("INSERT OR IGNORE INTO schema_migrations (name) VALUES (?)").run(file);
  }
}

export function createTestD1Database(): LocalSqliteD1Adapter {
  const adapter = new LocalSqliteD1Adapter(":memory:");
  applyInitialSchemaToSqlite(adapter);
  return adapter;
}
