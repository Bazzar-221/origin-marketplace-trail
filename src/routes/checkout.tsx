import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertCircle, CheckCircle2, ChevronLeft, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button, buttonVariants } from "@/components/ui/button";
import { useShop } from "@/lib/shop-context";
import { useAccount, type BuyerAddress } from "@/lib/account-context";
import {
  createOrder,
  fetchCheckoutQuote,
  fetchChapaPaymentMethods,
  initPayment,
  paymentCountryCode,
  type DbCart,
  type ChapaPaymentMethod,
  type CheckoutQuote,
} from "@/lib/cart-api";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { pageMeta } from "@/lib/seo";
import { conversionNotice, convertMinorUnits } from "@/lib/currency";

export const Route = createFileRoute("/checkout")({
  head: () => pageMeta("Checkout", "Complete your ORIGIN purchase securely."),
  component: CheckoutPage,
});

type Step = 1 | 2 | 3;

// ─────────────────────────────────────────────────────────────────────────────
// Step indicator
// ─────────────────────────────────────────────────────────────────────────────

function StepBar({ current }: { current: Step }) {
  const steps: { n: Step; label: string }[] = [
    { n: 1, label: "Review" },
    { n: 2, label: "Shipping" },
    { n: 3, label: "Payment" },
  ];
  return (
    <nav aria-label="Checkout steps" className="flex items-center gap-0 overflow-x-auto">
      {steps.map((step, index) => (
        <div key={step.n} className="flex items-center">
          <div
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
              step.n === current
                ? "bg-primary text-primary-foreground"
                : step.n < current
                  ? "bg-gold text-gold-foreground"
                  : "bg-muted text-muted-foreground",
            )}
          >
            {step.n < current ? <CheckCircle2 className="size-4" aria-hidden="true" /> : step.n}
          </div>
          <span
            className={cn(
              "ml-2 mr-1 text-sm",
              step.n === current ? "font-semibold" : "text-muted-foreground",
            )}
          >
            {step.label}
          </span>
          {index < steps.length - 1 && (
            <div className="mx-3 h-px w-6 shrink-0 bg-border" aria-hidden="true" />
          )}
        </div>
      ))}
    </nav>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 1: Review order
// ─────────────────────────────────────────────────────────────────────────────

