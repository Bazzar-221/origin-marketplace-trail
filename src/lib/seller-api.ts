/**
 * Typed API helpers for the seller dashboard.
 * All data comes from the authenticated backend — no mock values.
 */
import { apiRequest, apiUpload } from './api-client';

export type Period = '7d' | '30d' | '90d' | '12m';

// ---------------------------------------------------------------------------
// Response types
// ---------------------------------------------------------------------------

export interface SellerKpis {
  products: {
    total: number;
    active: number;
    pendingApproval: number;
    draft: number;
  };
  orders: {
    total: number;
    pending: number;
    processing: number;
    completed: number;
    cancelled: number;
  };
  customers: { total: number };
  finance: {
    currency: string;
    totalSalesMinorUnits: string;
    totalEarningsMinorUnits: string;
    pendingPayoutMinorUnits: string;
  };
  seller: {
    verificationStatus: string;
    isActive: boolean;
    businessName: string;
  };
}

export interface AnalyticsSeries {
  date: string;
  orders: number;
  revenueMinorUnits: string;
  earningsMinorUnits: string;
}

export interface SellerAnalytics {
  period: Period;
  from: string;
  to: string;
  series: AnalyticsSeries[];
  ordersByStatus: { status: string; count: number }[];
  topProducts: {
    productId: string;
    name: string;
    revenueMinorUnits: string;
    quantity: number;
    orderCount: number;
  }[];
}

export interface SellerOrderItem {
  id: string;
  productId: string;
  name: string;
  quantity: number;
  unitPriceMinorUnits: string;
  subtotalMinorUnits: string;
  currency: string;
  imageUrl: string | null;
}

export interface SellerOrder {
  id: string;
  orderId: string;
  status: string;
  currency: string;
  subtotalMinorUnits: string;
  sellerEarningsMinorUnits: string;
  commissionMinorUnits: string;
  placedAt: string;
  buyer: { name: string; country: string; email: string };
  lineItems: SellerOrderItem[];
}

