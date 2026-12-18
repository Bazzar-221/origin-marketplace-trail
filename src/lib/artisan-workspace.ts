/**
 * Artisan Workspace — in-memory data models and localStorage helpers.
 *
 * All financial figures are stored verbatim; no commission percentages are
 * hard-coded here. The platform commission field is set by the platform
 * configuration (PLATFORM_COMMISSION_RATE) so it can be changed from one
 * place. Transaction records are append-only once written.
 */

// ---------------------------------------------------------------------------
// Configuration — change here when real backend integration exists
// ---------------------------------------------------------------------------

/** Platform commission rate as a decimal (e.g. 0.15 = 15 %). */
export const PLATFORM_COMMISSION_RATE = 0.15;

// ---------------------------------------------------------------------------
// Product management
// ---------------------------------------------------------------------------

export type ProductStatus =
  | "draft"
  | "pending-approval"
  | "active"
  | "rejected"
  | "out-of-stock"
  | "archived";

export interface ArtisanProduct {
  id: string;
  artisanId: string;
  name: string;
  description: string;
  category: string;
  images: string[]; // URLs / data-URIs
  videoUrl?: string;
  priceUsd: number;
  currency: "USD" | "ETB";
  stock: number;
  weightKg?: number;
  dimensionsCm?: { l: number; w: number; h: number };
  materials: string;
  productionTimeDays: number;
  origin: string;
  condition: "new" | "handmade" | "vintage";
  shippingInfo: string;
  // Product story
  madeBy: string;
  madeWhere: string;
  howMade: string;
  techniques: string;
  culturalMeaning: string;
  status: ProductStatus;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
  // Soft analytics (incremented client-side until real analytics exist)
  views: number;
  clicks: number;
  wishlistCount: number;
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

export type ArtisanOrderStatus =
  | "new"
  | "pending"
  | "processing"
  | "ready-for-collection"
  | "completed"
  | "cancelled";

export interface ArtisanOrder {
  id: string;
  artisanId: string;
  productId: string;
  productName: string;
  productImage: string;
  customerName: string;
  customerCountry: string;
  quantity: number;
  unitPriceUsd: number;
  totalUsd: number;
  shippingDestination: string;
  orderDate: string;
  status: ArtisanOrderStatus;
  productionNotes?: string;
  /** Set by artisan to signal to warehouse that order is ready */
  readyAt?: string;
}

// ---------------------------------------------------------------------------
// Wholesale requests
// ---------------------------------------------------------------------------

export type WholesaleRequestStatus =
  | "new"
  | "under-discussion"
  | "quotation-sent"
  | "accepted"
  | "rejected"
  | "completed";

export interface ArtisanWholesaleRequest {
  id: string;
  artisanId: string;
  buyerCompany: string;
  buyerContact: string;
  productId: string;
  productName: string;
  requestedQty: number;
  targetPriceUsd: number;
  destinationCountry: string;
  requestedDeliveryDate: string;
  message: string;
  status: WholesaleRequestStatus;
  quotationUsd?: number;
  proposedQty?: number;
  productionEstimateDays?: number;
  artisanNotes?: string;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Messages
// ---------------------------------------------------------------------------

export type MessageParticipantType = "customer" | "wholesale-buyer" | "admin" | "warehouse";

export interface ArtisanMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderType: "artisan" | MessageParticipantType;
  body: string;
  imageUrl?: string;
  orderId?: string;
  productId?: string;
  createdAt: string;
  read: boolean;
}

export interface ArtisanConversation {
  id: string;
  artisanId: string;
  participantName: string;
  participantType: MessageParticipantType;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
  orderId?: string;
  productId?: string;
}

// ---------------------------------------------------------------------------
// Financial — transactions and payouts
// ---------------------------------------------------------------------------

export type TransactionPaymentStatus = "pending" | "processing" | "paid" | "failed" | "on-hold";
export type PayoutStatus = "pending" | "processing" | "paid" | "failed" | "on-hold";

export interface ArtisanTransaction {
  id: string;
  artisanId: string;
  orderId: string;
  productName: string;
  productRevenueUsd: number;
  platformCommissionUsd: number;
  shippingDeductionUsd: number;
  otherDeductionsUsd: number;
  netEarningsUsd: number;
  date: string;
  paymentStatus: TransactionPaymentStatus;
}

export interface ArtisanPayout {
  id: string;
  artisanId: string;
  amountUsd: number;
  paymentMethod: string;
  paidAt?: string;
  transactionRef?: string;
  status: PayoutStatus;
  requestedAt: string;
}

// ---------------------------------------------------------------------------
// Artisan profile extension (stored in localStorage alongside AccountProfile)
// ---------------------------------------------------------------------------

export interface ArtisanProfileExtension {
  workshopName?: string;
  region?: string;
  city?: string;
  biography?: string;
  yearsExperience?: number;
  craftSpecializations?: string[];
  languagesSpoken?: string[];
  contactEmail?: string;
  contactPhone?: string;
  workshopInfo?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  websiteUrl?: string;
  // Our Story
  storyHowStarted?: string;
  storyCulturalBackground?: string;
  storyMaterials?: string;
  storyInspiration?: string;
  storyProcess?: string;
  storyCulturalSignificance?: string;
  workshopPhotos?: string[]; // data-URIs / URLs
  verificationStatus?: "unverified" | "pending" | "verified" | "rejected";
  profileCompletionPct?: number;
}

// ---------------------------------------------------------------------------
// Storage helpers
// ---------------------------------------------------------------------------

function readKey<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeKey<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* quota exceeded — silent */
  }
}

