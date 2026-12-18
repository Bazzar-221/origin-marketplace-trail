import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  Bookmark,
  BriefcaseBusiness,
  ChevronRight,
  CircleHelp,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { makers, products } from "@/data/catalog";
import {
  useAccount,
  type AccountProfile,
  type BuyerAddress,
  type BuyerNotificationPreferences,
  type BuyerPaymentMethod,
} from "@/lib/account-context";
import { currencies, type Currency } from "@/lib/currency";
import { useShop, type Language } from "@/lib/shop-context";
import { cn } from "@/lib/utils";

const buyerNavigation = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "My Orders", icon: Package },
  { label: "Followed Brands", icon: Bookmark },
  { label: "Messages", icon: Mail },
  { label: "Wholesale Requests", icon: BriefcaseBusiness },
  { label: "Addresses", icon: MapPin },
  { label: "Payment Methods", icon: CreditCard },
  { label: "Account Settings", icon: Settings },
  { label: "Help & Support", icon: CircleHelp },
] as const;

const border = "border-[#E8E2D9]";
const buttonClass = "rounded-full bg-[#292929] text-white hover:bg-[#202020]";

function AccountCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl border bg-white p-5 shadow-[0_2px_12px_rgba(38,38,38,0.035)] sm:p-6", border, className)}>
      {children}
    </section>
  );
}

