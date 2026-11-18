/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { BACKUP_TABLES, buildExportArgs } from "../scripts/exportD1Backup.mjs";

test("D1 backup exports customers and orders from remote by default, to the given file", () => {
  const args = buildExportArgs("/tmp/out.sql");
  assert.deepEqual(args.slice(0, 4), ["d1", "export", "misbetyy-db", "--remote"]);
  assert.equal(args[args.indexOf("--output") + 1], "/tmp/out.sql");
  assert.ok(BACKUP_TABLES.includes("customers"));
  assert.ok(BACKUP_TABLES.includes("orders"));
  assert.ok(args.includes("customers") && args.includes("orders"));
});

test("D1 backup can target the local database explicitly", () => {
  const args = buildExportArgs("/tmp/out.sql", "--local");
  assert.equal(args[3], "--local");
  assert.ok(!args.includes("--remote"));
});
