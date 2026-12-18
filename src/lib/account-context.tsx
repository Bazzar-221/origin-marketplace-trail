import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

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
  createdAt: string;
}

interface StoredAccount extends AccountProfile {
  passwordSalt: string;
  passwordHash: string;
}

interface RegistrationInput extends Omit<AccountProfile, "id" | "createdAt"> {
  password: string;
}

interface AccountContextValue {
  account: AccountProfile | null;
  ready: boolean;
  register: (input: RegistrationInput) => Promise<void>;
  registerWholesale: (input: WholesaleRegistrationInput) => Promise<void>;
  signIn: (email: string, password: string) => Promise<AccountProfile>;
  signOut: () => void;
  updateProfile: (changes: Partial<AccountProfile>) => void;
  updateCredentials: (input: {
    currentPassword: string;
    email?: string;
    password?: string;
  }) => Promise<void>;
}

const ACCOUNTS_KEY = "origin-demo-accounts-v1";
const SESSION_KEY = "origin-demo-session-v1";
const AccountContext = createContext<AccountContextValue | null>(null);

function readAccounts(): StoredAccount[] {
  try {
    const stored = localStorage.getItem(ACCOUNTS_KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? (parsed as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

function encodeBytes(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password: string, salt: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: encoder.encode(salt), iterations: 120_000, hash: "SHA-256" },
    key,
    256,
  );
  return encodeBytes(new Uint8Array(bits));
}

function toProfile({
  passwordHash: _hash,
  passwordSalt: _salt,
  ...profile
}: StoredAccount): AccountProfile {
  return profile;
}

function readStoredSession(): AccountProfile | null {
  try {
    const accountId = localStorage.getItem(SESSION_KEY);
    if (!accountId) return null;
    const stored = readAccounts().find((candidate) => candidate.id === accountId);
    return stored ? toProfile(stored) : null;
  } catch {
    return null;
  }
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<AccountProfile | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const restoreSession = () => setAccount(readStoredSession());
    restoreSession();
    setReady(true);

    window.addEventListener("storage", restoreSession);
    return () => window.removeEventListener("storage", restoreSession);
  }, []);

  const register = useCallback(async (input: RegistrationInput) => {
    const accounts = readAccounts();
    if (accounts.some((candidate) => candidate.email.toLowerCase() === input.email.toLowerCase())) {
      throw new Error("An account with this email already exists. Sign in instead.");
    }

    const { password, ...profileInput } = input;
    const passwordSalt = encodeBytes(crypto.getRandomValues(new Uint8Array(16)));
    const record: StoredAccount = {
      ...profileInput,
      email: profileInput.email.trim().toLowerCase(),
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      passwordSalt,
      passwordHash: await hashPassword(password, passwordSalt),
    };
    accounts.push(record);
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    localStorage.setItem(SESSION_KEY, record.id);
    setAccount(toProfile(record));
  }, []);

  const registerWholesale = useCallback(async (input: WholesaleRegistrationInput) => {
    const email = input.email.trim().toLowerCase();
    const accounts = readAccounts();
    const existing = accounts.find((candidate) => candidate.email.toLowerCase() === email);

    if (existing) {
      if (existing.role === "seller") {
        throw new Error(
          "This email belongs to a seller account. Sign in with a buyer email instead.",
        );
      }
      if ((await hashPassword(input.password, existing.passwordSalt)) !== existing.passwordHash) {
        throw new Error(
          "An account already uses this email. Enter its password to add wholesale access.",
        );
      }

      const updated: StoredAccount = {
        ...existing,
        role: "wholesale-buyer",
        email,
        displayName: input.displayName.trim(),
        businessName: input.businessName.trim(),
        country: input.country,
        phone: input.phone,
        buyerType: "business",
        wholesaleProfile: input.wholesaleProfile,
      };
      localStorage.setItem(
        ACCOUNTS_KEY,
        JSON.stringify(
          accounts.map((candidate) => (candidate.id === existing.id ? updated : candidate)),
        ),
      );
      localStorage.setItem(SESSION_KEY, updated.id);
      setAccount(toProfile(updated));
      return;
    }

    const passwordSalt = encodeBytes(crypto.getRandomValues(new Uint8Array(16)));
    const record: StoredAccount = {
      id: crypto.randomUUID(),
      role: "wholesale-buyer",
      email,
      displayName: input.displayName.trim(),
      businessName: input.businessName.trim(),
      country: input.country,
      phone: input.phone,
      buyerType: "business",
      wholesaleProfile: input.wholesaleProfile,
      createdAt: new Date().toISOString(),
      passwordSalt,
      passwordHash: await hashPassword(input.password, passwordSalt),
    };
    accounts.push(record);
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    localStorage.setItem(SESSION_KEY, record.id);
    setAccount(toProfile(record));
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const stored = readAccounts().find(
      (candidate) => candidate.email.toLowerCase() === email.trim().toLowerCase(),
    );
    if (!stored || (await hashPassword(password, stored.passwordSalt)) !== stored.passwordHash) {
      throw new Error("Email or password is incorrect.");
    }
    localStorage.setItem(SESSION_KEY, stored.id);
    const profile = toProfile(stored);
    setAccount(profile);
    return profile;
  }, []);

  const signOut = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    setAccount(null);
  }, []);

  const updateProfile = useCallback((changes: Partial<AccountProfile>) => {
    setAccount((current) => {
      if (!current) return current;
      const updated = {
        ...current,
        ...changes,
        id: current.id,
        role: current.role,
        email: current.email,
      };
      const accounts = readAccounts().map((stored) =>
        stored.id === current.id ? { ...stored, ...updated } : stored,
      );
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
      return updated;
    });
  }, []);

  const updateCredentials = useCallback(
    async ({ currentPassword, email, password }: { currentPassword: string; email?: string; password?: string }) => {
      const current = readStoredSession();
      if (!current) throw new Error("Sign in again to update your account security.");
      const accounts = readAccounts();
      const stored = accounts.find((candidate) => candidate.id === current.id);
      if (!stored || (await hashPassword(currentPassword, stored.passwordSalt)) !== stored.passwordHash) {
        throw new Error("Your current password is incorrect.");
      }

      const nextEmail = email?.trim().toLowerCase();
      if (nextEmail && nextEmail !== stored.email.toLowerCase()) {
        if (accounts.some((candidate) => candidate.id !== stored.id && candidate.email.toLowerCase() === nextEmail)) {
          throw new Error("An account already uses that email address.");
        }
      }

      const next: StoredAccount = {
        ...stored,
        ...(nextEmail ? { email: nextEmail } : {}),
        ...(password
          ? {
              passwordSalt: encodeBytes(crypto.getRandomValues(new Uint8Array(16))),
              passwordHash: "",
            }
          : {}),
      };
      if (password) next.passwordHash = await hashPassword(password, next.passwordSalt);
      localStorage.setItem(
        ACCOUNTS_KEY,
        JSON.stringify(accounts.map((candidate) => (candidate.id === stored.id ? next : candidate))),
      );
      setAccount(toProfile(next));
    },
    [],
  );

  const value = useMemo(
    () => ({ account, ready, register, registerWholesale, signIn, signOut, updateProfile, updateCredentials }),
    [account, ready, register, registerWholesale, signIn, signOut, updateProfile, updateCredentials],
  );

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount(): AccountContextValue {
  const context = useContext(AccountContext);
  if (!context) throw new Error("useAccount must be used inside AccountProvider");
  return context;
}
