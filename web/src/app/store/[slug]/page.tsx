/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

import StorefrontView from "@/components/storefront-view";

export function generateStaticParams() {
  return [{ slug: "misbetyy" }];
}

export default function StorePage() {
  return <StorefrontView />;
}
