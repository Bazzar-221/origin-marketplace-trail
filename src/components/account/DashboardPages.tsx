import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  BarChart3,
  Bell,
  Bookmark,
  BriefcaseBusiness,
  ChevronDown,
  CircleDollarSign,
  CircleHelp,
  CreditCard,
  Heart,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  Package,
  Search,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Store,
  User,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { products } from "@/data/catalog";
import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccount, type AccountRole } from "@/lib/account-context";
import { useShop } from "@/lib/shop-context";
import { cn } from "@/lib/utils";
import { ArtisanWorkspace } from "@/components/account/ArtisanWorkspace";

type DashboardItem = { title: string; icon: typeof LayoutDashboard };
const sellerItems: DashboardItem[] = [
  { title: "Overview", icon: LayoutDashboard },
  { title: "My Artisan Profile", icon: User },
  { title: "Products", icon: Package },
  { title: "Orders", icon: ShoppingBag },
  { title: "Wholesale Requests", icon: BriefcaseBusiness },
  { title: "Messages", icon: Mail },
  { title: "Marketing", icon: Megaphone },
  { title: "Analytics", icon: BarChart3 },
  { title: "Earnings & Payments", icon: CircleDollarSign },
  { title: "Settings", icon: Settings },
  { title: "Help & Support", icon: CircleHelp },
];
const buyerItems: DashboardItem[] = [
  { title: "Overview", icon: LayoutDashboard },
  { title: "My Orders", icon: Package },
  { title: "Wishlist", icon: Heart },
  { title: "Shopping Cart", icon: ShoppingCart },
  { title: "Followed Brands", icon: Bookmark },
  { title: "Messages", icon: Mail },
  { title: "Wholesale Requests", icon: BriefcaseBusiness },
  { title: "Addresses", icon: MapPin },
  { title: "Payment Methods", icon: CreditCard },
  { title: "Account Settings", icon: Settings },
  { title: "Help & Support", icon: CircleHelp },
];

const palette = {
  bg: "#FAF8F3",
  sidebar: "#252525",
  ink: "#262626",
  muted: "#77736C",
  gold: "#B89552",
  border: "#E8E2D9",
};