// ---------------------------------------------------------------------------
// Per-artisan CRUD helpers
// ---------------------------------------------------------------------------

function productsKey(artisanId: string) {
  return `origin-artisan-products-${artisanId}`;
}
function ordersKey(artisanId: string) {
  return `origin-artisan-orders-${artisanId}`;
}
function wholesaleKey(artisanId: string) {
  return `origin-artisan-wholesale-${artisanId}`;
}
function conversationsKey(artisanId: string) {
  return `origin-artisan-conversations-${artisanId}`;
}
function messagesKey(artisanId: string) {
  return `origin-artisan-messages-${artisanId}`;
}
function transactionsKey(artisanId: string) {
  return `origin-artisan-transactions-${artisanId}`;
}
function payoutsKey(artisanId: string) {
  return `origin-artisan-payouts-${artisanId}`;
}
function profileExtKey(artisanId: string) {
  return `origin-artisan-profile-ext-${artisanId}`;
}

// — Products —

export function getProducts(artisanId: string): ArtisanProduct[] {
  return readKey<ArtisanProduct[]>(productsKey(artisanId), []);
}

export function saveProduct(product: ArtisanProduct): void {
  const all = getProducts(product.artisanId);
  const idx = all.findIndex((p) => p.id === product.id);
  if (idx === -1) all.push(product);
  else all[idx] = product;
  writeKey(productsKey(product.artisanId), all);
}

export function deleteProduct(artisanId: string, productId: string): void {
  writeKey(
    productsKey(artisanId),
    getProducts(artisanId).filter((p) => p.id !== productId),
  );
}

export function newProduct(artisanId: string): ArtisanProduct {
  return {
    id: crypto.randomUUID(),
    artisanId,
    name: "",
    description: "",
    category: "handicrafts",
    images: [],
    priceUsd: 0,
    currency: "USD",
    stock: 1,
    materials: "",
    productionTimeDays: 7,
    origin: "Ethiopia",
    condition: "handmade",
    shippingInfo: "",
    madeBy: "",
    madeWhere: "",
    howMade: "",
    techniques: "",
    culturalMeaning: "",
    status: "draft",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    views: 0,
    clicks: 0,
    wishlistCount: 0,
  };
}

// — Orders —

export function getOrders(artisanId: string): ArtisanOrder[] {
  return readKey<ArtisanOrder[]>(ordersKey(artisanId), []);
}

export function updateOrderStatus(
  artisanId: string,
  orderId: string,
  status: ArtisanOrderStatus,
  extra?: Partial<ArtisanOrder>,
): void {
  const all = getOrders(artisanId).map((o) =>
    o.id === orderId ? { ...o, status, ...extra } : o,
  );
  writeKey(ordersKey(artisanId), all);
}

// — Wholesale —

export function getWholesaleRequests(artisanId: string): ArtisanWholesaleRequest[] {
  return readKey<ArtisanWholesaleRequest[]>(wholesaleKey(artisanId), []);
}