function StepReview({
  cart,
  onContinue,
}: {
  cart: DbCart;
  onContinue: () => void;
}) {
  const { currency, currencyRate, currencyRateLoading, currencyRateError, formatMinorPrice } = useShop();
  const subtotal = cart.items.reduce(
    (sum, item) => sum + BigInt(item.product.wholesalePriceMinorUnits) * BigInt(item.quantity),
    0n,
  );

  return (
    <div className="space-y-5">
      <ul className="flex flex-col gap-3">
        {cart.items.map((item) => {
          const img = item.product.images.find((i) => i.isPrimary) ?? item.product.images[0];
          return (
            <li
              key={item.id}
              className="flex gap-3 rounded-xl border border-border bg-card p-3 shadow-card"
            >
              <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                {img ? (
                  <img src={img.url} alt={item.product.name} className="size-full object-cover" />
                ) : (
                  <div className="size-full" />
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col justify-center">
                <p className="font-semibold text-sm">{item.product.name}</p>
                <p className="text-xs text-muted-foreground">
                  by {item.product.seller.businessName} · {item.product.countryOfOrigin}
                </p>
                <p className="mt-1 text-xs">
                  {item.quantity} ×{" "}
                  {formatMinorPrice(item.product.wholesalePriceMinorUnits, item.product.priceCurrency)} ={" "}
                  <span className="font-semibold">
                    {formatMinorPrice((BigInt(item.product.wholesalePriceMinorUnits) * BigInt(item.quantity)).toString(), item.product.priceCurrency)}
                  </span>
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="rounded-xl border border-border bg-card p-4 text-sm">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span className="font-semibold">{formatMinorPrice(subtotal.toString(), "USD")}</span>
        </div>
        <div className="mt-2 flex justify-between text-muted-foreground">
          <span>Shipping</span>
          <span>Calculated at dispatch</span>
        </div>
        <div className="mt-2 flex justify-between border-t border-border pt-2 font-semibold">
          <span>Total</span>
          <span>{formatMinorPrice(subtotal.toString(), "USD")}</span>
        </div>
        {currency === "ETB" && <p className="mt-3 text-xs text-muted-foreground">{currencyRate ? conversionNotice(currencyRate.exchangeRate, currencyRate.lastUpdated, currencyRate.stale) : currencyRateLoading ? "Loading ExchangeRate-API rate…" : currencyRateError ?? "Exchange rate unavailable; ETB amounts are not calculated."}</p>}
      </div>

      <Button onClick={onContinue} className="h-11 w-full rounded-full">
        Continue to Shipping
      </Button>

      <Link
        to="/cart"
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Back to cart
      </Link>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 2: Shipping address
// ─────────────────────────────────────────────────────────────────────────────

interface AddressFormState {
  label: string;
  recipient: string;
  phone: string;
  country: string;
  city: string;
  region: string;
  postalCode: string;
  street: string;
}

const emptyAddressForm: AddressFormState = {
  label: "",
  recipient: "",
  phone: "",
  country: "",
  city: "",
  region: "",
  postalCode: "",
  street: "",
};

function AddressCard({
  address,
  selected,
  onSelect,
  onEdit,
  onRemove,
}: {
  address: BuyerAddress;
  selected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "w-full rounded-xl border-2 p-4 text-left transition-colors",
        selected ? "border-gold bg-gold-soft" : "border-border bg-card hover:border-gold/50",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-sm">
            {address.label}
            {address.isDefault && (
              <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[10px] text-muted-foreground">
                Default
              </span>
            )}
          </p>
          <p className="mt-1 text-sm">{address.recipient}</p>
          <p className="text-sm text-muted-foreground">{address.street}</p>
          <p className="text-sm text-muted-foreground">
            {address.city}
            {address.region ? `, ${address.region}` : ""}
            {address.postalCode ? ` ${address.postalCode}` : ""}
          </p>
          <p className="text-sm text-muted-foreground">{address.country}</p>
        </div>
        <div
          className={cn(
            "mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border-2",
            selected ? "border-gold bg-gold" : "border-border",
          )}
          aria-hidden="true"
        />
      </div>
      <div
        className="mt-3 flex gap-2"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onEdit}
          className="text-xs font-medium text-primary hover:underline"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="text-xs font-medium text-destructive hover:underline"
        >
          Remove
        </button>
      </div>
    </button>
  );
}

function StepShipping({
  onContinue,
  onBack,
  selectedAddressId,
  setSelectedAddressId,
}: {
  onContinue: () => void;
  onBack: () => void;
  selectedAddressId: string | null;
  setSelectedAddressId: (id: string | null) => void;
}) {
  const { account, createAddress, updateAddress, removeAddress } = useAccount();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressFormState>(emptyAddressForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const addresses = account?.addresses ?? [];

  function openAdd() {
    setEditingId(null);
    setForm(emptyAddressForm);
    setFormError("");
    setShowForm(true);
  }

  function openEdit(addr: BuyerAddress) {
    setEditingId(addr.id);
    setForm({
      label: addr.label,
      recipient: addr.recipient,
      phone: "",
      country: addr.country,
      city: addr.city,
      region: addr.region,
      postalCode: addr.postalCode,
      street: addr.street,
    });
    setFormError("");
    setShowForm(true);
  }

  async function handleRemove(id: string) {
    try {
      await removeAddress(id);
      if (selectedAddressId === id) setSelectedAddressId(null);
    } catch {
      toast.error("Could not remove address.");
    }
  }

  async function handleSubmitForm(e: React.FormEvent) {
    e.preventDefault();
    if (!form.recipient.trim() || !form.country.trim() || !form.city.trim() || !form.street.trim()) {
      setFormError("Please fill in all required fields.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const payload = {
        label: form.label || "Shipping Address",
        recipient: form.recipient,
        phone: form.phone || undefined,
        country: form.country,
        city: form.city,
        region: form.region || "",
        postalCode: form.postalCode || "",
        street: form.street,
        isDefault: addresses.length === 0,
      };
      if (editingId) {
        await updateAddress(editingId, payload);
      } else {
        const created = await createAddress(payload);
        setSelectedAddressId(created.id);
      }
      setShowForm(false);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Could not save address.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <h2 className="font-semibold">Shipping address</h2>

      {addresses.length > 0 && (
        <div className="flex flex-col gap-3">
          {addresses.map((addr) => (
            <AddressCard
              key={addr.id}
              address={addr}
              selected={selectedAddressId === addr.id}
              onSelect={() => setSelectedAddressId(addr.id)}
              onEdit={() => openEdit(addr)}
              onRemove={() => handleRemove(addr.id)}
            />
          ))}
        </div>
      )}

      {!showForm && (
        <button
          type="button"
          onClick={openAdd}
          className="w-full rounded-xl border-2 border-dashed border-border bg-card p-4 text-sm font-medium text-muted-foreground hover:border-gold/50 hover:text-foreground"
        >
          + Add new address
        </button>
      )}

      {showForm && (
        <form onSubmit={handleSubmitForm} className="space-y-3 rounded-xl border border-border bg-card p-4">
          <h3 className="font-semibold text-sm">
            {editingId ? "Edit address" : "New address"}
          </h3>
          {formError && (
            <p className="flex items-center gap-2 rounded-md bg-destructive/10 p-2 text-sm text-destructive">
              <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              {formError}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-medium">
              Address label
              <input
                type="text"
                placeholder="Home, Office…"
                value={form.label}
                onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
                className="rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              Recipient name <span className="text-destructive">*</span>
              <input
                type="text"
                required
                value={form.recipient}
                onChange={(e) => setForm((p) => ({ ...p, recipient: e.target.value }))}
                className="rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              Phone
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                className="rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              Country <span className="text-destructive">*</span>
              <input
                type="text"
                required
                value={form.country}
                onChange={(e) => setForm((p) => ({ ...p, country: e.target.value }))}
                className="rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              City <span className="text-destructive">*</span>
              <input
                type="text"
                required
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                className="rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              Region / State
              <input
                type="text"
                value={form.region}
                onChange={(e) => setForm((p) => ({ ...p, region: e.target.value }))}
                className="rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium">
              Postal code
              <input
                type="text"
                value={form.postalCode}
                onChange={(e) => setForm((p) => ({ ...p, postalCode: e.target.value }))}
                className="rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium sm:col-span-2">
              Street address <span className="text-destructive">*</span>
              <input
                type="text"
                required
                value={form.street}
                onChange={(e) => setForm((p) => ({ ...p, street: e.target.value }))}
                className="rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="submit" size="sm" disabled={saving} className="rounded-full">
              {saving && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              {editingId ? "Save changes" : "Add address"}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowForm(false)}
              className="rounded-full"
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      <Button
        onClick={onContinue}
        disabled={!selectedAddressId}
        className="h-11 w-full rounded-full"
      >
        Continue to Payment
      </Button>
      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Back to review
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 3: Payment
// ─────────────────────────────────────────────────────────────────────────────

type Provider = "chapa" | "telebirr";

function StepPayment({
  cart,
  selectedAddressId,
  onBack,
}: {
  cart: DbCart;
  selectedAddressId: string;
  onBack: () => void;
}) {
  const navigate = useNavigate();
  const { account } = useAccount();
  const { currency, currencyRate, currencyRateLoading, currencyRateError, formatMinorPrice } = useShop();
  const [provider, setProvider] = useState<Provider>("chapa");
  const [chapaMethods, setChapaMethods] = useState<ChapaPaymentMethod[]>([]);
  const [selectedMethod, setSelectedMethod] = useState("");
  const [methodsLoading, setMethodsLoading] = useState(false);
  const [methodsError, setMethodsError] = useState("");
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState("");
  const [checkoutQuote, setCheckoutQuote] = useState<CheckoutQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");

  const subtotal = cart.items.reduce(
    (sum, item) => sum + BigInt(item.product.wholesalePriceMinorUnits) * BigInt(item.quantity),
    0n,
  );
  const transactionAmountMinor = convertMinorUnits(subtotal.toString(), "USD", currency, currencyRate?.exchangeRate ?? null);
  const shippingCountry = account?.addresses?.find((address) => address.id === selectedAddressId)?.country ?? "";
  const shippingCountryCode = paymentCountryCode(shippingCountry);
  const paymentCountry = account?.country ?? "";
  const countryCode = paymentCountryCode(paymentCountry);

  useEffect(() => {
    let active = true;
    setCheckoutQuote(null);
    setQuoteError("");
    if (currency === "USD") {
      setQuoteLoading(false);
      return () => { active = false; };
    }
    if (currency !== "ETB" || !selectedAddressId) {
      setQuoteLoading(false);
      return () => { active = false; };
    }
    setQuoteLoading(true);
    fetchCheckoutQuote("ETB", selectedAddressId)
      .then((quote) => { if (active) setCheckoutQuote(quote); })
      .catch((error: unknown) => {
        if (active) setQuoteError(error instanceof Error ? error.message : "Could not prepare a verified ETB checkout quote.");
      })
      .finally(() => { if (active) setQuoteLoading(false); });
    return () => { active = false; };
  }, [currency, selectedAddressId, cart.items]);

  useEffect(() => {
    if (provider !== "chapa") return;
    let active = true;
    setMethodsLoading(true);
    setMethodsError("");
    setChapaMethods([]);
    setSelectedMethod("");
    if (currency === "ETB" && (!checkoutQuote || quoteLoading)) {
      setMethodsError(quoteLoading ? "Preparing a server-validated ETB quote…" : quoteError || "A current server-validated ETB quote is required.");
      setMethodsLoading(false);
      return;
    }
    if (!countryCode || !currency) {
      setMethodsError("Payment methods are unavailable for your payment country and order currency. Check your account country or contact support.");
      setMethodsLoading(false);
      return;
    }
    const methodAmountMinorUnits = Number(currency === "ETB"
      ? checkoutQuote?.finalAmountMinorUnits
      : subtotal.toString());
    fetchChapaPaymentMethods(countryCode, currency, methodAmountMinorUnits, shippingCountryCode)
      .then((methods) => {
        if (!active) return;
        setChapaMethods(methods);
        setSelectedMethod(methods[0]?.slug ?? "");
        if (methods.length === 0) setMethodsError(`No Chapa payment methods are enabled for ${countryCode} and ${currency.toUpperCase()}. Your delivery country is separate from your payment country.`);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setMethodsError(error instanceof Error ? error.message : "Could not load Chapa payment methods.");
      })
      .finally(() => { if (active) setMethodsLoading(false); });
    return () => { active = false; };
  }, [provider, countryCode, shippingCountryCode, currency, currencyRate, currencyRateLoading, currencyRateError, transactionAmountMinor, subtotal, checkoutQuote, quoteLoading, quoteError]);

  const providers: { id: Provider; label: string; description: string }[] = [
    { id: "chapa", label: "Chapa", description: "Payment methods enabled for your payment country and order currency" },
    { id: "telebirr", label: "Telebirr", description: "Ethio Telecom mobile money" },
  ];

  async function handlePlaceOrder() {
    setPlacing(true);
    setPlaceError("");
    let orderId: string | null = null;
    try {
      if (currency === "ETB" && !checkoutQuote) throw new Error(quoteError || "Refresh the ETB checkout quote before placing the order.");
      const order = await createOrder(selectedAddressId, currency, checkoutQuote?.quoteToken);
      orderId = order.id;
      const returnUrl = provider === "chapa"
        ? undefined
        : `${window.location.origin}/orders/${orderId}?payment=pending`;
      const { checkoutUrl } = await initPayment(orderId, provider, returnUrl, undefined,
        provider === "chapa" ? selectedMethod : undefined);
      window.location.href = checkoutUrl;
    } catch (err: unknown) {
      if (err instanceof Error) {
        const msg = err.message ?? "";
        if (err instanceof ApiError && err.status === 401) {
          setPlaceError("Your session expired or is no longer valid. Sign in again, then return to checkout.");
        } else if (
          msg.toLowerCase().includes("not enabled") ||
          msg.toLowerCase().includes("chapa_enabled") ||
          msg.toLowerCase().includes("service unavailable") ||
          msg.toLowerCase().includes("not yet available")
        ) {
          setPlaceError(
            "Payment processing is not yet available. The payment provider is in configuration. Please contact support.",
          );
        } else if (orderId) {
          // Order was created but payment failed — tell user and link to order
          setPlaceError(
            `Your order (${orderId}) was created but payment could not be initiated: ${msg}. Contact support with this order ID.`,
          );
        } else {
          setPlaceError(msg || "Could not place order. Please try again.");
        }
      } else {
        setPlaceError("An unexpected error occurred. Please try again.");
      }
      setPlacing(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border bg-card p-4 text-sm">
        <h3 className="font-semibold mb-3">Order summary</h3>
        <ul className="space-y-1">
          {cart.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-3 text-sm text-muted-foreground">
              <span className="truncate">
                {item.product.name} × {item.quantity}
              </span>
              <span className="shrink-0 font-medium text-foreground">
                  {formatMinorPrice((BigInt(item.product.wholesalePriceMinorUnits) * BigInt(item.quantity)).toString(), item.product.priceCurrency)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-3 border-t border-border pt-3 space-y-1">
          <div className="flex justify-between text-muted-foreground">
            <span>Shipping</span>
            <span>Calculated at dispatch — $0.00 for now</span>
          </div>
          <div className="flex justify-between font-semibold">
            <span>Total</span>
            <span>{currency === "ETB" && checkoutQuote
              ? `Br ${checkoutQuote.finalAmount}`
              : formatMinorPrice(transactionAmountMinor ?? subtotal.toString(), currency)}</span>
          </div>
        </div>
        {currency === "ETB" && <p className="mt-2 text-xs text-muted-foreground">{checkoutQuote?.exchangeRate && checkoutQuote.exchangeRateTimestamp
          ? conversionNotice(checkoutQuote.exchangeRate, checkoutQuote.exchangeRateTimestamp, false)
          : quoteLoading ? "Preparing a fresh server-validated ExchangeRate-API quote…"
            : quoteError || currencyRateError || "A current server quote is required before checkout."}</p>}
        {currency === "ETB" && checkoutQuote && <p className="mt-2 text-xs text-muted-foreground">Locked checkout quote: Br {checkoutQuote.finalAmount} · expires {new Date(checkoutQuote.expiresAt).toLocaleTimeString()}</p>}
        {currency === "ETB" && quoteError && <p role="alert" className="mt-2 text-sm text-destructive">{quoteError}</p>}
      </div>

      {provider === "chapa" && (
        <div className="space-y-2" aria-live="polite">
          <h3 className="font-semibold text-sm">Available payment methods</h3>
          {methodsLoading ? (
            <p className="text-sm text-muted-foreground">Checking availability for {countryCode || shippingCountry} and {currency}…</p>
          ) : chapaMethods.length ? (
            <div className="space-y-2">
              {chapaMethods.map((method) => (
                <button
                  key={method.slug}
                  type="button"
                  aria-pressed={selectedMethod === method.slug}
                  onClick={() => setSelectedMethod(method.slug)}
                  className={cn("w-full rounded-lg border p-3 text-left text-sm", selectedMethod === method.slug ? "border-gold bg-gold-soft" : "border-border bg-card")}
                >
                  <span className="font-medium">{method.name}</span>
                  <span className="ml-2 text-xs text-muted-foreground">{method.currency} · {method.countryCode}</span>
                </button>
              ))}
            </div>
          ) : methodsError ? (
            <p role="alert" className="text-sm text-destructive">{methodsError}</p>
          ) : null}
        </div>
      )}

      <div className="space-y-3">
        <h3 className="font-semibold text-sm">Payment provider</h3>
        {providers.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setProvider(p.id)}
            className={cn(
              "w-full rounded-xl border-2 p-4 text-left transition-colors",
              provider === p.id
                ? "border-gold bg-gold-soft"
                : "border-border bg-card hover:border-gold/50",
            )}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-sm">{p.label}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{p.description}</p>
              </div>
              <div
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                  provider === p.id ? "border-gold bg-gold" : "border-border",
                )}
                aria-hidden="true"
              />
            </div>
          </button>
        ))}
      </div>

      {placeError && (
        <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4">
          <AlertCircle className="size-5 shrink-0 text-destructive mt-0.5" aria-hidden="true" />
          <div className="text-sm text-destructive">
            <p>{placeError}</p>
            {placeError.toLowerCase().includes("session") && (
              <Link to="/account" className="mt-2 inline-block font-semibold underline underline-offset-2">
                Sign in
              </Link>
            )}
          </div>
        </div>
      )}

      <Button
        onClick={handlePlaceOrder}
        disabled={placing || (currency === "ETB" && (quoteLoading || !checkoutQuote)) || (provider === "chapa" && (methodsLoading || !selectedMethod))}
        variant="gold"
        className="h-11 w-full rounded-full font-semibold"
      >
        {placing ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Placing order…
          </>
        ) : (
          "Place Order & Pay"
        )}
      </Button>

      <p className="text-center text-xs text-muted-foreground">
        You will be redirected to {provider === "chapa" ? "Chapa" : "Telebirr"} to complete payment securely.
      </p>

      <button
        type="button"
        onClick={onBack}
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        Back to shipping
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main checkout page
// ─────────────────────────────────────────────────────────────────────────────

function CheckoutPage() {
  const { account, ready } = useAccount();
  const { dbCart, dbCartLoading, refreshCart } = useShop();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>(1);
  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);

  // Redirect to sign-in if not authenticated once account state is ready
  useEffect(() => {
    if (ready && !account) {
      void navigate({ to: "/account", replace: true });
    }
  }, [ready, account, navigate]);

  // Pre-select default address
  useEffect(() => {
    if (account?.addresses?.length && !selectedAddressId) {
      const def = account.addresses.find((a) => a.isDefault) ?? account.addresses[0];
      if (def) setSelectedAddressId(def.id);
    }
  }, [account, selectedAddressId]);

  if (!ready || !account) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="size-8 animate-spin text-muted-foreground" aria-hidden="true" />
      </div>
    );
  }

  if (dbCartLoading && !dbCart) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="size-8 animate-spin text-muted-foreground" aria-hidden="true" />
      </div>
    );
  }

  if (!dbCart || dbCart.items.length === 0) {
    return (
      <div className="container-page py-12 text-center">
        <p className="font-semibold text-lg">Your cart is empty.</p>
        <Link
          to="/marketplace"
          className={cn(buttonVariants({ variant: "default" }), "mt-4 inline-block rounded-full px-6")}
        >
          Explore the marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="container-page py-8 lg:py-12">
      <header className="mb-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Checkout
        </h1>
      </header>

      <div className="mb-8">
        <StepBar current={step} />
      </div>

      <div className="mx-auto max-w-xl">
        {step === 1 && (
          <StepReview
            cart={dbCart}
            onContinue={() => setStep(2)}
          />
        )}
        {step === 2 && (
          <StepShipping
            onContinue={() => setStep(3)}
            onBack={() => setStep(1)}
            selectedAddressId={selectedAddressId}
            setSelectedAddressId={setSelectedAddressId}
          />
        )}
        {step === 3 && selectedAddressId && (
          <StepPayment
            cart={dbCart}
            selectedAddressId={selectedAddressId}
            onBack={() => setStep(2)}
          />
        )}
      </div>
    </div>
  );
}