export function DashboardPage({ role }: { role: Exclude<AccountRole, "wholesale-buyer"> }) {
  const navigate = useNavigate();
  const { account, ready, signOut, updateProfile } = useAccount();
  const shop = useShop();
  const [active, setActive] = useState("Overview");
  const [search, setSearch] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [brandInput, setBrandInput] = useState("");
  const items = role === "seller" ? sellerItems : buyerItems;

  useEffect(() => {
    if (!ready) return;
    if (!account) void navigate({ to: "/account", replace: true });
    else if (account.role === "wholesale-buyer")
      void navigate({ to: "/dashboard/wholesale", replace: true });
    else if (account.role !== role)
      void navigate({
        to: account.role === "seller" ? "/dashboard/seller" : "/dashboard/buyer",
        replace: true,
      });
    else if (role === "seller" && !account.sellerCategory)
      void navigate({ to: "/seller/onboarding", replace: true });
  }, [account, ready, role, navigate]);

  if (
    !ready ||
    !account ||
    account.role !== role ||
    (role === "seller" && !account.sellerCategory)
  ) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#FAF8F3] text-sm text-[#77736C]">
        Loading your ORIGIN dashboard…
      </div>
    );
  }

  const title =
    active === "Overview" ? `${role === "seller" ? "Artisan" : "Buyer"} Dashboard` : active;
  const signOutNow = () => {
    signOut();
    void navigate({ to: "/", replace: true });
  };
  const toggleFollow = (name: string) => {
    const brands = account.followedBrands ?? [];
    updateProfile({
      followedBrands: brands.includes(name)
        ? brands.filter((item) => item !== name)
        : [...brands, name],
    });
  };

  return (
    <div className="flex min-h-screen bg-[#FAF8F3] text-[#262626]">
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col bg-[#252525] text-white transition-transform lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-[76px] items-center justify-between border-b border-white/10 px-5">
          <Link to="/" aria-label="ORIGIN home" className="[&_*]:!text-[#F5F1E8]">
            <Logo inverted />
          </Link>
          <button
            aria-label="Close menu"
            onClick={() => setMobileOpen(false)}
            className="rounded p-2 text-white/70 lg:hidden"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="px-4 pt-6 pb-2 text-[10px] font-semibold tracking-[0.18em] text-white/40 uppercase">
          {role === "seller" ? "artisan workspace" : "buyer workspace"}
        </div>
        <nav
          aria-label={`${role} dashboard`}
          className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-4"
        >
          {items.map(({ title: item, icon: Icon }) => (
            <button
              key={item}
              onClick={() => {
                setActive(item);
                setMobileOpen(false);
              }}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] transition-colors",
                active === item
                  ? "bg-white/10 text-white"
                  : "text-white/65 hover:bg-white/5 hover:text-white",
              )}
            >
              <Icon className={cn("size-[17px]", active === item && "text-[#B89552]")} />
              {item}
            </button>
          ))}
        </nav>
        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-lg bg-white/5 p-3">
            <div className="grid size-9 shrink-0 place-items-center rounded-full bg-[#B89552] text-sm font-semibold text-[#252525]">
              {account.displayName.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{account.displayName}</p>
              <p className="mt-0.5 truncate text-[11px] text-white/50">
                {role === "seller" ? "Artisan account" : "Buyer account"}
              </p>
            </div>
            <button
              onClick={signOutNow}
              title="Sign out"
              aria-label="Sign out"
              className="rounded p-1.5 text-white/50 hover:bg-white/10 hover:text-white"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 lg:pl-[264px]">
        <header
          className="sticky top-0 z-20 flex h-[76px] items-center gap-3 border-b bg-white/95 px-4 backdrop-blur sm:px-7"
          style={{ borderColor: palette.border }}
        >
          <button
            aria-label="Open navigation"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 hover:bg-[#F3F0E9] lg:hidden"
          >
            <Menu className="size-5" />
          </button>
          <div className="relative hidden w-full max-w-sm sm:block">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#77736C]" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder="Search your workspace"
              aria-label="Search workspace"
              className="h-10 border-[#E8E2D9] bg-[#FAF8F3] pl-9"
            />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              aria-label="Notifications"
              onClick={() => toast.info("You're all caught up.")}
              className="relative rounded-lg p-2.5 text-[#77736C] hover:bg-[#F3F0E9]"
            >
              <Bell className="size-[18px]" />
              <span className="absolute top-2 right-2 size-1.5 rounded-full bg-[#B89552]" />
            </button>
            <div className="relative">
              <button
                onClick={() => setProfileOpen((open) => !open)}
                className="flex items-center gap-2 rounded-lg p-1.5 hover:bg-[#F3F0E9]"
                aria-expanded={profileOpen}
              >
                <span className="grid size-8 place-items-center rounded-full bg-[#EAE2D5] text-xs font-semibold">
                  {account.displayName.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden max-w-32 truncate text-sm font-medium sm:block">
                  {account.displayName}
                </span>
                <ChevronDown className="size-4 text-[#77736C]" />
              </button>
              {profileOpen && (
                <div
                  className="absolute top-full right-0 mt-2 w-48 rounded-xl border bg-white p-1.5 shadow-lg"
                  style={{ borderColor: palette.border }}
                >
                  <button
                    onClick={() => {
                      setActive(role === "seller" ? "Settings" : "Account Settings");
                      setProfileOpen(false);
                    }}
                    className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-[#FAF8F3]"
                  >
                    Profile settings
                  </button>
                  <button
                    onClick={signOutNow}
                    className="w-full rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-7 lg:px-10 lg:py-9">
          <div className="mb-7">
            <p className="text-xs font-medium tracking-wide text-[#77736C]">
              {new Intl.DateTimeFormat("en", {
                weekday: "long",
                month: "long",
                day: "numeric",
              }).format(new Date())}
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold sm:text-[30px]">{title}</h1>
          </div>
          {role === "seller" ? (
            <ArtisanWorkspace
              active={active}
              account={account}
              onNavigate={setActive}
            />
          ) : (
            <BuyerContent
              active={active}
              account={account}
              onNavigate={setActive}
              search={search}
              cart={shop.cart}
              cartCount={shop.cartCount}
              wishlist={shop.wishlist}
              toggleFollow={toggleFollow}
            />
          )}
        </div>
      </main>
    </div>
  );
}

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        "rounded-2xl border bg-white p-5 shadow-[0_2px_10px_rgba(38,38,38,0.025)] sm:p-6",
        className,
      )}
      style={{ borderColor: palette.border }}
    >
      {children}
    </section>
  );
}
function CardTitle({ children, helper }: { children: React.ReactNode; helper?: string }) {
  return (
    <div className="mb-5 flex items-start justify-between">
      <div>
        <h2 className="text-[15px] font-semibold">{children}</h2>
        {helper && <p className="mt-1 text-xs text-[#77736C]">{helper}</p>}
      </div>
    </div>
  );
}
function EmptyState({
  title,
  copy,
  action,
  onClick,
}: {
  title: string;
  copy: string;
  action?: string | undefined;
  onClick?: (() => void) | undefined;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#E8E2D9] bg-[#FAF8F3]/60 px-5 py-9 text-center">
      <div className="mx-auto mb-3 grid size-10 place-items-center rounded-full bg-[#EAE2D5] text-[#B89552]">
        <Activity className="size-5" />
      </div>
      <p className="text-sm font-medium">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-[#77736C]">{copy}</p>
      {action && onClick && (
        <Button
          onClick={onClick}
          size="sm"
          className="mt-4 rounded-full bg-[#292929] text-white hover:bg-[#202020]"
        >
          {action}
        </Button>
      )}
    </div>
  );
}
function Metric({
  label,
  value,
  note,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  note: string;
  icon: typeof ShoppingBag;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium text-[#77736C]">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
        </div>
        <span className="grid size-9 place-items-center rounded-xl bg-[#EAE2D5] text-[#B89552]">
          <Icon className="size-[18px]" />
        </span>
      </div>
      <p className="mt-3 text-[11px] text-[#77736C]">{note}</p>
    </Card>
  );
}
function QuickAction({
  title,
  detail,
  onClick,
  icon: Icon,
}: {
  title: string;
  detail: string;
  onClick: () => void;
  icon: typeof ShoppingBag;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl border border-[#E8E2D9] p-3.5 text-left transition-colors hover:bg-[#FAF8F3]"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#EAE2D5] text-[#B89552]">
        <Icon className="size-4" />
      </span>
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="mt-0.5 block text-[11px] text-[#77736C]">{detail}</span>
      </span>
    </button>
  );
}

function SellerContent({
  active,
  account,
  onNavigate,
  search,
}: {
  active: string;
  account: NonNullable<ReturnType<typeof useAccount>["account"]>;
  onNavigate: (section: string) => void;
  search: string;
}) {
  const { updateProfile } = useAccount();
  const [form, setForm] = useState({
    name: account.businessName ?? account.displayName,
    description: account.storeDescription ?? "",
    url: account.storeUrl ?? "",
  });
  const [saved, setSaved] = useState(false);
  if (active === "Overview")
    return (
      <>
        <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl bg-[#252525] px-6 py-6 text-white sm:flex-row sm:items-center sm:px-8">
          <div>
            <p className="text-xs font-medium text-white/55">Your store workspace</p>
            <h2 className="mt-1 font-display text-2xl font-semibold">
              Welcome, {account.businessName ?? account.displayName}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/65">
              Manage your storefront and keep your products ready for buyers around the world.
            </p>
          </div>
          <Button
            onClick={() => onNavigate("My Store")}
            className="rounded-full bg-[#B89552] text-[#252525] hover:bg-[#c8a967]"
          >
            Edit store profile
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric
            label="Total orders"
            value="0"
            note="Orders will appear here"
            icon={ShoppingBag}
          />
          <Metric label="Total sales" value="$0.00" note="No sales recorded yet" icon={BarChart3} />
          <Metric
            label="Pending RFQs"
            value="0"
            note="Buyer requests awaiting your reply"
            icon={BriefcaseBusiness}
          />
          <Metric
            label="Store views"
            value="—"
            note="Analytics will appear when available"
            icon={Users}
          />
        </div>
        <div className="mt-5 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
          <Card>
            <CardTitle helper="Your store performance over time">Sales overview</CardTitle>
            <EmptyState
              title="Sales data will show here"
              copy="Once your store receives orders, this area will show your sales activity. No demo figures are included."
            />
          </Card>
          <Card>
            <CardTitle helper="Keep your store moving">Quick actions</CardTitle>
            <div className="grid gap-2.5">
              <QuickAction
                title="Add a product"
                detail="Start building your catalogue"
                icon={Package}
                onClick={() => onNavigate("Products")}
              />
              <QuickAction
                title="Review orders"
                detail="Manage buyer purchases"
                icon={ShoppingBag}
                onClick={() => onNavigate("Orders")}
              />
              <QuickAction
                title="Update your store"
                detail="Refine your brand profile"
                icon={Store}
                onClick={() => onNavigate("My Store")}
              />
            </div>
          </Card>
        </div>
        <div className="mt-5">
          <Card>
            <CardTitle helper="Recent changes to your store">Recent activity</CardTitle>
            <EmptyState
              title="No recent activity"
              copy="New orders, product updates, and buyer messages will appear here."
            />
          </Card>
        </div>
      </>
    );
  if (active === "My Store" || active === "Settings")
    return (
      <Card className="max-w-3xl">
        <CardTitle helper="Your public business information">
          Brand profile and store details
        </CardTitle>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            updateProfile({
              businessName: form.name,
              displayName: form.name,
              storeDescription: form.description,
              storeUrl: form.url,
            });
            setSaved(true);
            toast.success("Store profile saved on this device.");
          }}
          className="space-y-4"
        >
          <label className="block space-y-1.5 text-sm font-medium">
            Business / brand name
            <Input
              required
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.currentTarget.value })}
              className="mt-1 font-normal"
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Business category
            <select
              value={account.businessType ?? "brand"}
              disabled
              className="mt-1 h-10 w-full rounded-md border border-[#E8E2D9] bg-[#FAF8F3] px-3 text-sm font-normal"
            >
              <option value="brand">Independent brand</option>
              <option value="manufacturer">Manufacturer / producer</option>
              <option value="artisan">Artisan / creator</option>
              <option value="cooperative">Cooperative / collective</option>
              <option value="enterprise">Enterprise partner</option>
            </select>
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Country
            <Input value={account.country} disabled className="mt-1 font-normal" />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            Store address
            <Input
              value={form.url}
              onChange={(event) => setForm({ ...form, url: event.currentTarget.value })}
              placeholder="your-brand"
              className="mt-1 font-normal"
            />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">
            About your brand
            <textarea
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.currentTarget.value })}
              rows={5}
              className="mt-1 w-full rounded-md border border-[#E8E2D9] bg-white px-3 py-2 text-sm font-normal leading-6"
            />
          </label>
          <Button className="rounded-full bg-[#292929] text-white hover:bg-[#202020]">
            Save profile
          </Button>
          {saved && <span className="ml-3 text-xs text-[#77736C]">Saved</span>}
        </form>
      </Card>
    );
  const copy: Record<string, [string, string]> = {
    Products: [
      "Your product catalogue is ready to grow",
      "Product publishing will connect to the seller catalogue service when it is available.",
    ],
    Orders: ["No orders yet", "New buyer purchases will appear here with fulfillment details."],
    "Wholesale Requests": [
      "No wholesale requests yet",
      "Buyer RFQs and quotation requests will appear here.",
    ],
    Messages: ["Your inbox is clear", "Buyer conversations will appear here."],
    Marketing: [
      "Marketing tools",
      "Campaign tools will be available when seller services are connected.",
    ],
    Analytics: [
      "Store analytics",
      "Views and sales reports will appear when analytics are connected.",
    ],
    "Help & Support": [
      "How can we help?",
      "Visit the ORIGIN help center for marketplace information.",
    ],
  };
  const [heading, description] = copy[active] ?? copy["Products"]!;
  return (
    <div className="max-w-4xl">
      <Card>
        <CardTitle helper={search ? `Search: “${search}”` : "Seller workspace"}>{active}</CardTitle>
        <EmptyState
          title={heading}
          copy={description}
          action={active === "Help & Support" ? "Open help center" : undefined}
          onClick={active === "Help & Support" ? () => window.location.assign("/help") : undefined}
        />
      </Card>
    </div>
  );
}

