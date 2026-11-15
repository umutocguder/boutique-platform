/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

export {
  anonymizeCustomerOrders,
  applyStockDeduction,
  deductStockForOrder,
  deleteSingleProductById,
  findOrderByNumber,
  hasCustomerPreviousPaidOrders,
  loadAllOrders,
  loadCurrentProductsCatalog,
  loadCurrentSettings,
  loadOrdersForCustomer,
  loadOrdersPage,
  loadProductsCatalogWithMeta,
  loadSettingsWithMeta,
  persistProductsCatalog,
  resetBoutiqueSettings,
  resetProductsCatalog,
  saveBoutiqueSettings,
  saveOrderRecord,
} from "./d1/store-repository.ts";
export type {
  OrdersPageQuery,
  OrdersPageResult,
  StoredCatalogResult,
} from "./d1/store-repository.ts";
