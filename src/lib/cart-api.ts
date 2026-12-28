/**
 * Typed API helpers for cart, orders, and payments.
 * All calls go through the existing apiRequest from api-client.ts.
 */
import { apiRequest } from './api-client';

// ---------------------------------------------------------------------------
// Response types
// ---------------------------------------------------------------------------

export interface DbCartItem {
  id: string;
  cartId: string;
  productId: string;
  variantId?: string | null;
  quantity: number;
  addedAt: string;
  product: {
    id: string;
    name: string;
    slug: string;
    wholesalePriceMinorUnits: string;
    retailPriceMinorUnits?: string | null;
    priceCurrency: string;
    countryOfOrigin: string;
    moq: number;
    variants: Array<{ id: string; name: string; sku: string | null }>;
    images: Array<{ id: string; url: string; isPrimary: boolean }>;
    seller: { businessName: string };
    inventory: { quantityOnHand: number; quantityReserved: number } | null;
  };
}

export interface DbCart {
  id: string;
  buyerProfileId: string;
  items: DbCartItem[];
}

export interface OrderSellerProfile {
  businessName: string;
  country: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  productNameSnapshot: string;
  sellerNameSnapshot: string;
  unitPriceMinorUnits: string;
  currency: string;
  quantity: number;
  moqSnapshot: number;
  subtotalMinorUnits: string;
  originalCurrency?: string | null;
  transactionCurrency?: string | null;
  originalUnitPrice?: string | null;
  transactionUnitPrice?: string | null;
  originalSubtotal?: string | null;
  transactionSubtotal?: string | null;
}

export interface SellerOrder {
  id: string;
  orderId: string;
  sellerProfileId: string;
  currency: string;
  subtotalMinorUnits: string;
  totalMinorUnits: string;
  commissionBps: number;
  commissionMinorUnits: string;
  sellerEarningsMinorUnits: string;
  status: string;
  items: OrderItem[];
  sellerProfile: OrderSellerProfile;
}

export interface OrderAddress {
  id: string;
  label: string | null;
  recipientName: string;
  street: string;
  city: string;
  region: string | null;
  postalCode: string | null;
  country: string;
  phone: string | null;
}

export interface Order {
  id: string;
  buyerProfileId: string;
  status: string;
  currency: string;
  subtotalMinorUnits: string;
  totalMinorUnits: string;
  placedAt: string;
  cancelledAt: string | null;
  cancelReason: string | null;
  sellerOrders: SellerOrder[];
  address: OrderAddress | null;
}

export interface CheckoutQuote {
  quoteToken: string;
  currency: 'USD' | 'ETB';
  originalCurrency: 'USD';
  transactionCurrency: 'USD' | 'ETB';
  originalSubtotal: string;
  convertedSubtotal: string;
  shippingAmount: string;
  discountAmount: string;
  taxAmount: string;
  finalAmount: string;
  finalAmountMinorUnits: string;
  exchangeRate: number | null;
  exchangeRateProvider: string | null;
  exchangeRateTimestamp: string | null;
  expiresAt: string;
}