function SectionHeading({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-base font-semibold text-[#262626]">{title}</h2>
      <p className="mt-1 text-sm leading-6 text-[#77736C]">{detail}</p>
    </div>
  );
}

function EmptyPanel({ title, detail, action }: { title: string; detail: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-[#E8E2D9] bg-[#FAF8F3]/70 px-5 py-9 text-center">
      <span className="mx-auto grid size-11 place-items-center rounded-full bg-[#F1EADB] text-[#B89552]">
        <ShoppingBag className="size-5" aria-hidden="true" />
      </span>
      <h3 className="mt-3 text-sm font-semibold text-[#262626]">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-[#77736C]">{detail}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

function catalogBrandImage(name: string) {
  const maker = makers.find((item) => item.name.toLowerCase() === name.toLowerCase());
  return maker?.image ?? products.find((product) => product.merchant.toLowerCase() === name.toLowerCase())?.image;
}

function catalogBrandDescription(name: string) {
  const maker = makers.find((item) => item.name.toLowerCase() === name.toLowerCase());
  return maker?.craft ?? products.find((product) => product.merchant.toLowerCase() === name.toLowerCase())?.name ?? "Explore this brand’s products.";
}

function AccountOverview({
  account,
  onNavigate,
}: {
  account: AccountProfile;
  onNavigate: (section: string) => void;
}) {
  const followed = account.followedBrands ?? [];
  const accountType = account.buyerType === "business" ? "Business Buyer" : "Individual Buyer";

  return (
    <div className="space-y-5">
      <section className="rounded-2xl bg-[#252525] px-5 py-6 text-white sm:px-8 sm:py-8">
        <p className="text-xs font-semibold tracking-[0.16em] text-[#D4C6A8] uppercase">Your ORIGIN account</p>
        <div className="mt-3 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-semibold sm:text-3xl">Welcome back, {account.displayName}</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/65">
              Keep your orders, favorite makers, and account details close at hand.
            </p>
          </div>
          <Link to="/marketplace" className="inline-flex h-10 items-center justify-center rounded-full bg-[#D4A548] px-5 text-sm font-semibold text-[#252525] transition hover:bg-[#e0b75f]">
            Explore marketplace <ChevronRight className="ml-1 size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
        <AccountCard>
          <SectionHeading title="Profile summary" detail="Your buyer account information" />
          <div className="flex items-center gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-full bg-[#F1EADB] font-display text-2xl font-semibold text-[#8D6B2E]">
              {account.displayName.trim().slice(0, 1).toUpperCase() || <UserRound aria-hidden="true" />}
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold">{account.displayName}</h3>
              <p className="mt-1 truncate text-sm text-[#77736C]">{account.email}</p>
              <span className="mt-2 inline-flex rounded-full bg-[#F1EADB] px-2.5 py-1 text-xs font-medium text-[#705522]">
                {accountType}
              </span>
            </div>
          </div>
          <button onClick={() => onNavigate("Account Settings")} className="mt-5 text-sm font-semibold text-[#705522] hover:underline">
            Edit account details
          </button>
        </AccountCard>

        <AccountCard>
          <div className="mb-5 flex items-start justify-between gap-3">
            <SectionHeading title="Recent orders" detail="Updates on your purchases" />
            <button onClick={() => onNavigate("My Orders")} className="shrink-0 text-sm font-semibold text-[#705522] hover:underline">View all</button>
          </div>
          <EmptyPanel title="No orders yet" detail="Your order history and delivery updates will appear here after your first purchase." action={<Link to="/marketplace" className="text-sm font-semibold text-[#705522] hover:underline">Browse the marketplace</Link>} />
        </AccountCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <AccountCard>
          <div className="mb-5 flex items-start justify-between gap-3">
            <SectionHeading title="Followed brands" detail="Makers and brands you want to keep up with" />
            <button onClick={() => onNavigate("Followed Brands")} className="shrink-0 text-sm font-semibold text-[#705522] hover:underline">Manage</button>
          </div>
          {followed.length ? (
            <div className="flex flex-wrap gap-4">
              {followed.slice(0, 4).map((brand) => {
                const image = catalogBrandImage(brand);
                return (
                  <Link key={brand} to="/marketplace" search={{ q: brand }} className="flex w-24 flex-col items-center text-center">
                    <span className="size-16 overflow-hidden rounded-full border border-[#E8E2D9] bg-[#FAF8F3]">
                      {image && <img src={image} alt="" className="size-full object-cover" />}
                    </span>
                    <span className="mt-2 line-clamp-2 text-xs font-medium">{brand}</span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <EmptyPanel title="Find makers to follow" detail="Follow a brand from its products to see updates and new work here." action={<Link to="/brands" search={{ brand: undefined }} className="text-sm font-semibold text-[#705522] hover:underline">Discover brands</Link>} />
          )}
        </AccountCard>
        <AccountCard>
          <SectionHeading title="Quick links" detail="Go straight to the things you use most" />
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              ["My Orders", Package],
              ["Addresses", MapPin],
              ["Payment Methods", CreditCard],
              ["Account Settings", Settings],
            ].map(([label, Icon]) => {
              const ItemIcon = Icon as typeof Package;
              return (
                <button key={label as string} onClick={() => onNavigate(label as string)} className="flex min-h-12 items-center gap-3 rounded-xl border border-[#E8E2D9] px-3 text-left text-sm font-medium transition hover:bg-[#FAF8F3]">
                  <ItemIcon className="size-4 text-[#B89552]" aria-hidden="true" />
                  {label as string}
                  <ChevronRight className="ml-auto size-4 text-[#77736C]" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </AccountCard>
      </div>

      <AccountCard>
        <SectionHeading title="Recent activity" detail="Your recent account updates" />
        <p className="rounded-xl bg-[#FAF8F3] px-4 py-5 text-sm text-[#77736C]">No recent activity to show yet.</p>
      </AccountCard>
    </div>
  );
}

function AddressManager({ account, updateProfile }: { account: AccountProfile; updateProfile: (changes: Partial<AccountProfile>) => void }) {
  const initialAddresses = useMemo(() => account.addresses ?? (account.address ? [{
    id: "legacy-address",
    label: "Primary address",
    recipient: account.displayName,
    street: account.address,
    city: "",
    region: "",
    postalCode: "",
    country: account.country,
    isDefault: true,
  }] : []), [account.address, account.addresses, account.country, account.displayName]);
  const [addresses, setAddresses] = useState<BuyerAddress[]>(initialAddresses);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const blankAddress = (): Omit<BuyerAddress, "id"> => ({ label: "Home", recipient: account.displayName, street: "", city: "", region: "", postalCode: "", country: account.country, isDefault: addresses.length === 0 });
  const [form, setForm] = useState(blankAddress);

  useEffect(() => setAddresses(initialAddresses), [initialAddresses]);

  function save(event: FormEvent) {
    event.preventDefault();
    const next = editingId
      ? addresses.map((address) => address.id === editingId ? { ...form, id: editingId } : address)
      : [...addresses, { ...form, id: crypto.randomUUID() }];
    const targetId = editingId ?? next.at(-1)?.id;
    const normalized = form.isDefault || !next.some((address) => address.isDefault)
      ? next.map((address) => ({ ...address, isDefault: address.id === targetId }))
      : next;
    setAddresses(normalized);
    updateProfile({ addresses: normalized, address: normalized.find((item) => item.isDefault)?.street ?? account.address ?? "" });
    setFormOpen(false);
    setEditingId(null);
    setForm(blankAddress());
    toast.success(editingId ? "Address updated." : "Address saved.");
  }

  function setDefault(id: string) {
    const next = addresses.map((address) => ({ ...address, isDefault: address.id === id }));
    setAddresses(next);
    updateProfile({ addresses: next, address: next.find((address) => address.isDefault)?.street ?? "" });
  }

  function remove(id: string) {
    const next = addresses.filter((address) => address.id !== id);
    if (!next.some((address) => address.isDefault) && next[0]) next[0] = { ...next[0], isDefault: true };
    setAddresses(next);
    updateProfile({ addresses: next, address: next.find((address) => address.isDefault)?.street ?? "" });
  }

  return (
    <AccountCard>
      <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <SectionHeading title="Addresses" detail="Manage your delivery and billing addresses." />
        <Button className={buttonClass} onClick={() => { setEditingId(null); setForm(blankAddress()); setFormOpen((open) => !open); }}>Add address</Button>
      </div>
      {formOpen && (
        <form onSubmit={save} className="mb-5 grid gap-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F3] p-4 sm:grid-cols-2">
          {([
            ["label", "Address label"], ["recipient", "Recipient"], ["street", "Street address"], ["city", "City"], ["region", "State / Region"], ["postalCode", "Postal code"], ["country", "Country"],
          ] as const).map(([key, label]) => (
            <label key={key} className="text-xs font-medium text-[#262626]">{label}<Input required={key !== "region" && key !== "postalCode"} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.currentTarget.value })} className="mt-1 bg-white text-sm font-normal" /></label>
          ))}
          <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={form.isDefault} onChange={(event) => setForm({ ...form, isDefault: event.currentTarget.checked })} /> Make this the default address</label>
          <div className="flex gap-2 sm:col-span-2"><Button type="submit" className={buttonClass}>Save address</Button><Button type="button" variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button></div>
        </form>
      )}
      {addresses.length ? <div className="grid gap-3 md:grid-cols-2">{addresses.map((address) => (
        <article key={address.id} className="rounded-xl border border-[#E8E2D9] p-4">
          <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">{address.label}</h3>{address.isDefault && <span className="rounded-full bg-[#F1EADB] px-2.5 py-1 text-[11px] font-medium text-[#705522]">Default</span>}</div>
          <p className="mt-3 text-sm leading-6 text-[#77736C]">{address.recipient}<br />{address.street}<br />{[address.city, address.region, address.postalCode].filter(Boolean).join(", ")}<br />{address.country}</p>
          <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold text-[#705522]">
            <button onClick={() => { setEditingId(address.id); setForm({ ...address }); setFormOpen(true); }}>Edit</button>
            {!address.isDefault && <button onClick={() => setDefault(address.id)}>Set as default</button>}
            <button onClick={() => remove(address.id)} className="text-[#77736C]">Delete</button>
          </div>
        </article>
      ))}</div> : <EmptyPanel title="No addresses saved" detail="Add a shipping or billing address to make checkout quicker." />}
    </AccountCard>
  );
}

function AccountSettings({ account }: { account: AccountProfile }) {
  const { updateProfile, updateCredentials, signOut } = useAccount();
  const navigate = useNavigate();
  const { currency, setCurrency, language, setLanguage } = useShop();
  const [name, setName] = useState(account.displayName);
  const [phone, setPhone] = useState(account.phone ?? "");
  const [email, setEmail] = useState(account.email);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [notifications, setNotifications] = useState<BuyerNotificationPreferences>(account.notificationPreferences ?? { orderUpdates: true, messages: true, promotions: false });

  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <AccountCard>
        <SectionHeading title="Personal information" detail="Update the details used on your buyer profile." />
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); updateProfile({ displayName: name, phone }); toast.success("Profile details saved."); }}>
          <label className="block text-sm font-medium">Full name<Input required value={name} onChange={(event) => setName(event.currentTarget.value)} className="mt-1 font-normal" /></label>
          <label className="block text-sm font-medium">Phone number<Input value={phone} onChange={(event) => setPhone(event.currentTarget.value)} className="mt-1 font-normal" /></label>
          <label className="block text-sm font-medium">Country<Input value={account.country} disabled className="mt-1 bg-[#FAF8F3] font-normal" /></label>
          <Button type="submit" className={buttonClass}>Save profile</Button>
        </form>
      </AccountCard>
      <AccountCard>
        <SectionHeading title="Email and password" detail="Confirm your current password before changing account credentials." />
        <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); try { await updateCredentials({ currentPassword, ...(email.trim().toLowerCase() !== account.email.toLowerCase() ? { email } : {}), ...(newPassword ? { password: newPassword } : {}) }); setCurrentPassword(""); setNewPassword(""); toast.success("Account security updated."); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not update account security."); } }}>
          <label className="block text-sm font-medium">Email address<Input required type="email" value={email} onChange={(event) => setEmail(event.currentTarget.value)} className="mt-1 font-normal" /></label>
          <label className="block text-sm font-medium">Current password<Input required type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.currentTarget.value)} className="mt-1 font-normal" /></label>
          <label className="block text-sm font-medium">New password <span className="font-normal text-[#77736C]">(optional)</span><Input type="password" minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.currentTarget.value)} className="mt-1 font-normal" /></label>
          <Button type="submit" className={buttonClass}>Update security</Button>
        </form>
      </AccountCard>
      <AccountCard>
        <SectionHeading title="Notifications" detail="Choose the account updates you want to receive." />
        <div className="space-y-3">{([
          ["orderUpdates", "Order and delivery updates"], ["messages", "New messages"], ["promotions", "Marketplace news and offers"],
        ] as const).map(([key, label]) => <label key={key} className="flex items-center justify-between gap-3 rounded-lg border border-[#E8E2D9] p-3 text-sm"><span>{label}</span><input type="checkbox" checked={notifications[key]} onChange={(event) => { const next = { ...notifications, [key]: event.currentTarget.checked }; setNotifications(next); updateProfile({ notificationPreferences: next }); }} /></label>)}</div>
      </AccountCard>
      <AccountCard>
        <SectionHeading title="Language and currency" detail="Set your preferred shopping display." />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">Language<select value={language} onChange={(event) => setLanguage(event.currentTarget.value as Language)} className="mt-1 h-10 w-full rounded-md border border-[#E8E2D9] bg-white px-3 text-sm font-normal"><option value="EN">English</option><option value="AM">Amharic</option><option value="FR">French</option></select></label>
          <label className="text-sm font-medium">Currency<select value={currency} onChange={(event) => setCurrency(event.currentTarget.value as Currency)} className="mt-1 h-10 w-full rounded-md border border-[#E8E2D9] bg-white px-3 text-sm font-normal">{currencies.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        </div>
        <div className="mt-5 border-t border-[#E8E2D9] pt-4"><h3 className="text-sm font-semibold">Account security</h3><p className="mt-1 text-sm text-[#77736C]">Your account session is active on this device.</p><Button variant="outline" className="mt-4" onClick={() => { signOut(); void navigate({ to: "/", replace: true }); }}>Sign out</Button></div>
      </AccountCard>
    </div>
  );
}

function HelpSupport({ account }: { account: AccountProfile }) {
  const { updateProfile } = useAccount();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    const request = { id: crypto.randomUUID(), subject: subject.trim(), message: message.trim(), createdAt: new Date().toISOString(), status: "Submitted" as const };
    updateProfile({ supportRequests: [request, ...(account.supportRequests ?? [])] });
    setSubject(""); setMessage("");
    toast.success("Support request saved to this account.");
  }
  return <div className="grid gap-5 xl:grid-cols-2">
    <AccountCard>
      <SectionHeading title="Help & support" detail="Browse common questions or reach the ORIGIN support page." />
      <Link to="/help" className="inline-flex items-center gap-2 rounded-full bg-[#292929] px-4 py-2.5 text-sm font-medium text-white">Visit Help Center<ChevronRight className="size-4" aria-hidden="true" /></Link>
      <div className="mt-5 space-y-3">{[
        ["Where can I find order updates?", "Order and delivery information will appear in My Orders when an order is available."],
        ["How do I manage my profile?", "Use Account Settings to update your buyer details and preferences."],
        ["Can I request wholesale pricing?", "Register for wholesale access to discover suppliers and create RFQs."],
      ].map(([question, answer]) => <details key={question} className="rounded-lg border border-[#E8E2D9] p-3"><summary className="cursor-pointer text-sm font-medium">{question}</summary><p className="mt-2 text-sm leading-6 text-[#77736C]">{answer}</p></details>)}</div>
      <p className="mt-4 text-xs text-[#77736C]">Support requests in this demo are saved to this browser account and are not sent to a support team.</p>
    </AccountCard>
    <AccountCard>
      <SectionHeading title="Contact support" detail="Save a request to keep a local record for this demo account." />
      <form onSubmit={submit} className="space-y-3"><label className="block text-sm font-medium">Subject<Input required value={subject} onChange={(event) => setSubject(event.currentTarget.value)} className="mt-1 font-normal" /></label><label className="block text-sm font-medium">How can we help?<textarea required value={message} onChange={(event) => setMessage(event.currentTarget.value)} rows={4} className="mt-1 w-full rounded-md border border-[#E8E2D9] bg-white px-3 py-2 text-sm font-normal" /></label><Button type="submit" className={buttonClass}>Save support request</Button></form>
      <div className="mt-6 border-t border-[#E8E2D9] pt-4"><h3 className="text-sm font-semibold">Previous requests</h3>{account.supportRequests?.length ? <ul className="mt-3 space-y-2">{account.supportRequests.map((request) => <li key={request.id} className="rounded-lg border border-[#E8E2D9] p-3"><div className="flex justify-between gap-3"><p className="text-sm font-medium">{request.subject}</p><span className="text-xs text-[#77736C]">{request.status}</span></div><p className="mt-1 line-clamp-2 text-xs text-[#77736C]">{request.message}</p></li>)}</ul> : <p className="mt-2 text-sm text-[#77736C]">No previous requests.</p>}</div>
    </AccountCard>
  </div>;
}

function PaymentMethods({ account }: { account: AccountProfile }) {
  const { updateProfile } = useAccount();
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState("Card");
  const [lastFour, setLastFour] = useState("");
  const [expiry, setExpiry] = useState("");
  const methods = account.paymentMethods ?? [];

  function save(event: FormEvent) {
    event.preventDefault();
    const method: BuyerPaymentMethod = {
      id: crypto.randomUUID(),
      label: label.trim() || "Card",
      lastFour,
      expiry,
      isDefault: methods.length === 0,
    };
    updateProfile({ paymentMethods: [...methods, method] });
    setLastFour("");
    setExpiry("");
    setAdding(false);
    toast.success("Payment method reference saved.");
  }

  function makeDefault(id: string) {
    updateProfile({ paymentMethods: methods.map((method) => ({ ...method, isDefault: method.id === id })) });
  }

  function remove(id: string) {
    const next = methods.filter((method) => method.id !== id);
    if (!next.some((method) => method.isDefault) && next[0]) next[0] = { ...next[0], isDefault: true };
    updateProfile({ paymentMethods: next });
  }

  return <AccountCard>
    <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
      <SectionHeading title="Payment Methods" detail="Manage saved payment references for a future secure checkout." />
      <Button className={buttonClass} onClick={() => setAdding((open) => !open)}>{adding ? "Cancel" : "Add payment method"}</Button>
    </div>
    <p className="mb-5 rounded-lg bg-[#FAF8F3] p-3 text-xs leading-5 text-[#77736C]">This demo stores only the method label, last four digits, and expiry as account display details. It does not collect full card numbers or CVV, and does not process payments.</p>
    {adding && <form onSubmit={save} className="mb-5 grid gap-3 rounded-xl border border-[#E8E2D9] bg-[#FAF8F3] p-4 sm:grid-cols-3">
      <label className="text-sm font-medium">Method label<Input required value={label} onChange={(event) => setLabel(event.currentTarget.value)} placeholder="Card, wallet, or provider" className="mt-1 bg-white font-normal" /></label>
      <label className="text-sm font-medium">Last four digits<Input required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} value={lastFour} onChange={(event) => setLastFour(event.currentTarget.value.replace(/\D/g, "").slice(0, 4))} placeholder="1234" className="mt-1 bg-white font-normal" /></label>
      <label className="text-sm font-medium">Expiry<Input required pattern="(0[1-9]|1[0-2])/[0-9]{2}" value={expiry} onChange={(event) => setExpiry(event.currentTarget.value)} placeholder="MM/YY" className="mt-1 bg-white font-normal" /></label>
      <Button type="submit" className={cn(buttonClass, "sm:col-span-3 sm:justify-self-start")}>Save payment reference</Button>
    </form>}
    {methods.length ? <div className="grid gap-3 md:grid-cols-2">{methods.map((method) => <article key={method.id} className="flex items-center gap-3 rounded-xl border border-[#E8E2D9] p-4"><span className="grid size-11 shrink-0 place-items-center rounded-lg bg-[#F1EADB] text-[#8D6B2E]"><CreditCard className="size-5" aria-hidden="true" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{method.label} •••• {method.lastFour}</p>{method.isDefault && <span className="rounded-full bg-[#F1EADB] px-2 py-0.5 text-[10px] font-medium text-[#705522]">Default</span>}</div><p className="mt-1 text-xs text-[#77736C]">Expires {method.expiry}</p><div className="mt-2 flex gap-3 text-xs font-semibold text-[#705522]">{!method.isDefault && <button onClick={() => makeDefault(method.id)}>Set default</button>}<button onClick={() => remove(method.id)} className="text-[#77736C]">Remove</button></div></div></article>)}</div> : <EmptyPanel title="No payment methods saved" detail="Add a payment reference to keep its display details with your account. It won’t be used to process a payment until a secure checkout provider is connected." />}
  </AccountCard>;
}

export function BuyerAccountPage() {
  const navigate = useNavigate();
  const { account, ready, signOut, updateProfile } = useAccount();
  const [active, setActive] = useState<string>("Overview");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!account) void navigate({ to: "/account", replace: true });
    else if (account.role === "seller") void navigate({ to: "/dashboard/seller", replace: true });
    else if (account.role === "wholesale-buyer") void navigate({ to: "/dashboard/wholesale", replace: true });
  }, [account, navigate, ready]);

  if (!ready || !account || account.role !== "buyer") {
    return <div className="grid min-h-screen place-items-center bg-[#FAF8F3] text-sm text-[#77736C]">Loading your ORIGIN account…</div>;
  }

  const accountType = account.buyerType === "business" ? "Business Buyer" : "Individual Buyer";
  const signOutNow = () => { signOut(); void navigate({ to: "/", replace: true }); };
  const ContentIcon = buyerNavigation.find((item) => item.label === active)?.icon ?? LayoutDashboard;

  return <div className="min-h-screen bg-[#FAF8F3] text-[#262626]">
    {mobileOpen && <button aria-label="Close account navigation" className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setMobileOpen(false)} />}
    <aside className={cn("fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col bg-[#252525] text-white transition-transform duration-200 lg:translate-x-0", mobileOpen ? "translate-x-0" : "-translate-x-full")}>
      <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-5"><Link to="/" aria-label="ORIGIN home" className="font-display text-lg font-semibold tracking-[0.18em] text-white">ORIGIN</Link><button aria-label="Close menu" onClick={() => setMobileOpen(false)} className="rounded p-2 text-white/70 lg:hidden"><X className="size-5" /></button></div>
      <div className="px-5 pt-6 pb-3"><p className="text-[10px] font-semibold tracking-[0.18em] text-white/45 uppercase">My Account</p><div className="mt-4 flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#B89552] font-semibold text-[#252525]">{account.displayName.trim().slice(0, 1).toUpperCase()}</span><span className="min-w-0"><span className="block truncate text-sm font-medium">{account.displayName}</span><span className="mt-0.5 block truncate text-xs text-white/55">{account.email}</span></span></div><span className="mt-3 inline-flex rounded-full border border-white/15 px-2.5 py-1 text-[10px] font-medium text-[#D4C6A8]">{accountType}</span></div>
      <nav aria-label="Buyer account" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-3">{buyerNavigation.map(({ label, icon: Icon }) => <button key={label} onClick={() => { setActive(label); setMobileOpen(false); }} aria-current={active === label ? "page" : undefined} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] transition-colors", active === label ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/5 hover:text-white")}><Icon className={cn("size-[17px]", active === label && "text-[#D4A548")} aria-hidden="true" />{label}</button>)}</nav>
      <div className="border-t border-white/10 p-4"><button onClick={signOutNow} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/65 transition hover:bg-white/5 hover:text-white"><LogOut className="size-4" aria-hidden="true" />Sign out</button></div>
    </aside>

    <main className="min-h-screen lg:pl-[264px]">
      <header className="sticky top-0 z-20 flex min-h-[76px] items-center gap-3 border-b border-[#E8E2D9] bg-white/95 px-4 backdrop-blur sm:px-7">
        <button aria-label="Open account navigation" onClick={() => setMobileOpen(true)} className="rounded-lg p-2 hover:bg-[#F3F0E9] lg:hidden"><Menu className="size-5" /></button>
        <div className="min-w-0"><p className="text-xs text-[#77736C]">ORIGIN buyer account</p><h1 className="truncate text-lg font-semibold">{active}</h1></div>
        <button aria-label="Notifications" onClick={() => toast.info("You’re all caught up.")} className="relative ml-auto rounded-lg p-2.5 text-[#77736C] hover:bg-[#F3F0E9]"><Bell className="size-[18px]" /><span className="absolute top-2 right-2 size-1.5 rounded-full bg-[#B89552]" /></button>
        <span className="hidden items-center gap-2 rounded-full bg-[#F1EADB] px-3 py-1.5 text-xs font-medium text-[#705522] sm:inline-flex"><ContentIcon className="size-3.5" aria-hidden="true" />{accountType}</span>
      </header>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-7 sm:py-8 lg:px-10">
        {active === "Overview" && <AccountOverview account={account} onNavigate={setActive} />}
        {active === "My Orders" && <AccountCard><SectionHeading title="My Orders" detail="Order history, payment status, and delivery progress." /><EmptyPanel title="Your order history is empty" detail="After you place an order, its items, order number, payment status, delivery status, and tracking options will appear here." action={<Link to="/marketplace" className="inline-flex h-10 items-center rounded-full bg-[#292929] px-4 text-sm font-medium text-white">Browse products</Link>} /><div className="mt-4 text-center"><Link to="/orders" className="text-sm font-semibold text-[#705522] hover:underline">Track an existing order</Link></div></AccountCard>}
        {active === "Followed Brands" && <FollowedBrands account={account} updateProfile={updateProfile} />}
        {active === "Messages" && <AccountCard><SectionHeading title="Messages" detail="Conversations with brands, makers, and suppliers." /><EmptyPanel title="No conversations yet" detail="Messages from the makers and brands you contact will appear here." action={<Link to="/brands" search={{ brand: undefined }} className="text-sm font-semibold text-[#705522] hover:underline">Discover brands</Link>} /></AccountCard>}
        {active === "Wholesale Requests" && <AccountCard><SectionHeading title="Wholesale Requests" detail="RFQs, supplier replies, and quotations linked to your buyer account." /><EmptyPanel title="No wholesale requests yet" detail="Wholesale RFQs are available to approved wholesale buyer accounts. Register for wholesale access to discover suppliers and request quotes." action={<Link to="/register/wholesale" className="inline-flex h-10 items-center rounded-full bg-[#292929] px-4 text-sm font-medium text-white">Explore wholesale access</Link>} /></AccountCard>}
        {active === "Addresses" && <AddressManager account={account} updateProfile={updateProfile} />}
        {active === "Payment Methods" && <PaymentMethods account={account} />}
        {active === "Account Settings" && <AccountSettings account={account} />}
        {active === "Help & Support" && <HelpSupport account={account} />}
      </div>
    </main>
  </div>;
}

