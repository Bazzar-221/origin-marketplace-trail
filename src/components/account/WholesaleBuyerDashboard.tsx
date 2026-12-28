import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Boxes,
  Building2,
  Compass,
  FileText,
  Heart,
  LayoutDashboard,
  LogOut,
  Mail,
  MapPin,
  Search,
  Settings,
  Store,
} from "lucide-react";

import { Logo } from "@/components/site/Logo";
import { useAccount } from "@/lib/account-context";
import { cn } from "@/lib/utils";
import { VerificationNotice } from "@/components/account/VerificationNotice";
import { ProfileImageUpload } from "@/components/upload/ProfileImageUpload";

type DashboardView = "overview" | "saved" | "messages" | "settings";

const dashboardLinks = [
  { label: "Wholesale Overview", icon: LayoutDashboard, view: "overview" as const },
  { label: "Discover Products", icon: Search, href: "/marketplace" as const },
  { label: "Discover Brands", icon: Store, href: "/brands" as const },
  { label: "Find Suppliers", icon: Compass, href: "/wholesale" as const, hash: "supplier-title" as const },
  { label: "Bulk Orders", icon: Boxes, href: "/wholesale" as const, hash: "wholesale-catalog" as const },
  {
    label: "Requests for Quotations",
    icon: FileText,
    href: "/wholesale" as const,
    hash: "wholesale-catalog" as const,
  },
  { label: "Saved Suppliers", icon: Heart, view: "saved" as const },
  { label: "Messages", icon: Mail, view: "messages" as const },
  { label: "Account Settings", icon: Settings, view: "settings" as const },
];

