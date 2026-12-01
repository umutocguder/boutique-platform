/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("preview environment binds only its own D1 database and R2 bucket, never production", () => {
  const toml = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");
  const preview = toml.slice(toml.indexOf("[env.preview]"));
  const productionDbId = "820f576d-d391-41fc-aef1-98d585566798";

  assert.ok(!preview.includes(productionDbId), "preview must not bind the production D1 database");
  assert.ok(!/bucket_name\s*=\s*"misbetyy-media"\s*$/m.test(preview), "preview must not bind the production R2 bucket");
  assert.match(preview, /database_name = "misbetyy-db-preview"/);
  assert.match(preview, /bucket_name = "misbetyy-media-preview"/);
});