export interface SellerOrdersPage {
  items: SellerOrder[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ProductSummary {
  total: number;
  DRAFT: number;
  PENDING_APPROVAL: number;
  ACTIVE: number;
  REJECTED: number;
  ARCHIVED: number;
}

export interface SellerCustomer {
  id: string;
  name: string;
  email: string;
  country: string;
  orderCount: number;
  totalSpentMinorUnits: string;
  currency: string;
  lastOrderAt: string | null;
  customerSince: string;
}

export interface SellerCustomersPage {
  items: SellerCustomer[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface InventoryItem {
  productId: string;
  productName: string;
  productStatus: string;
  imageUrl: string | null;
  quantityOnHand: number;
  quantityReserved: number;
  quantityAvailable: number;
  reorderPoint: number | null;
  isLowStock: boolean;
}

export interface InventorySummary {
  totalProducts: number;
  totalOnHand: number;
  totalReserved: number;
  totalAvailable: number;
  lowStockCount: number;
  items: InventoryItem[];
}

export interface SellerProfile {
  id: string;
  businessName: string;
  displayName: string | null;
  slug: string | null;
  description: string | null;
  country: string;
  region: string | null;
  city: string | null;
  phone: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  websiteUrl: string | null;
  storyTitle: string | null;
  storyBody: string | null;
  craftingTechniques: string | null;
  materialsUsed: string | null;
  verificationStatus: string;
  isActive: boolean;
  sellerType: string;
  createdAt: string;
  updatedAt: string;
}

export interface BackendProduct {
  id: string;
  name: string;
  description?: string;
  status: string;
  wholesalePriceMinorUnits: string;
  retailPriceMinorUnits?: string | null;
  priceCurrency: string;
  moq: number;
  categoryId?: string | null;
  category?: { id?: string; name: string; slug?: string } | null;
  brandId?: string | null;
  brand?: { id: string; name: string; slug: string; logoUrl?: string | null; country?: string | null } | null;
  artisanStory?: Record<string, unknown> | null;
  rejectionReason?: string | null;
  packagingInfo?: string | null;
  weightGrams?: number | null;
  countryOfOrigin: string;
  productionLeadDays: number;
  createdAt: string;
  updatedAt: string;
  images: { id?: string; url: string; isPrimary: boolean; sortOrder?: number; altText?: string | null }[];
  attributes?: { id?: string; name: string; value: string }[];
  variants?: { id?: string; name: string; sku?: string | null; wholesalePriceMinorUnits?: string | null; retailPriceMinorUnits?: string | null; priceCurrency?: string | null; moq?: number | null; stockQuantity: number; isActive: boolean }[];
  certificationRecords?: { id?: string; name: string; issuedBy?: string | null; documentUrl?: string | null }[];
  inventory: { quantityOnHand: number; quantityReserved: number } | null;
}

export interface PublicProductDetail extends BackendProduct {
  seller: { id: string; slug: string | null; businessName: string; displayName?: string | null; country: string; verificationStatus: string; isActive: boolean; description?: string | null; city?: string | null };
  certificationRecords?: { id: string; name: string; issuedBy?: string | null; documentUrl?: string | null }[];
}

export interface ProductsPage {
  items: BackendProduct[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export type ProductCurrency = 'USD' | 'EUR' | 'GBP' | 'ETB';

export interface CreateSellerProductInput {
  name: string;
  description: string;
  wholesalePrice: string;
  priceCurrency: ProductCurrency;
  moq: number;
  countryOfOrigin: string;
  productionLeadDays: number;
  initialStock: number;
  categoryId?: string;
  brandId?: string;
  retailPrice?: string;
  packagingInfo?: string;
  weightGrams?: number;
  listingDetails?: Record<string, unknown>;
  artisanStory?: Record<string, unknown>;
  attributes?: { name: string; value: string }[];
  variants?: Array<{ name: string; sku?: string; wholesalePrice?: string; retailPrice?: string; priceCurrency?: ProductCurrency; moq?: number; stockQuantity: number; isActive?: boolean }>;
  certificationRecords?: Array<{ name: string; issuedBy?: string; documentUrl?: string }>;
}

export interface SellerCategory { id: string; name: string; slug: string; parentId: string | null; description: string | null }
export interface SellerBrand { id: string; name: string; slug: string; country: string | null }

export interface SellerVerificationDocument {
  id: string;
  documentType: string;
  fileName: string;
  uploadedAt: string;
  verified: boolean;
  notes: string | null;
}

export interface EarningsData {
  totalEarningsMinorUnits: string;
  currency: string;
  entries: {
    id: string;
    type: string;
    amountMinorUnits: string;
    currency: string;
    reference: string | null;
    description: string | null;
    createdAt: string;
  }[];
}

// ---------------------------------------------------------------------------
// API fetch functions
// ---------------------------------------------------------------------------

export function fetchSellerKpis(): Promise<SellerKpis> {
  return apiRequest('/seller/dashboard/kpis');
}

export function fetchSellerAnalytics(period: Period): Promise<SellerAnalytics> {
  return apiRequest(`/seller/dashboard/analytics?period=${period}`);
}

export function fetchSellerOrders(page = 1, limit = 20, status?: string): Promise<SellerOrdersPage> {
  const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) qs.set('status', status);
  return apiRequest(`/seller/dashboard/orders?${qs}`);
}

export function fetchSellerProductSummary(): Promise<ProductSummary> {
  return apiRequest('/seller/dashboard/products/summary');
}

export function fetchSellerCustomers(page = 1, limit = 20): Promise<SellerCustomersPage> {
  return apiRequest(`/seller/dashboard/customers?page=${page}&limit=${limit}`);
}

export function fetchSellerInventory(): Promise<InventorySummary> {
  return apiRequest('/seller/dashboard/inventory/summary');
}

// ---------------------------------------------------------------------------
// New endpoints
// ---------------------------------------------------------------------------

export interface ActivityEvent {
  id: string;
  type: 'ORDER' | 'PRODUCT' | 'VERIFICATION' | string;
  title: string;
  description: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface SellerActivity {
  events: ActivityEvent[];
  seller: { verificationStatus: string; isActive: boolean; businessName: string };
}

export interface CategoryRevenue {
  category: string;
  revenueMinorUnits: string;
}

export interface SellerInsights {
  period: string;
  orders: { current: number; previous: number; changePct: number | null };
  revenue: { currentMinorUnits: string; previousMinorUnits: string; changePct: number | null };
  reviews: { total: number };
  salesByCategory: CategoryRevenue[];
  seller: { verificationStatus: string; businessName: string };
}

export interface ReadinessStep {
  key: string;
  label: string;
  done: boolean;
  url: string;
}

export interface SellerReadiness {
  steps: ReadinessStep[];
  doneCount: number;
  totalCount: number;
  completionPct: number;
  verificationStatus: string;
  isActive: boolean;
}

export function fetchSellerActivity(): Promise<SellerActivity> {
  return apiRequest('/seller/dashboard/activity');
}

export function fetchSellerInsights(): Promise<SellerInsights> {
  return apiRequest('/seller/dashboard/insights');
}

export function fetchSellerReadiness(): Promise<SellerReadiness> {
  return apiRequest('/seller/dashboard/readiness');
}

export function fetchSellerProfile(): Promise<SellerProfile> {
  return apiRequest('/suppliers/me');
}

export function fetchSellerProducts(page = 1, limit = 20, filters: { q?: string; status?: string; reviewState?: 'changes_requested' | 'suspended'; inventoryStatus?: 'in_stock' | 'out_of_stock'; sortBy?: string; sortDir?: 'asc' | 'desc' } = {}): Promise<ProductsPage> {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  return apiRequest(`/products/mine?${query.toString()}`);
}

export function fetchSellerCategories(): Promise<SellerCategory[]> { return apiRequest('/products/categories'); }
export function fetchSellerBrands(): Promise<SellerBrand[]> { return apiRequest('/products/brands'); }
export function fetchSellerProduct(id: string): Promise<BackendProduct> { return apiRequest(`/products/mine/${encodeURIComponent(id)}`); }
export function fetchPublicProduct(id: string): Promise<PublicProductDetail> { return apiRequest(`/products/${encodeURIComponent(id)}`); }

export function createSellerProduct(input: CreateSellerProductInput): Promise<BackendProduct> {
  return apiRequest('/products', { method: 'POST', body: JSON.stringify(input) });
}

export function uploadSellerProductImage(productId: string, file: File): Promise<BackendProduct['images'][number]> {
  const body = new FormData();
  body.append('image', file);
  return apiUpload(`/products/${encodeURIComponent(productId)}/images`, body);
}

export function publishSellerProduct(productId: string): Promise<BackendProduct> {
  return apiRequest(`/products/${encodeURIComponent(productId)}/publish`, { method: 'POST' });
}

export function updateSellerProduct(productId: string, input: Partial<CreateSellerProductInput>): Promise<BackendProduct> {
  return apiRequest(`/products/${encodeURIComponent(productId)}`, { method: 'PATCH', body: JSON.stringify(input) });
}

export function removeSellerProductImage(productId: string, imageId: string): Promise<{ removed: boolean }> {
  return apiRequest(`/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}`, { method: 'DELETE' });
}

export function replaceSellerProductImage(productId: string, imageId: string, file: File): Promise<BackendProduct['images'][number]> {
  const body = new FormData();
  body.append('image', file);
  return apiUpload(`/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}`, body, 'PATCH');
}

export function reorderSellerProductImages(productId: string, imageIds: string[]): Promise<BackendProduct['images']> {
  return apiRequest(`/products/${encodeURIComponent(productId)}/images/order`, { method: 'PATCH', body: JSON.stringify({ imageIds }) });
}

export function archiveSellerProduct(productId: string): Promise<{ status: string }> {
  return apiRequest(`/products/${encodeURIComponent(productId)}`, { method: 'DELETE' });
}

export function fetchSellerVerificationDocuments(): Promise<SellerVerificationDocument[]> {
  return apiRequest('/suppliers/me/verification/documents');
}

export function fetchSellerEarnings(sellerId: string): Promise<EarningsData> {
  return apiRequest(`/suppliers/${encodeURIComponent(sellerId)}/earnings`);
}

export function updateSellerProfile(data: Partial<{
  businessName: string;
  description: string;
  city: string;
  region: string;
  websiteUrl: string;
  phone: string;
  storyTitle: string;
  storyBody: string;
  craftingTechniques: string;
  materialsUsed: string;
  slug: string;
}>): Promise<SellerProfile> {
  return apiRequest('/suppliers/me/profile', {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

// ---------------------------------------------------------------------------
// Money formatting helpers
// ---------------------------------------------------------------------------

export function formatMinorUnits(minorUnits: string | number | bigint, currency = 'USD'): string {
  const amount = Number(minorUnits) / 100;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount);
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(n);
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
