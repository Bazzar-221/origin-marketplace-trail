import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { apiRequest, apiUpload } from "./api-client";

export type AccountRole = "buyer" | "seller" | "wholesale-buyer";
export type WholesaleBusinessType =
  | "retailer"
  | "wholesaler"
  | "distributor"
  | "importer"
  | "exporter"
  | "manufacturer"
  | "online-store"
  | "boutique"
  | "other";

export interface WholesaleBuyerProfile {
  businessType: WholesaleBusinessType;
  registrationNumber?: string;
  streetAddress: string;
  city: string;
  region: string;
  postalCode?: string;
  website?: string;
  description?: string;
  productCategories: string[];
  expectedVolume?: string;
  targetCountries?: string;
  termsAcceptedAt: string;
  privacyAcceptedAt: string;
}

export interface WholesaleRegistrationInput {
  email: string;
  password: string;
  displayName: string;
  businessName: string;
  country: string;
  phone: string;
  wholesaleProfile: WholesaleBuyerProfile;
}
export interface BuyerAddress {
  id: string;
  label: string;
  recipient: string;
  street: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}
export interface BuyerSupportRequest {
  id: string;
  subject: string;
  message: string;
  createdAt: string;
  status: "Submitted";
}
export interface BuyerPaymentMethod {
  id: string;
  label: string;
  lastFour: string;
  expiry: string;
  isDefault: boolean;
}
export interface BuyerNotificationPreferences {
  orderUpdates: boolean;
  messages: boolean;
  promotions: boolean;
}
export type BusinessType = "brand" | "manufacturer" | "artisan" | "cooperative" | "enterprise";
export type SellerCategory =
  | "independent-brand"
  | "manufacturer-producer"
  | "artisan-creator"
  | "cooperative-collective"
  | "enterprise-partner";

export interface AccountProfile {
  id: string;
  role: AccountRole;
  email: string;
  displayName: string;
  country: string;
  avatarUrl?: string;
  phone?: string;
  buyerType?: "individual" | "business";
  businessName?: string;
  businessType?: BusinessType;
  sellerCategory?: SellerCategory;
  storeDescription?: string;
  storeUrl?: string;
  wholesaleProfile?: WholesaleBuyerProfile;
  followedBrands?: string[];
  recentlyViewedIds?: string[];
  address?: string;
  addresses?: BuyerAddress[];
  paymentMethods?: BuyerPaymentMethod[];
  notificationPreferences?: BuyerNotificationPreferences;
  supportRequests?: BuyerSupportRequest[];
  artisanDetails?: Record<string, unknown>;
  createdAt: string;
  emailVerified: boolean;
  sellerVerificationStatus?: string;
  businessVerificationStatus?: string;
}

interface RegistrationInput extends Omit<AccountProfile, "id" | "createdAt" | "emailVerified" | "sellerVerificationStatus" | "businessVerificationStatus"> {
  password: string;
}

export type RegistrationResult = {
  userId: string;
  verificationRequired: true;
  verificationEmailSent: boolean;
};

export type AddressInput = Omit<BuyerAddress, "id">;

interface AccountContextValue {
  account: AccountProfile | null;
  ready: boolean;
  register: (input: RegistrationInput) => Promise<RegistrationResult>;
  registerWholesale: (input: WholesaleRegistrationInput) => Promise<RegistrationResult>;
  signIn: (email: string, password: string) => Promise<AccountProfile>;
  signOut: () => Promise<void>;
  updateProfile: (changes: Partial<AccountProfile>) => Promise<void>;
  updateCredentials: (input: {
    currentPassword: string;
    email?: string;
    password?: string;
  }) => Promise<void>;
  uploadAvatar: (file: File) => Promise<{ avatarUrl: string }>;
  removeAvatar: () => Promise<{ removed: boolean }>;
  createAddress: (input: AddressInput) => Promise<BuyerAddress>;
  updateAddress: (id: string, input: Partial<AddressInput>) => Promise<BuyerAddress>;
  removeAddress: (id: string) => Promise<void>;
  requestEmailVerification: (email: string) => Promise<void>;
  requestMyEmailVerification: () => Promise<"confirmed" | "not-confirmed" | "already-verified">;
  submitSellerVerification: () => Promise<void>;
  uploadSellerVerificationDocument: (file: File, documentType: string) => Promise<void>;
  uploadWholesaleBusinessDocument: (file: File, documentType: string) => Promise<void>;
}

const AccountContext = createContext<AccountContextValue | null>(null);

