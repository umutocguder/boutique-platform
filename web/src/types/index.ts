/**
 * Created by 11hopem (11 Hopem Software Ltd. Şti.)
 * Copyright (c) 2026 11hopem. All rights reserved.
 * Licensed under 11 Hopem Software Proprietary License.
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
  inStock: boolean;
  isFeatured: boolean;
  imageUrl?: string;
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
