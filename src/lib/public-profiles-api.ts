import { apiRequest } from './api-client';

export interface PublicListing {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceCurrency: string;
  wholesalePriceMinorUnits: string | number;
  retailPriceMinorUnits?: string | number | null;
  images: Array<{ id: string; url: string; isPrimary: boolean }>;
  category?: { id: string; name: string; slug: string } | null;
  brand?: { id: string; name: string; slug: string; logoUrl?: string | null } | null;
  seller: { id?: string; slug?: string | null; businessName: string; displayName?: string | null; verificationStatus: string };
  rating?: { averageRating: number | null; count: number };
}

export interface PublicCategory {
  id: string;
  name: string;
  slug: string;
}

export interface PublicProductPage {
  items: PublicListing[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface SellerStorefront {
  id: string;
  slug: string;
  businessName: string;
  displayName?: string | null;
  description?: string | null;
  country: string;
  region?: string | null;
  city?: string | null;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  storyTitle?: string | null;
  storyBody?: string | null;
  craftingTechniques?: string | null;
  materialsUsed?: string | null;
  sellerType: string;
  verificationStatus: string;
  verifiedSeller: boolean;
  createdAt: string;
  activeProductCount: number;
  followerCount: number;
  isFollowing: boolean;
  productReviewSummary: { averageRating: number | null; count: number };
  sellerRating: null;
}

export interface PublicBrand {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  logoUrl?: string | null;
  country?: string | null;
  verified: boolean;
  activeProductCount: number;
  owner: null;
  story: null;
}

function queryString(values: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== '') query.set(key, String(value));
  return query.toString();
}

export function fetchSellerStorefront(slug: string): Promise<SellerStorefront> {
  return apiRequest(`/sellers/${encodeURIComponent(slug)}/storefront`);
}

export interface FilterFacets {
  origins: string[];
  certifications: string[];
  sellerTypes: string[];
}

export function fetchPublicProducts(values: {
  page?: number;
  limit?: number;
  q?: string;
  categoryId?: string;
  origin?: string;
  minPrice?: number;
  maxPrice?: number;
  minMoq?: number;
  maxMoq?: number;
  certifications?: string;   // comma-separated
  sellerTypes?: string;      // comma-separated
  inventoryStatus?: 'in_stock' | 'out_of_stock';
  verifiedOnly?: boolean;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}): Promise<PublicProductPage> {
  return apiRequest(`/products?${queryString(values as Record<string, string | number | undefined>)}`);
}

export function fetchFilterFacets(): Promise<FilterFacets> {
  return apiRequest('/products/facets');
}

export function fetchPublicCategories(): Promise<PublicCategory[]> {
  return apiRequest('/products/categories');
}

export function fetchSellerStoreProducts(slug: string, values: { page?: number; limit?: number; q?: string; categoryId?: string; minPrice?: number; maxPrice?: number; minRating?: number; sort?: string }): Promise<PublicProductPage> {
  return apiRequest(`/sellers/${encodeURIComponent(slug)}/products?${queryString(values)}`);
}

export function fetchSellerPublicReviews(slug: string, page = 1, limit = 20): Promise<{ items: unknown[]; total: number; page: number; limit: number }> {
  return apiRequest(`/sellers/${encodeURIComponent(slug)}/reviews?${queryString({ page, limit })}`);
}

export function fetchBrand(slug: string): Promise<PublicBrand> {
  return apiRequest(`/brands/${encodeURIComponent(slug)}`);
}

export function fetchBrandProducts(slug: string, values: { page?: number; limit?: number; q?: string; categoryId?: string; minPrice?: number; maxPrice?: number; minRating?: number; sort?: string }): Promise<PublicProductPage> {
  return apiRequest(`/brands/${encodeURIComponent(slug)}/products?${queryString(values)}`);
}

export async function fetchArtisanProfile(slug: string): Promise<never> {
  return apiRequest(`/artisans/${encodeURIComponent(slug)}`);
}

export async function fetchFollowingSellers(): Promise<Array<Pick<SellerStorefront, 'id' | 'slug' | 'businessName' | 'logoUrl' | 'country'>>> {
  return apiRequest('/users/me/following');
}

export function followSeller(sellerId: string): Promise<{ following: boolean; followerCount: number }> {
  return apiRequest(`/sellers/${encodeURIComponent(sellerId)}/follow`, { method: 'POST' });
}

export function unfollowSeller(sellerId: string): Promise<{ following: boolean; followerCount: number }> {
  return apiRequest(`/sellers/${encodeURIComponent(sellerId)}/follow`, { method: 'DELETE' });
}