export function updateWholesaleRequest(
  artisanId: string,
  requestId: string,
  changes: Partial<ArtisanWholesaleRequest>,
): void {
  const all = getWholesaleRequests(artisanId).map((r) =>
    r.id === requestId ? { ...r, ...changes, updatedAt: new Date().toISOString() } : r,
  );
  writeKey(wholesaleKey(artisanId), all);
}

// — Conversations / Messages —

export function getConversations(artisanId: string): ArtisanConversation[] {
  return readKey<ArtisanConversation[]>(conversationsKey(artisanId), []);
}

export function getMessages(artisanId: string): ArtisanMessage[] {
  return readKey<ArtisanMessage[]>(messagesKey(artisanId), []);
}

export function sendMessage(
  artisanId: string,
  conversationId: string,
  body: string,
  imageUrl?: string,
): ArtisanMessage {
  const msg: ArtisanMessage = {
    id: crypto.randomUUID(),
    conversationId,
    senderId: artisanId,
    senderName: "You",
    senderType: "artisan",
    body,
    createdAt: new Date().toISOString(),
    read: true,
    ...(imageUrl != null ? { imageUrl } : {}),
  } as ArtisanMessage;
  const all = getMessages(artisanId);
  all.push(msg);
  writeKey(messagesKey(artisanId), all);

  // Update conversation last message
  const convs = getConversations(artisanId).map((c) =>
    c.id === conversationId
      ? { ...c, lastMessage: body, lastMessageAt: msg.createdAt }
      : c,
  );
  writeKey(conversationsKey(artisanId), convs);

  return msg;
}

export function markConversationRead(artisanId: string, conversationId: string): void {
  const convs = getConversations(artisanId).map((c) =>
    c.id === conversationId ? { ...c, unreadCount: 0 } : c,
  );
  writeKey(conversationsKey(artisanId), convs);

  const msgs = getMessages(artisanId).map((m) =>
    m.conversationId === conversationId ? { ...m, read: true } : m,
  );
  writeKey(messagesKey(artisanId), msgs);
}

// — Transactions —

export function getTransactions(artisanId: string): ArtisanTransaction[] {
  return readKey<ArtisanTransaction[]>(transactionsKey(artisanId), []);
}

/** Build and append a transaction from an order. Never overwrites existing. */
export function recordTransaction(
  artisanId: string,
  order: Pick<ArtisanOrder, "id" | "productName" | "totalUsd">,
  shippingDeductionUsd = 0,
  otherDeductionsUsd = 0,
): ArtisanTransaction | null {
  const existing = getTransactions(artisanId).find((t) => t.orderId === order.id);
  if (existing) return null; // idempotent

  const commission = +(order.totalUsd * PLATFORM_COMMISSION_RATE).toFixed(2);
  const net = +(
    order.totalUsd -
    commission -
    shippingDeductionUsd -
    otherDeductionsUsd
  ).toFixed(2);

  const tx: ArtisanTransaction = {
    id: crypto.randomUUID(),
    artisanId,
    orderId: order.id,
    productName: order.productName,
    productRevenueUsd: order.totalUsd,
    platformCommissionUsd: commission,
    shippingDeductionUsd,
    otherDeductionsUsd,
    netEarningsUsd: net,
    date: new Date().toISOString(),
    paymentStatus: "pending",
  };

  const all = getTransactions(artisanId);
  all.push(tx);
  writeKey(transactionsKey(artisanId), all);
  return tx;
}

// — Payouts —

export function getPayouts(artisanId: string): ArtisanPayout[] {
  return readKey<ArtisanPayout[]>(payoutsKey(artisanId), []);
}

export function requestPayout(artisanId: string, amountUsd: number, paymentMethod: string): ArtisanPayout {
  const all = getPayouts(artisanId);
  const payout: ArtisanPayout = {
    id: crypto.randomUUID(),
    artisanId,
    amountUsd,
    paymentMethod,
    status: "pending",
    requestedAt: new Date().toISOString(),
  };
  all.push(payout);
  writeKey(payoutsKey(artisanId), all);
  return payout;
}

// — Profile extension —

export function getProfileExt(artisanId: string): ArtisanProfileExtension {
  return readKey<ArtisanProfileExtension>(profileExtKey(artisanId), {
    verificationStatus: "unverified",
  });
}

