/**
 * Created by 11Hopem
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11Hopem Proprietary License.
 */

export type ThemePreset = 'luxury' | 'minimal' | 'streetwear' | 'bohemian';
export type PostStatus = 'draft' | 'scheduled' | 'published';
export type SocialPlatform = 'instagram' | 'tiktok' | 'pinterest' | 'facebook';

export interface Boutique {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  whatsappNumber: string;
  instagramHandle: string;
  logoUrl?: string;
  themePreset: ThemePreset;
  address?: string;
  city?: string;
  rating?: number;
  reviewCount?: number;
  openingHours?: string;
  paymentMethods?: string[];
  googleMapsUrl?: string;
}


export interface BrandingProfile {
  id: string;
  boutiqueId: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  fontHeading: string;
  fontBody: string;
  brandVoice: string;
}

export interface ColorVariant {
  color: string;
  sizes: string[];
  sizeStocks?: Record<string, number>;
}

export interface Product {
  id: string;
  boutiqueId: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  discountPrice?: number;
  category: string;
  sizes: string[];
  colors: string[];
  colorVariants?: ColorVariant[];
  sizeStocks?: Record<string, number>;
  inStock: boolean;
  isFeatured?: boolean;
  imageUrl?: string;
  images?: string[];
  shopierUrl?: string;
  freeShipping?: boolean;
}

export interface SocialPost {
  id: string;
  boutiqueId: string;
  platform: SocialPlatform;
  caption: string;
  hashtags: string[];
  scheduledAt?: string;
  status: PostStatus;
}

export interface CartItem {
  id: string; // product.id + '-' + size + '-' + color
  productId: string;
  title: string;
  slug: string;
  price: number;
  size: string;
  color: string;
  quantity: number;
  imageUrl?: string;
  freeShipping?: boolean;
}

export type PaymentMethod = 'credit_card' | 'bank_transfer' | 'cash_on_delivery' | 'shopier';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type OrderStatus = 'received' | 'preparing' | 'shipped' | 'delivered' | 'cancelled';

export interface CustomerUser {
  id: string;
  fullName: string;
  email: string;
  phone?: string;
  savedAddresses?: CustomerAddress[];
  createdAt: string;
}

export interface CustomerAddress {
  fullName: string;
  phone: string;
  email: string;
  identityNumber?: string;
  encryptedIdentityNumber?: string;
  city: string;
  district: string;
  address: string;
  postalCode?: string;
  orderNote?: string;
}

export interface CouponConfig {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrderAmount?: number;
  active: boolean;
  firstOrderOnly?: boolean;
  expiresAt?: string;
  description?: string;
  // Counted from paid and refunded orders that carry this coupon code.
  maxUses?: number;
  perCustomer?: number;
}

export interface ReturnAgreementConfig {
  carrierName: string;
  agreementCode: string;
  policyDays: number;
}

export interface ReturnRequest {
  id: string;
  status: 'requested' | 'approved' | 'rejected' | 'completed';
  itemIds: string[];
  reason: string;
  note?: string;
  returnCarrier: string;
  returnShippingCode: string;
  requestedAmount: number;
  requestedAt: string;
  resolvedAt?: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productTitle: string;
  size: string;
  color: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  imageUrl?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  boutiqueId: string;
  // Set only when a verified account placed the order; guest orders have no customerId.
  customerId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  encryptedIdentityNumber?: string;
  shippingAddress: string;
  shippingCity: string;
  shippingDistrict?: string;
  shippingPostalCode?: string;
  // Separate invoice address from checkout; absent when the order used the shipping address.
  billingContactName?: string;
  billingAddress?: string;
  billingCity?: string;
  billingDistrict?: string;
  // Server-stamped proof of acceptance of the distance-sales contract and pre-information form.
  consentAcceptedAt?: string;
  consentDocVersion?: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  totalAmount: number;
  shippingFee: number;
  discountAmount: number;
  couponCode?: string;
  trackingNumber?: string;
  stockDeducted?: boolean;
  items: OrderItem[];
  createdAt: string;
  // Set when the order is marked delivered; the return window counts from here.
  deliveredAt?: string;
  refundAmount?: number;
  refundedAt?: string;
  refundReason?: string;
  paytrReferenceNo?: string;
  returnRequest?: ReturnRequest;
  anonymizedAt?: string;
}