export interface OrdersPage {
  items: Order[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaymentInit {
  checkoutUrl: string;
  paymentId: string;
}

export interface PaymentVerify {
  verified: boolean;
  status: string;
}

export interface PaymentAttempt {
  id: string;
  orderId: string;
  status: string;
}

export interface ChapaPaymentMethod {
  name: string;
  slug: string;
  canProcessPayments: boolean;
  canProcessDirectCharge: boolean;
  currency: string;
  countryCode: string;
  isEnabled: boolean;
  minAmount: number;
  maxAmount: number;
}

export function paymentCountryCode(country: string): string {
  const normalized = country.trim().toLowerCase();
  if (/^[a-z]{2}$/i.test(country.trim())) return country.trim().toUpperCase();
  const countryCodes: Record<string, string> = {
    ethiopia: "ET", uganda: "UG", djibouti: "DJ", canada: "CA",
    "united states": "US", "united states of america": "US", "united kingdom": "GB",
    uk: "GB", britain: "GB", germany: "DE", france: "FR", "united arab emirates": "AE",
    uae: "AE", kenya: "KE", "south africa": "ZA", australia: "AU", netherlands: "NL",
    italy: "IT", spain: "ES", sweden: "SE", norway: "NO", switzerland: "CH",
    japan: "JP", china: "CN", india: "IN", rwanda: "RW", tanzania: "TZ",
    "south sudan": "SS", sudan: "SD", somalia: "SO", nigeria: "NG", ghana: "GH",
    egypt: "EG", "saudi arabia": "SA", turkey: "TR", brazil: "BR", mexico: "MX",
  };
  return countryCodes[normalized] ?? "";
}

// ---------------------------------------------------------------------------
// Cart API
// ---------------------------------------------------------------------------

export function fetchCart(): Promise<DbCart> {
  return apiRequest('/cart');
}

export function addToDbCart(productId: string, quantity: number): Promise<DbCartItem> {
  return apiRequest('/cart/items', {
    method: 'POST',
    body: JSON.stringify({ productId, quantity }),
  });
}

export function updateDbCartItem(
  itemId: string,
  quantity: number,
): Promise<DbCartItem | { removed: true }> {
  return apiRequest(`/cart/items/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
}

export function removeDbCartItem(itemId: string): Promise<{ removed: true }> {
  return apiRequest(`/cart/items/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
}

// ---------------------------------------------------------------------------
// Orders API
// ---------------------------------------------------------------------------

export function fetchCheckoutQuote(currency: 'USD' | 'ETB', addressId?: string): Promise<CheckoutQuote> {
  const query = new URLSearchParams({ currency });
  if (addressId) query.set('addressId', addressId);
  return apiRequest(`/orders/quote?${query.toString()}`);
}

export function createOrder(addressId?: string, currency: 'USD' | 'ETB' = 'USD', quoteToken?: string): Promise<Order> {
  return apiRequest('/orders', {
    method: 'POST',
    body: JSON.stringify({ addressId, currency, ...(quoteToken ? { quoteToken } : {}) }),
  });
}

export function fetchMyOrders(page = 1): Promise<OrdersPage> {
  return apiRequest(`/orders?page=${page}&limit=20`);
}

export function fetchOrder(id: string): Promise<Order> {
  return apiRequest(`/orders/${encodeURIComponent(id)}`);
}

export function cancelOrder(id: string, reason?: string): Promise<Order> {
  return apiRequest(`/orders/${encodeURIComponent(id)}/cancel`, {
    method: 'PATCH',
    body: JSON.stringify({ reason }),
  });
}

// ---------------------------------------------------------------------------
// Payments API
// ---------------------------------------------------------------------------

export function initPayment(
  orderId: string,
  provider: string,
  returnUrl?: string,
  idempotencyKey?: string,
  paymentMethod?: string,
): Promise<PaymentInit> {
  return apiRequest('/payments/checkout', {
    method: 'POST',
    body: JSON.stringify({
      orderId, provider,
      ...(returnUrl ? { returnUrl } : {}),
      ...(idempotencyKey ? { idempotencyKey } : {}),
      ...(paymentMethod ? { paymentMethod } : {}),
    }),
  });
}

export function fetchChapaPaymentMethods(countryCode: string, currency: string, amountMinorUnits?: number, shippingCountry?: string): Promise<ChapaPaymentMethod[]> {
  const query = new URLSearchParams({ countryCode, currency });
  if (amountMinorUnits !== undefined) query.set("amount", String(amountMinorUnits));
  if (shippingCountry) query.set("shippingCountry", shippingCountry);
  return apiRequest(`/payments/methods?${query.toString()}`);
}

export function verifyPayment(paymentId: string): Promise<PaymentVerify> {
  return apiRequest(`/payments/${encodeURIComponent(paymentId)}/verify`, { method: 'POST' });
}

export function fetchPayment(paymentId: string): Promise<PaymentAttempt> {
  return apiRequest(`/payments/${encodeURIComponent(paymentId)}`);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Convert minor units (integer cents) to a display amount. */
export function minorToAmount(minor: string | number): number {
  return Number(minor) / 100;
}

/** Format minor units as a currency string. */
export function formatMinor(minor: string | number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(
    Number(minor) / 100,
  );
}

export function majorAmountToMinor(amount: string): string {
  const match = /^(-?)(\d+)(?:\.(\d{0,2}))?$/.exec(amount);
  if (!match) throw new Error('Invalid stored decimal amount.');
  const sign = match[1] === '-' ? -1n : 1n;
  const whole = BigInt(match[2]);
  const fraction = BigInt((match[3] ?? '').padEnd(2, '0'));
  return (sign * (whole * 100n + fraction)).toString();
}

/** Order status → human-readable label. */
export function orderStatusLabel(status: string): string {
  const map: Record<string, string> = {
    PENDING_PAYMENT: 'Pending Payment',
    PAID: 'Paid',
    PROCESSING: 'Processing',
    READY_FOR_SHIPMENT: 'Ready for Shipment',
    SHIPPED: 'Shipped',
    DELIVERED: 'Delivered',
    REFUND_PENDING: 'Refund Pending',
    REFUNDED: 'Refunded',
    CANCELLED: 'Cancelled',
  };
  return map[status] ?? status;
}

/** Order status → Tailwind badge colour classes. */
export function orderStatusClass(status: string): string {
  if (status === 'CANCELLED' || status === 'REFUNDED') return 'bg-destructive/10 text-destructive';
  if (status === 'DELIVERED') return 'bg-green-100 text-green-800';
  if (status === 'SHIPPED' || status === 'READY_FOR_SHIPMENT') return 'bg-blue-100 text-blue-800';
  if (status === 'PAID' || status === 'PROCESSING') return 'bg-gold-soft text-foreground';
  return 'bg-muted text-muted-foreground';
}