type BackendAddress = {
  id: string; label: string | null; recipientName: string; street: string; city: string;
  region: string | null; postalCode: string | null; country: string; phone: string | null; isDefault: boolean;
};
type BackendMe = {
  id: string; email: string; role: string; roles: string[]; status: string; emailVerified: boolean;
  avatarUrl: string | null; createdAt: string; displayName: string; country: string; phone: string | null;
  buyerType: "INDIVIDUAL" | "BUSINESS" | null; businessName: string | null; businessType: string | null;
  sellerProfile: Record<string, unknown> | null; businessProfile: Record<string, unknown> | null;
  addresses: BackendAddress[]; preferences?: Record<string, unknown>;
};
type AuthTokens = { accessToken: string; refreshToken: string };

function fromBackend(user: BackendMe): AccountProfile {
  const role: AccountRole = user.roles.includes("SELLER")
    ? "seller"
    : user.businessProfile || user.buyerType === "BUSINESS"
      ? "wholesale-buyer"
      : "buyer";
  const seller = user.sellerProfile ?? {};
  const preferences = user.preferences ?? {};
  const businessType: BusinessType | undefined = ({
    INDIVIDUAL_ARTISAN: "artisan", ARTISAN_COOPERATIVE: "cooperative",
    MANUFACTURER: "manufacturer", BRAND: "brand", WHOLESALER: "enterprise",
    AGRICULTURAL_SUPPLIER: "enterprise",
  } as Record<string, BusinessType>)[user.businessType ?? ""];
  const sellerCategory: SellerCategory | undefined = ({
    INDIVIDUAL_ARTISAN: "artisan-creator",
    ARTISAN_COOPERATIVE: "cooperative-collective",
    MANUFACTURER: "manufacturer-producer",
    BRAND: "independent-brand",
    WHOLESALER: "enterprise-partner",
    AGRICULTURAL_SUPPLIER: "enterprise-partner",
  } as Record<string, SellerCategory>)[user.businessType ?? ""];
  const addresses = user.addresses.map((address) => ({
    id: address.id,
    label: address.label ?? "Address",
    recipient: address.recipientName,
    street: address.street,
    city: address.city,
    region: address.region ?? "",
    postalCode: address.postalCode ?? "",
    country: address.country,
    isDefault: address.isDefault,
  }));
  return {
    id: user.id,
    role,
    email: user.email,
    displayName: user.displayName,
    country: user.country,
    ...(user.avatarUrl ? { avatarUrl: user.avatarUrl } : {}),
    ...(user.phone ? { phone: user.phone } : {}),
    ...(user.buyerType ? { buyerType: user.buyerType.toLowerCase() as "individual" | "business" } : {}),
    ...(user.businessName ? { businessName: user.businessName } : {}),
    ...(businessType ? { businessType } : {}),
    ...(sellerCategory ? { sellerCategory } : {}),
    ...(typeof seller["description"] === "string" ? { storeDescription: seller["description"] } : {}),
    ...(typeof seller["slug"] === "string" ? { storeUrl: seller["slug"] } : {}),
    ...(seller["artisanDetails"] && typeof seller["artisanDetails"] === "object" ? { artisanDetails: seller["artisanDetails"] as Record<string, unknown> } : {}),
    ...(addresses.length ? { addresses } : {}),
    ...(typeof preferences["notificationPreferences"] === "object" && preferences["notificationPreferences"] !== null
      ? { notificationPreferences: preferences["notificationPreferences"] as BuyerNotificationPreferences }
      : {}),
    ...(Array.isArray(preferences["followedBrands"]) ? { followedBrands: preferences["followedBrands"] as string[] } : {}),
    createdAt: user.createdAt,
    emailVerified: user.emailVerified,
    ...(typeof seller["verificationStatus"] === "string" ? { sellerVerificationStatus: seller["verificationStatus"] } : {}),
    ...(typeof user.businessProfile?.["verificationStatus"] === "string" ? { businessVerificationStatus: user.businessProfile["verificationStatus"] as string } : {}),
  };
}

function saveTokens(tokens: AuthTokens) {
  sessionStorage.setItem("access_token", tokens.accessToken);
  sessionStorage.setItem("refresh_token", tokens.refreshToken);
}