function BuyerContent({
  active,
  account,
  onNavigate,
  search,
  cart,
  cartCount,
  wishlist,
  toggleFollow,
}: {
  active: string;
  account: NonNullable<ReturnType<typeof useAccount>["account"]>;
  onNavigate: (section: string) => void;
  search: string;
  cart: Record<string, number>;
  cartCount: number;
  wishlist: string[];
  toggleFollow: (name: string) => void;
}) {
  const [brandToFollow, setBrandToFollow] = useState("");
  const catalogBrands = [...new Set(products.map((product) => product.merchant))];
  const savedProducts = useMemo(
    () =>
      wishlist
        .map((id) => products.find((product) => product.id === id))
        .filter((item): item is (typeof products)[number] => Boolean(item)),
    [wishlist],
  );
  const recentlyViewed = useMemo(
    () =>
      (account.recentlyViewedIds ?? [])
        .map((id) => products.find((product) => product.id === id))
        .filter((item): item is (typeof products)[number] => Boolean(item)),
    [account.recentlyViewedIds],
  );
  const catalog = products
    .filter(
      (product) =>
        !search ||
        `${product.name} ${product.merchant}`.toLowerCase().includes(search.toLowerCase()),
    )
    .slice(0, 4);
  const followed = account.followedBrands ?? [];
  if (active === "Overview")
    return (
      <>
        <div className="mb-6 flex flex-col justify-between gap-4 rounded-2xl bg-[#252525] px-6 py-6 text-white sm:flex-row sm:items-center sm:px-8">
          <div>
            <p className="text-xs font-medium text-white/55">Your ORIGIN account</p>
            <h2 className="mt-1 font-display text-2xl font-semibold">
              Welcome back, {account.displayName}
            </h2>
            <p className="mt-2 text-sm leading-6 text-white/65">
              Your orders, saved finds, and favorite brands are gathered here.
            </p>
          </div>
          <Link
            to="/marketplace"
            className="inline-flex h-10 items-center justify-center rounded-full bg-[#B89552] px-5 text-sm font-medium text-[#252525] hover:bg-[#c8a967]"
          >
            Explore marketplace
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Metric
            label="Recent orders"
            value="0"
            note="Your purchases will appear here"
            icon={Package}
          />
          <Metric
            label="Saved products"
            value={wishlist.length}
            note="Items in your wishlist"
            icon={Heart}
          />
          <Metric
            label="Shopping cart"
            value={cartCount}
            note="Items currently in your cart"
            icon={ShoppingCart}
          />
        </div>
        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          <Card>
            <div className="flex items-center justify-between">
              <CardTitle helper="Updates for your recent purchases">
                Recent orders & tracking
              </CardTitle>
              <button
                className="text-xs font-medium text-[#77736C] hover:text-[#262626]"
                onClick={() => onNavigate("My Orders")}
              >
                View all
              </button>
            </div>
            <EmptyState
              title="No orders to track yet"
              copy="When you place an order, you can follow its status and delivery here."
              action="Browse products"
              onClick={() => window.location.assign("/marketplace")}
            />
          </Card>
          <Card>
            <div className="flex items-center justify-between">
              <CardTitle helper="Brands you follow">Followed brands</CardTitle>
              <button
                className="text-xs font-medium text-[#77736C] hover:text-[#262626]"
                onClick={() => onNavigate("Followed Brands")}
              >
                Manage
              </button>
            </div>
            {followed.length ? (
              <div className="space-y-2">
                {followed.map((brand) => (
                  <div
                    key={brand}
                    className="flex items-center justify-between rounded-lg border border-[#E8E2D9] p-3"
                  >
                    <span className="text-sm font-medium">{brand}</span>
                    <button onClick={() => toggleFollow(brand)} className="text-xs text-[#77736C]">
                      Unfollow
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title="Follow brands you love"
                copy="Save makers and brands to find their latest products here."
                action="Discover makers"
                onClick={() => window.location.assign("/maker-stories")}
              />
            )}
          </Card>
        </div>
        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          <Card>
            <div className="flex items-center justify-between">
              <CardTitle helper="A few things you've saved">Saved products</CardTitle>
              <button
                className="text-xs font-medium text-[#77736C] hover:text-[#262626]"
                onClick={() => onNavigate("Wishlist")}
              >
                View wishlist
              </button>
            </div>
            {savedProducts.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {savedProducts.slice(0, 2).map((product) => (
                  <ProductTile key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No saved products yet"
                copy="Tap the heart on a product to keep it close at hand."
                action="Explore products"
                onClick={() => window.location.assign("/marketplace")}
              />
            )}
          </Card>
          <Card>
            <div className="flex items-center justify-between">
              <CardTitle helper="Products you've recently opened">Recently viewed</CardTitle>
              <Link
                to="/marketplace"
                className="text-xs font-medium text-[#77736C] hover:text-[#262626]"
              >
                Browse
              </Link>
            </div>
            {recentlyViewed.length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {recentlyViewed.slice(0, 2).map((product) => (
                  <ProductTile key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="Nothing viewed yet"
                copy="Product pages you visit will be collected here for easy reference."
                action="Explore products"
                onClick={() => window.location.assign("/marketplace")}
              />
            )}
          </Card>
        </div>
        <section className="mt-5">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2 className="text-[15px] font-semibold">Personalized recommendations</h2>
              <p className="mt-1 text-xs text-[#77736C]">
                A few handmade finds from the ORIGIN catalogue.
              </p>
            </div>
            <Link
              to="/marketplace"
              className="text-xs font-medium text-[#77736C] hover:text-[#262626]"
            >
              Browse all
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {catalog.map((product) => (
              <ProductTile key={product.id} product={product} />
            ))}
          </div>
        </section>
      </>
    );
  if (active === "Wishlist")
    return (
      <Card>
        <CardTitle helper="Products you've saved">Saved products</CardTitle>
        {savedProducts.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {savedProducts.map((product) => (
              <ProductTile key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Your wishlist is empty"
            copy="Tap the heart on products that catch your eye, and they'll be saved here."
            action="Explore products"
            onClick={() => window.location.assign("/marketplace")}
          />
        )}
      </Card>
    );
  if (active === "Followed Brands")
    return (
      <Card>
        <CardTitle helper="Makers and stores you keep up with">Followed brands</CardTitle>
        <form
          className="mb-5 flex flex-col gap-2 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            if (!brandToFollow) return;
            toggleFollow(brandToFollow);
            setBrandToFollow("");
          }}
        >
          <select
            value={brandToFollow}
            onChange={(event) => setBrandToFollow(event.currentTarget.value)}
            className="h-10 flex-1 rounded-md border border-[#E8E2D9] bg-white px-3 text-sm"
          >
            <option value="">Choose a catalogue brand to follow</option>
            {catalogBrands
              .filter((brand) => !followed.includes(brand))
              .map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
          </select>
          <Button
            type="submit"
            disabled={!brandToFollow}
            className="rounded-full bg-[#292929] text-white hover:bg-[#202020]"
          >
            Follow brand
          </Button>
        </form>
        {followed.length ? (
          <div className="space-y-2">
            {followed.map((brand) => (
              <div
                key={brand}
                className="flex items-center justify-between rounded-lg border border-[#E8E2D9] p-4"
              >
                <span className="font-medium">{brand}</span>
                <Button variant="outline" size="sm" onClick={() => toggleFollow(brand)}>
                  Unfollow
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="No followed brands yet"
            copy="Discover makers and follow the brands whose work you love."
            action="Discover makers"
            onClick={() => window.location.assign("/maker-stories")}
          />
        )}
      </Card>
    );
  if (active === "Shopping Cart")
    return (
      <Card>
        <CardTitle helper={`${cartCount} item${cartCount === 1 ? "" : "s"} in your cart`}>
          Shopping cart
        </CardTitle>
        {cartCount ? (
          <>
            <div className="space-y-3">
              {Object.entries(cart).map(([id, quantity]) => {
                const product = products.find((item) => item.id === id);
                return (
                  product && (
                    <div
                      key={id}
                      className="flex items-center gap-3 rounded-xl border border-[#E8E2D9] p-3"
                    >
                      <img src={product.image} alt="" className="size-16 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{product.name}</p>
                        <p className="mt-1 text-xs text-[#77736C]">Quantity: {quantity}</p>
                      </div>
                      <p className="text-sm font-semibold">
                        ${(product.priceUsd * quantity).toFixed(2)}
                      </p>
                    </div>
                  )
                );
              })}
            </div>
            <Link
              to="/cart"
              className="mt-5 inline-flex h-10 items-center rounded-full bg-[#292929] px-5 text-sm font-medium text-white"
            >
              Review cart
            </Link>
          </>
        ) : (
          <EmptyState
            title="Your cart is empty"
            copy="Explore the marketplace and add a handmade find to your cart."
            action="Explore products"
            onClick={() => window.location.assign("/marketplace")}
          />
        )}
      </Card>
    );
  if (active === "My Orders" || active === "Wholesale Requests" || active === "Messages")
    return (
      <Card>
        <CardTitle helper="Updates and details for your account">{active}</CardTitle>
        <EmptyState
          title={
            active === "My Orders"
              ? "No orders to track yet"
              : active === "Wholesale Requests"
                ? "No wholesale requests yet"
                : "Your inbox is clear"
          }
          copy={
            active === "My Orders"
              ? "Your order confirmations and tracking updates will appear here."
              : active === "Wholesale Requests"
                ? "Requests for bulk pricing and quotes will appear here."
                : "Messages from the brands and makers you contact will appear here."
          }
          action={active === "My Orders" ? "Browse products" : undefined}
          onClick={() => window.location.assign("/marketplace")}
        />
      </Card>
    );
  if (active === "Addresses" || active === "Account Settings")
    return <ProfilePanel account={account} />;
  if (active === "Payment Methods")
    return (
      <Card>
        <CardTitle helper="Payment details are not stored by this demo account">
          Payment methods
        </CardTitle>
        <EmptyState
          title="No payment methods saved"
          copy="Payment options will appear when secure checkout is connected."
        />
      </Card>
    );
  if (active === "Help & Support")
    return (
      <Card>
        <CardTitle helper="Guidance for using ORIGIN">Help & support</CardTitle>
        <EmptyState
          title="Visit the ORIGIN help center"
          copy="Find marketplace information and answers to common questions."
          action="Open help center"
          onClick={() => window.location.assign("/help")}
        />
      </Card>
    );
  return (
    <Card>
      <CardTitle>{active}</CardTitle>
      <EmptyState title="Nothing to show yet" copy="Your account activity will appear here." />
    </Card>
  );
}

function ProfilePanel({
  account,
}: {
  account: NonNullable<ReturnType<typeof useAccount>["account"]>;
}) {
  const { updateProfile } = useAccount();
  const [name, setName] = useState(account.displayName);
  const [address, setAddress] = useState(account.address ?? "");
  return (
    <Card className="max-w-2xl">
      <CardTitle helper="Update the details saved to this browser">Account profile</CardTitle>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          updateProfile({ displayName: name, address });
          toast.success("Profile updated.");
        }}
        className="space-y-4"
      >
        <label className="block text-sm font-medium">
          Full name
          <Input
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
            className="mt-1 font-normal"
          />
        </label>
        <label className="block text-sm font-medium">
          Email address
          <Input value={account.email} disabled className="mt-1 font-normal" />
        </label>
        <label className="block text-sm font-medium">
          Country
          <Input value={account.country} disabled className="mt-1 font-normal" />
        </label>
        <label className="block text-sm font-medium">
          Delivery address
          <textarea
            value={address}
            onChange={(event) => setAddress(event.currentTarget.value)}
            rows={3}
            className="mt-1 w-full rounded-md border border-[#E8E2D9] px-3 py-2 text-sm font-normal"
          />
        </label>
        <Button className="rounded-full bg-[#292929] text-white hover:bg-[#202020]">
          Save changes
        </Button>
      </form>
    </Card>
  );
}

function ProductTile({ product }: { product: (typeof products)[number] }) {
  const { wishlist, toggleWishlist } = useShop();
  const saved = wishlist.includes(product.id);
  return (
    <article className="overflow-hidden rounded-xl border border-[#E8E2D9] bg-white">
      <Link to="/products/$productId" params={{ productId: product.id }} className="block">
        <img src={product.image} alt={product.name} className="aspect-[4/3] w-full object-cover" />
        <div className="p-3.5">
          <p className="line-clamp-1 text-sm font-medium">{product.name}</p>
          <p className="mt-1 text-xs text-[#77736C]">{product.merchant}</p>
          <p className="mt-2 text-sm font-semibold">${product.priceUsd.toFixed(2)}</p>
        </div>
      </Link>
      <button
        onClick={() => toggleWishlist(product.id)}
        aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name}`}
        className="mx-3.5 mb-3 flex items-center gap-1.5 text-xs font-medium text-[#77736C] hover:text-[#B89552]"
      >
        <Heart className={cn("size-4", saved && "fill-[#B89552] text-[#B89552]")} />
        {saved ? "Saved" : "Save item"}
      </button>
    </article>
  );
}