export function WholesaleBuyerDashboard() {
  const navigate = useNavigate();
  const { account, ready, signOut } = useAccount();
  const [view, setView] = useState<DashboardView>("overview");

  useEffect(() => {
    if (!ready) return;
    if (!account) void navigate({ to: "/account", replace: true });
    else if (account.role !== "wholesale-buyer")
      void navigate({
        to:
          account.role === "seller"
            ? account.sellerCategory
              ? "/dashboard/seller"
              : "/seller/onboarding"
            : "/dashboard/buyer",
        replace: true,
      });
  }, [account, navigate, ready]);

  if (!ready || !account || account.role !== "wholesale-buyer") {
    return (
      <div className="grid min-h-screen place-items-center bg-[#F8F5EF] text-sm text-[#77736C]">
        Loading your wholesale workspace…
      </div>
    );
  }

  const profile = account.wholesaleProfile;
  const activeTitle = dashboardLinks.find((item) => "view" in item && item.view === view)?.label;

  return (
    <div className="min-h-screen bg-[#F8F5EF] text-[#252321] lg:flex">
      <aside className="bg-[#252321] text-white lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-72 lg:flex-col">
        <div className="flex h-16 items-center border-b border-white/10 px-5 [&_*]:!text-[#F8F5EF]">
          <Link to="/" aria-label="ORIGIN home">
            <Logo inverted />
          </Link>
        </div>
        <p className="px-5 pt-6 pb-2 text-[10px] font-semibold tracking-[0.18em] text-white/40 uppercase">
          Wholesale workspace
        </p>
        <nav
          aria-label="Wholesale buyer dashboard"
          className="flex gap-1 overflow-x-auto px-3 pb-4 lg:block lg:flex-1 lg:overflow-y-auto"
        >
          {dashboardLinks.map((item) => {
            const Icon = item.icon;
            const selected = "view" in item && item.view === view;
            const className = cn(
              "flex min-h-10 shrink-0 items-center gap-3 rounded-lg px-3 text-left text-xs font-medium transition-colors sm:text-sm lg:mb-1 lg:w-full",
              selected
                ? "bg-white/10 text-white"
                : "text-white/65 hover:bg-white/5 hover:text-white",
            );

            return "href" in item ? (
              <Link
                key={item.label}
                to={item.href}
                {...("hash" in item && item.hash ? { hash: item.hash } : {})}
                className={className}
              >
                <Icon className="size-4" aria-hidden="true" /> {item.label}
              </Link>
            ) : (
              <button
                key={item.label}
                type="button"
                onClick={() => setView(item.view)}
                className={className}
              >
                <Icon className="size-4" aria-hidden="true" /> {item.label}
              </button>
            );
          })}
        </nav>
        <div className="hidden border-t border-white/10 p-4 lg:block">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[#C99A3B] font-semibold text-[#252321]">
              {account.avatarUrl ? <img src={account.avatarUrl} alt="" className="size-full object-cover" /> : account.displayName.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0"><span className="block truncate text-sm font-medium">{account.displayName}</span><span className="mt-1 block truncate text-xs text-white/50">{account.businessName}</span></span>
          </div>
          <button
            type="button"
            onClick={() => {
              signOut();
              void navigate({ to: "/", replace: true });
            }}
            className="mt-4 inline-flex min-h-9 items-center gap-2 text-xs text-white/70 hover:text-white"
          >
            <LogOut className="size-4" aria-hidden="true" /> Sign Out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-5 sm:p-8 lg:ml-72 lg:p-10">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-black/10 pb-6">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-[#C99A3B] uppercase">
              ORIGIN wholesale
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">
              {activeTitle ?? "Wholesale Buyer Dashboard"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {account.businessName} · {account.country}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              signOut();
              void navigate({ to: "/", replace: true });
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border border-black/10 bg-white px-4 text-sm font-medium hover:border-[#C99A3B]"
          >
            <LogOut className="size-4" aria-hidden="true" /> Sign Out
          </button>
        </header>
        <div className="mt-6"><VerificationNotice /></div>

        {view === "overview" && (
          <>
            <section className="mt-7 rounded-2xl bg-white p-5 shadow-sm sm:p-7">
              <p className="text-sm text-muted-foreground">Welcome back, {account.displayName}.</p>
              <h2 className="mt-1 font-display text-2xl font-semibold">Source with confidence.</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                Browse the current catalog, discover suppliers, and review the wholesale workflow.
                Orders, quotes, and supplier messaging are preview features and are not submitted to
                a live service.
              </p>
            </section>
            <section
              aria-label="Wholesale buyer tools"
              className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
            >
              {[
                {
                  title: "Discover Products",
                  note: "Browse products and categories.",
                  to: "/marketplace",
                  icon: Search,
                },
                {
                  title: "Discover Brands",
                  note: "Explore independent marketplace listings.",
                  to: "/brands",
                  icon: Store,
                },
                {
                  title: "Find Suppliers",
                  note: "Review supplier and maker profiles.",
                  to: "/wholesale#supplier-title",
                  icon: Compass,
                },
                {
                  title: "Bulk Orders",
                  note: "Review products available for sourcing.",
                  to: "/wholesale#wholesale-catalog",
                  icon: Boxes,
                },
                {
                  title: "Requests for Quotations",
                  note: "See the wholesale catalog workflow.",
                  to: "/wholesale#wholesale-catalog",
                  icon: FileText,
                },
              ].map(({ title, note, to, icon: Icon }) => (
                <Link
                  key={title}
                  to={to}
                  className="group rounded-2xl bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-card"
                >
                  <Icon className="size-5 text-[#C99A3B]" aria-hidden="true" />
                  <h3 className="mt-4 font-display text-xl font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{note}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                    Open{" "}
                    <ArrowRight
                      className="size-4 transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              ))}
            </section>
            <p className="mt-5 text-xs leading-5 text-muted-foreground">
              Your business profile is stored in your ORIGIN account. Registration does not verify
              your business; check the verification status above before using restricted B2B features.
            </p>
          </>
        )}

        {view === "saved" && (
          <EmptyWorkspace
            title="Saved Suppliers"
            copy="Saved supplier lists will be available when wholesale accounts and supplier relationships are connected to a live service."
          />
        )}
        {view === "messages" && (
          <EmptyWorkspace
            title="Messages"
            copy="Supplier messaging is not connected yet. No messages are sent or received in this preview."
          />
        )}
        {view === "settings" && (
          <section className="mt-7 max-w-3xl space-y-5">
            <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
              <h2 className="font-display text-2xl font-semibold">Profile picture</h2>
              <p className="mt-1 mb-4 text-sm text-muted-foreground">JPEG, PNG, or WebP up to 5 MB.</p>
              <ProfileImageUpload src={account.avatarUrl} name={account.displayName} size="lg" />
            </div>
            <div className="rounded-2xl bg-white p-5 shadow-sm sm:p-7">
            <h2 className="font-display text-2xl font-semibold">Business Account</h2>
            <dl className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <AccountDetail label="Contact" value={account.displayName} />
              <AccountDetail label="Business" value={account.businessName ?? "Not provided"} />
              <AccountDetail label="Business email" value={account.email} />
              <AccountDetail label="Phone" value={account.phone ?? "Not provided"} />
              <AccountDetail label="Country" value={account.country} />
              <AccountDetail
                label="Business type"
                value={profile?.businessType ?? "Not provided"}
              />
              <AccountDetail label="City" value={profile?.city ?? "Not provided"} />
              <AccountDetail label="State / Region" value={profile?.region ?? "Not provided"} />
            </dl>
            {profile?.productCategories.length ? (
              <p className="mt-5 border-t border-black/10 pt-4 text-sm">
                Interested categories: {profile.productCategories.join(", ")}
              </p>
            ) : null}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function EmptyWorkspace({ title, copy }: { title: string; copy: string }) {
  return (
    <section className="mt-7 grid min-h-64 max-w-3xl place-items-center rounded-2xl bg-white p-8 text-center shadow-sm">
      <div>
        <Building2 className="mx-auto size-8 text-[#C99A3B]" aria-hidden="true" />
        <h2 className="mt-3 font-display text-2xl font-semibold">{title}</h2>
        <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">{copy}</p>
      </div>
    </section>
  );
}

function AccountDetail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-1 flex items-center gap-2 text-sm font-medium">
        {label === "Country" && <MapPin className="size-3.5 text-[#C99A3B]" aria-hidden="true" />}
        {value}
      </dd>
    </div>
  );
}