function clearTokens() {
  sessionStorage.removeItem("access_token");
  sessionStorage.removeItem("refresh_token");
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<AccountProfile | null>(null);
  const [ready, setReady] = useState(false);

  const establishSession = useCallback(async (tokens: AuthTokens) => {
    saveTokens(tokens);
    try {
      const profile = fromBackend(await apiRequest<BackendMe>("/users/me"));
      setAccount(profile);
      return profile;
    } catch (error) {
      clearTokens();
      setAccount(null);
      throw error;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const token = sessionStorage.getItem("access_token");
    if (!token) {
      setReady(true);
      return () => { mounted = false; };
    }
    apiRequest<BackendMe>("/users/me")
      .then((user) => { if (mounted) setAccount(fromBackend(user)); })
      .catch(() => { if (mounted) { clearTokens(); setAccount(null); } })
      .finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; };
  }, []);

  const register = useCallback(async (input: RegistrationInput) => {
    let result: RegistrationResult;
    if (input.role === "seller") {
      result = await apiRequest<RegistrationResult>("/auth/register/supplier", {
        method: "POST",
        body: JSON.stringify({
          email: input.email, password: input.password, businessName: input.businessName ?? input.displayName,
          country: input.country, phone: input.phone, businessType: input.businessType ?? "brand",
        }),
      });
    } else {
      result = await apiRequest<RegistrationResult>("/auth/register/buyer", {
        method: "POST",
        body: JSON.stringify({
          email: input.email, password: input.password, displayName: input.displayName,
          country: input.country, phone: input.phone, buyerType: input.buyerType ?? "individual",
        }),
      });
    }
    const tokens = await apiRequest<AuthTokens>("/auth/login", {
      method: "POST", body: JSON.stringify({ email: input.email, password: input.password }),
    });
    await establishSession(tokens);
    return result;
  }, [establishSession]);

  const registerWholesale = useCallback(async (input: WholesaleRegistrationInput) => {
    const result = await apiRequest<RegistrationResult>("/auth/register/wholesale", {
      method: "POST",
      body: JSON.stringify({
        email: input.email, password: input.password, displayName: input.displayName,
        businessName: input.businessName, country: input.country, phone: input.phone,
        ...input.wholesaleProfile,
      }),
    });
    const tokens = await apiRequest<AuthTokens>("/auth/login", {
      method: "POST", body: JSON.stringify({ email: input.email, password: input.password }),
    });
    await establishSession(tokens);
    return result;
  }, [establishSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const tokens = await apiRequest<AuthTokens>("/auth/login", {
      method: "POST", body: JSON.stringify({ email, password }),
    });
    return establishSession(tokens);
  }, [establishSession]);

  const signOut = useCallback(async () => {
    try { await apiRequest("/auth/logout", { method: "POST" }); }
    finally { clearTokens(); setAccount(null); }
  }, []);

  const updateProfile = useCallback(async (changes: Partial<AccountProfile>) => {
    const payload: Record<string, unknown> = {};
    for (const key of ["displayName", "businessName", "country", "phone", "businessType"] as const) {
      if (changes[key] !== undefined) payload[key] = changes[key];
    }
    if (changes.storeDescription !== undefined) payload["description"] = changes.storeDescription;
    if (changes.storeUrl !== undefined) payload["slug"] = changes.storeUrl.trim().toLowerCase();
    if (changes.notificationPreferences !== undefined) payload["preferences"] = { notificationPreferences: changes.notificationPreferences };
    if (changes.followedBrands !== undefined) payload["preferences"] = { ...(payload["preferences"] as Record<string, unknown> | undefined), followedBrands: changes.followedBrands };
    if (changes.artisanDetails !== undefined) payload["artisanDetails"] = changes.artisanDetails;
    if (Object.keys(payload).length === 0) throw new Error("This account change is not supported by the connected backend yet.");
    const user = await apiRequest<BackendMe>("/users/me", { method: "PATCH", body: JSON.stringify(payload) });
    setAccount(fromBackend(user));
  }, []);

  const updateCredentials = useCallback(async ({ currentPassword, email, password }: { currentPassword: string; email?: string; password?: string }) => {
    const result = await apiRequest<AuthTokens | { emailChanged: boolean }>("/auth/credentials", { method: "PATCH", body: JSON.stringify({ currentPassword, ...(email ? { email } : {}), ...(password ? { password } : {}) }) });
    if (email) {
      clearTokens(); setAccount(null);
      throw new Error("Email updated. Verify the new address, then sign in again.");
    }
    if ("accessToken" in result) saveTokens(result);
  }, []);

  const uploadAvatar = useCallback(async (file: File): Promise<{ avatarUrl: string }> => {
    if (!account) throw new Error("Sign in again to update your profile image.");

    const formData = new FormData();
    formData.append("avatar", file);

    const data = await apiUpload<{ avatarUrl: string }>("/users/me/avatar", formData);
    const avatarUrl = data.avatarUrl;
    if (!avatarUrl) throw new Error("Avatar upload succeeded but no URL was returned.");

    setAccount((current) => current ? { ...current, avatarUrl } : current);
    return { avatarUrl };
  }, [account]);

  const removeAvatar = useCallback(async (): Promise<{ removed: boolean }> => {
    if (!account) throw new Error("Sign in again to update your profile image.");

    await apiRequest("/users/me/avatar", { method: "DELETE" });

    setAccount((current) => {
      if (!current) return current;
      const { avatarUrl: _avatarUrl, ...withoutAvatar } = current;
      return withoutAvatar;
    });
    return { removed: true };
  }, [account]);

  const createAddress = useCallback(async (input: AddressInput) => {
    const address = await apiRequest<BackendAddress>("/users/me/addresses", { method: "POST", body: JSON.stringify({ ...input, recipientName: input.recipient }) });
    const mapped: BuyerAddress = { id: address.id, label: address.label ?? "Address", recipient: address.recipientName, street: address.street, city: address.city, region: address.region ?? "", postalCode: address.postalCode ?? "", country: address.country, isDefault: address.isDefault };
    setAccount((current) => current ? { ...current, addresses: [...(current.addresses ?? []).filter((item) => !address.isDefault || !item.isDefault), mapped] } : current);
    return mapped;
  }, []);

  const updateAddress = useCallback(async (id: string, input: Partial<AddressInput>) => {
    const { recipient, ...rest } = input as Partial<AddressInput> & { recipient?: string };
    const address = await apiRequest<BackendAddress>(`/users/me/addresses/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ ...rest, ...(recipient !== undefined ? { recipientName: recipient } : {}) }) });
    const mapped: BuyerAddress = { id: address.id, label: address.label ?? "Address", recipient: address.recipientName, street: address.street, city: address.city, region: address.region ?? "", postalCode: address.postalCode ?? "", country: address.country, isDefault: address.isDefault };
    setAccount((current) => current ? { ...current, addresses: (current.addresses ?? []).map((item) => item.id === id ? mapped : address.isDefault ? { ...item, isDefault: false } : item) } : current);
    return mapped;
  }, []);

  const removeAddress = useCallback(async (id: string) => {
    await apiRequest(`/users/me/addresses/${encodeURIComponent(id)}`, { method: "DELETE" });
    setAccount((current) => current ? { ...current, addresses: (current.addresses ?? []).filter((item) => item.id !== id) } : current);
  }, []);

  const requestEmailVerification = useCallback(async (email: string) => {
    await apiRequest("/auth/resend-verification", { method: "POST", body: JSON.stringify({ email }) });
  }, []);

  const requestMyEmailVerification = useCallback(async () => {
    const result = await apiRequest<{ deliveryConfirmed: boolean; alreadyVerified?: boolean }>("/auth/me/resend-verification", { method: "POST" });
    return result.alreadyVerified ? "already-verified" : result.deliveryConfirmed ? "confirmed" : "not-confirmed";
  }, []);

  const submitSellerVerification = useCallback(async () => {
    await apiRequest("/suppliers/me/verification/submit", { method: "POST" });
    const user = await apiRequest<BackendMe>("/users/me");
    setAccount(fromBackend(user));
  }, []);

  const uploadSellerVerificationDocument = useCallback(async (file: File, documentType: string) => {
    const formData = new FormData();
    formData.append("documentType", documentType);
    formData.append("file", file);
    await apiUpload("/suppliers/me/verification/documents", formData);
  }, []);

  const uploadWholesaleBusinessDocument = useCallback(async (file: File, documentType: string) => {
    const formData = new FormData();
    formData.append("documentType", documentType);
    formData.append("file", file);
    await apiUpload("/wholesale/business/documents", formData);
  }, []);

  const value = useMemo(
    () => ({
      account,
      ready,
      register,
      registerWholesale,
      signIn,
      signOut,
      updateProfile,
      updateCredentials,
      uploadAvatar,
      removeAvatar,
      createAddress,
      updateAddress,
      removeAddress,
      requestEmailVerification,
      requestMyEmailVerification,
      submitSellerVerification,
      uploadSellerVerificationDocument,
      uploadWholesaleBusinessDocument,
    }),
    [
      account,
      ready,
      register,
      registerWholesale,
      signIn,
      signOut,
      updateProfile,
      updateCredentials,
      uploadAvatar,
      removeAvatar,
      createAddress,
      updateAddress,
      removeAddress,
      requestEmailVerification,
      requestMyEmailVerification,
      submitSellerVerification,
      uploadSellerVerificationDocument,
      uploadWholesaleBusinessDocument,
    ],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountContextValue {
  const context = useContext(AccountContext);
  if (!context) throw new Error("useAccount must be used inside AccountProvider");
  return context;
}
