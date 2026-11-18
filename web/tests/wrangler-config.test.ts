/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("preview environment declares no active D1 or R2 bindings", () => {
  const toml = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
  const preview = toml.slice(toml.indexOf("[env.preview]"));
  const activeLines = preview
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));

  assert.deepEqual(activeLines, ["[env.preview]"]);
});
