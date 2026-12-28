export type AdminSection =
  | "overview"
  | "analytics"
  | "reports"
  | "operations"
  | "trade"
  | "users"
  | "sellers"
  | "products"
  | "orders"
  | "wholesale"
  | "categories"
  | "authenticity"
  | "disputes"
  | "shipments"
  | "export_docs"
  | "refunds"
  | "payments"
  | "payouts"
  | "ledger"
  | "commissions"
  | "reconciliation"
  | "support"
  | "staff"
  | "roles"
  | "audit"
  | "security"
  | "integrations"
  | "health";

export type MoneyBucket = { currency: string; amountMinorUnits: string };

export type PageResult<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type AdminAccess = {
  role: string;
  permissions: string[];
  staff?: { fullName: string; department?: string | null } | null;
};

export type OverviewData = {
  range: { from: string; to: string; granularity: string };
  totals: {
    users: number;
    buyers: number;
    businessBuyers: number;
    sellers: number;
    artisans: number;
    suppliers: number;
    verifiedSellers: number;
    pendingSellers: number;
    underReviewSellers: number;
    pendingBusinessBuyers: number;
    products: number;
    activeProducts: number;
    pendingProducts: number;
    orders: number;
    ordersAwaitingFulfillment: number;
    openRfqs: number;
    openTickets: number;
    escalatedTickets: number;
    disputedPayments: number;
    opsTotalCount: number;
  };
  finance: {
    gmv: MoneyBucket[];
    commissions: MoneyBucket[];
    sellerEarnings: MoneyBucket[];
    refunds: MoneyBucket[];
    netPlatformRevenue: MoneyBucket[];
    outstandingPayoutAmount: MoneyBucket[];
    retailSales: MoneyBucket[];
    wholesaleSales: MoneyBucket[];
    pendingRefunds: number;
    pendingPayouts: number;
    failedPayments: number;
    disputedPayments: number;
  };
  logistics: { activeShipments: number; delayedShipments: number };
  trends: {
    sales: {
      period: string;
      orders: number;
      gmvMinorUnits: string;
      retailMinorUnits: string;
      wholesaleMinorUnits: string;
    }[];
    registrations: { period: string; count: number }[];
  };
  ordersByStatus: { status: string; count: number }[];
  sellersByCountry: { country: string; count: number }[];
  productsByCategory: { categoryId: string | null; category: string; count: number }[];
  topSellers: {
    sellerProfileId: string;
    businessName: string;
    sellerType: string | null;
    country: string | null;
    verificationStatus: string | null;
    currency: string;
    orders: number;
    gmvMinorUnits: string;
    commissionMinorUnits: string;
  }[];
  recentOrders: {
    id: string;
    status: string;
    currency: string;
    totalMinorUnits: string;
    placedAt: string;
    buyerName: string;
    buyerEmail: string;
    buyerType: string;
  }[];
  recentRegistrations: {
    id: string;
    email: string;
    roles: string[];
    status: string;
    emailVerified: boolean;
    createdAt: string;
  }[];
  recentActivities: {
    id: string;
    action: string;
    resource: string;
    resourceId: string | null;
    actorEmail: string;
    createdAt: string;
  }[];
  alerts: {
    severity: "high" | "medium" | "low";
    title: string;
    count: number;
    target: AdminSection;
  }[];
};

export type OpsQueueItem = {
  id: string;
  type: string;
  category: "VERIFICATION" | "PRODUCT_REVIEW" | "ORDERS_LOGISTICS" | "FINANCE" | "SUPPORT_DISPUTES";
  description: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  title: string;
  status: string;
  resourceId: string;
  resourceType: string;
  relatedParty: string | null;
  createdAt: string;
  updatedAt: string;
  assignedStaff: string | null;
  targetSection: AdminSection;
  targetRecordId: string;
  targetTab?: string;
};

export type OpsCenterData = {
  summary: {
    totalOpenTasks: number;
    highPriority: number;
    pendingVerifications: number;
    pendingProductReviews: number;
    shipmentExceptions: number;
    pendingFinancialActions: number;
    unassignedSupportTickets: number;
    byCategory: Partial<Record<OpsQueueItem["category"], number>>;
    byPriority: Partial<Record<OpsQueueItem["priority"], number>>;
  };
  items: OpsQueueItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};