export function saveProfileExt(artisanId: string, ext: ArtisanProfileExtension): void {
  const pct = computeProfileCompletion(ext);
  writeKey(profileExtKey(artisanId), { ...ext, profileCompletionPct: pct });
}

// ---------------------------------------------------------------------------
// Derived financial helpers
// ---------------------------------------------------------------------------

export interface EarningsSummary {
  totalRevenueUsd: number;
  totalCommissionUsd: number;
  totalShippingDeductionsUsd: number;
  totalOtherDeductionsUsd: number;
  totalNetEarningsUsd: number;
  paidOutUsd: number;
  pendingBalanceUsd: number;
  availableBalanceUsd: number;
}

export function computeEarnings(artisanId: string): EarningsSummary {
  const txns = getTransactions(artisanId);
  const payouts = getPayouts(artisanId);

  const totalRevenueUsd = txns.reduce((s, t) => s + t.productRevenueUsd, 0);
  const totalCommissionUsd = txns.reduce((s, t) => s + t.platformCommissionUsd, 0);
  const totalShippingDeductionsUsd = txns.reduce((s, t) => s + t.shippingDeductionUsd, 0);
  const totalOtherDeductionsUsd = txns.reduce((s, t) => s + t.otherDeductionsUsd, 0);
  const totalNetEarningsUsd = txns.reduce((s, t) => s + t.netEarningsUsd, 0);

  const paidOutUsd = payouts
    .filter((p) => p.status === "paid")
    .reduce((s, p) => s + p.amountUsd, 0);

  const pendingBalanceUsd = txns
    .filter((t) => t.paymentStatus === "pending" || t.paymentStatus === "processing")
    .reduce((s, t) => s + t.netEarningsUsd, 0);

  const availableBalanceUsd = +(totalNetEarningsUsd - paidOutUsd - pendingBalanceUsd).toFixed(2);

  return {
    totalRevenueUsd: +totalRevenueUsd.toFixed(2),
    totalCommissionUsd: +totalCommissionUsd.toFixed(2),
    totalShippingDeductionsUsd: +totalShippingDeductionsUsd.toFixed(2),
    totalOtherDeductionsUsd: +totalOtherDeductionsUsd.toFixed(2),
    totalNetEarningsUsd: +totalNetEarningsUsd.toFixed(2),
    paidOutUsd: +paidOutUsd.toFixed(2),
    pendingBalanceUsd: +pendingBalanceUsd.toFixed(2),
    availableBalanceUsd,
  };
}

// ---------------------------------------------------------------------------
// Profile completion
// ---------------------------------------------------------------------------

function computeProfileCompletion(ext: ArtisanProfileExtension): number {
  const fields: (keyof ArtisanProfileExtension)[] = [
    "workshopName",
    "region",
    "city",
    "biography",
    "yearsExperience",
    "craftSpecializations",
    "languagesSpoken",
    "contactEmail",
    "workshopInfo",
    "storyHowStarted",
    "storyCulturalBackground",
    "storyMaterials",
    "storyInspiration",
    "storyProcess",
    "storyCulturalSignificance",
    "workshopPhotos",
  ];
  const filled = fields.filter((f) => {
    const v = ext[f];
    if (Array.isArray(v)) return v.length > 0;
    return v !== undefined && v !== "" && v !== null;
  }).length;
  return Math.round((filled / fields.length) * 100);
}

// ---------------------------------------------------------------------------
// Order statistics
// ---------------------------------------------------------------------------

export interface OrderStats {
  total: number;
  pending: number;
  processing: number;
  readyForCollection: number;
  completed: number;
  cancelled: number;
  new: number;
}

export function computeOrderStats(artisanId: string): OrderStats {
  const orders = getOrders(artisanId);
  return {
    total: orders.length,
    new: orders.filter((o) => o.status === "new").length,
    pending: orders.filter((o) => o.status === "pending").length,
    processing: orders.filter((o) => o.status === "processing").length,
    readyForCollection: orders.filter((o) => o.status === "ready-for-collection").length,
    completed: orders.filter((o) => o.status === "completed").length,
    cancelled: orders.filter((o) => o.status === "cancelled").length,
  };
}