function FollowedBrands({ account, updateProfile }: { account: AccountProfile; updateProfile: (changes: Partial<AccountProfile>) => void }) {
  const followed = account.followedBrands ?? [];
  return <AccountCard><SectionHeading title="Followed Brands" detail="The makers and brands you’ve chosen to follow." />{followed.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{followed.map((brand) => { const image = catalogBrandImage(brand); return <article key={brand} className="flex gap-4 rounded-xl border border-[#E8E2D9] p-4"><span className="size-20 shrink-0 overflow-hidden rounded-full border border-[#E8E2D9] bg-[#FAF8F3]">{image && <img src={image} alt={`${brand}`} className="size-full object-cover" />}</span><div className="min-w-0 flex-1"><h3 className="font-semibold">{brand}</h3><p className="mt-1 line-clamp-2 text-sm text-[#77736C]">{catalogBrandDescription(brand)}</p><div className="mt-3 flex flex-wrap items-center gap-3"><Link to="/marketplace" search={{ q: brand }} className="text-xs font-semibold text-[#705522] hover:underline">Visit Brand</Link><button onClick={() => updateProfile({ followedBrands: followed.filter((name) => name !== brand) })} className="text-xs font-medium text-[#77736C] hover:text-[#262626]">Unfollow</button></div></div></article>; })}</div> : <EmptyPanel title="No followed brands yet" detail="Follow brands from their products to see their latest work here." action={<Link to="/brands" search={{ brand: undefined }} className="text-sm font-semibold text-[#705522] hover:underline">Discover brands</Link>} />}</AccountCard>;
}
