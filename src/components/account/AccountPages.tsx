import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Apple,
  Building2,
  Check,
  Eye,
  EyeOff,
  Hammer,
  Store,
  UsersRound,
} from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";

import mesobImg from "@/assets/mesob-basket.jpg.asset.json";
import weaverImg from "@/assets/maker-weaver.jpg.asset.json";
import { Logo } from "@/components/site/Logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { useAccount, type BusinessType, type SellerCategory } from "@/lib/account-context";
import { apiRequest } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { ProfileImageUpload } from "@/components/upload/ProfileImageUpload";

const countries = [
  "Ethiopia",
  "United States",
  "United Kingdom",
  "Canada",
  "Germany",
  "France",
  "United Arab Emirates",
  "Kenya",
  "South Africa",
  "Other",
];

const buyerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
  country: z.string().min(1, "Choose your country."),
  phone: z.string().trim().max(30, "Phone number is too long."),
  buyerType: z.enum(["individual", "business"]),
  terms: z
    .boolean()
    .refine((accepted) => accepted, "Accept the Terms of Service and Privacy Policy."),
});

const sellerSchema = z.object({
  businessName: z.string().trim().min(2, "Enter your business or brand name."),
  email: z.string().trim().email("Enter a valid business email."),
  password: z.string().min(8, "Use at least 8 characters."),
  country: z.string().min(1, "Choose your country."),
  businessType: z.enum(["brand", "manufacturer", "artisan", "cooperative", "enterprise"]),
  terms: z
    .boolean()
    .refine((accepted) => accepted, "Accept the Terms of Service and Privacy Policy."),
});

const onboardingSchema = z.object({
  category: z.enum([
    "independent-brand",
    "manufacturer-producer",
    "artisan-creator",
    "cooperative-collective",
    "enterprise-partner",
  ]),
  businessName: z.string().trim().min(2, "Enter your business or brand name."),
  businessType: z.enum(["brand", "manufacturer", "artisan", "cooperative", "enterprise"]),
  country: z.string().min(1, "Choose your country."),
  storeDescription: z.string().trim().min(20, "Tell buyers a little more about your store."),
  storeUrl: z.string().trim().max(80, "Use a store address under 80 characters.").refine(
    (value) => !value || /^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(value),
    "Use letters, numbers, and hyphens only; do not include origin.market/.",
  ),
});

type BuyerValues = z.infer<typeof buyerSchema>;
type SellerValues = z.infer<typeof sellerSchema>;
type OnboardingValues = z.infer<typeof onboardingSchema>;
interface FieldErrors {
  [key: string]: string | undefined;
  name?: string;
  email?: string;
  password?: string;
  country?: string;
  phone?: string;
  buyerType?: string;
  terms?: string;
  businessName?: string;
  businessType?: string;
  category?: string;
  storeDescription?: string;
  storeUrl?: string;
  form?: string;
}

function AccountFrame({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="container-page py-8 sm:py-12 lg:py-16">
      <div className={cn("mx-auto", wide ? "max-w-6xl" : "max-w-2xl")}>
        <div className="mb-8 flex justify-center">
          <Link
            to="/"
            aria-label="ORIGIN home"
            className="rounded focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Logo />
          </Link>
        </div>
        {children}
      </div>
    </div>
  );
}

function AccountHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle: string;
}) {
  return (
    <header className="mb-8 text-center">
      {eyebrow && (
        <p className="text-xs font-semibold tracking-[0.18em] text-gold uppercase">{eyebrow}</p>
      )}
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
        {title}
      </h1>
      <p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
        {subtitle}
      </p>
    </header>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function PasswordField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <Field id="password" label="Password" error={error}>
      <div className="relative">
        <Input
          id="password"
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          autoComplete="new-password"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "password-error" : undefined}
          className="pr-11"
        />
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible((current) => !current)}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </Field>
  );
}

function CountryField({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
}) {
  return (
    <Field id="country" label="Country" error={error}>
      <select
        id="country"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "country-error" : undefined}
        className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
      >
        <option value="">Select country</option>
        {countries.map((country) => (
          <option key={country} value={country}>
            {country}
          </option>
        ))}
      </select>
    </Field>
  );
}

function TermsField({
  checked,
  onChange,
  error,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string | undefined;
}) {
  return (
    <div>
      <div className="flex items-start gap-2.5">
        <Checkbox
          id="terms"
          checked={checked}
          onCheckedChange={(value) => onChange(value === true)}
        />
        <label htmlFor="terms" className="text-xs leading-5 text-muted-foreground">
          I agree to the{" "}
          <Link to="/help" hash="policy-status" className="font-semibold text-primary underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link to="/help" hash="policy-status" className="font-semibold text-primary underline">
            Privacy Policy
          </Link>
          .
        </label>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function OAuthOptions({ onUnavailable }: { onUnavailable: (provider: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Button
        type="button"
        variant="outline"
        className="h-10 bg-card"
        onClick={() => onUnavailable("Google")}
      >
        <span aria-hidden="true" className="font-bold text-base">
          G
        </span>{" "}
        Google
      </Button>
      <Button
        type="button"
        variant="outline"
        className="h-10 bg-card"
        onClick={() => onUnavailable("Apple")}
      >
        <Apple className="size-4" aria-hidden="true" /> Apple
      </Button>
    </div>
  );
}

function AuthDivider({ children = "or continue with email" }: { children?: string }) {
  return (
    <div className="relative py-1 text-center text-xs text-muted-foreground">
      <span className="absolute inset-x-0 top-1/2 border-t border-border" />
      <span className="relative bg-card px-3">{children}</span>
    </div>
  );
}

function OAuthNotice() {
  return (
    <div className="space-y-1 text-center text-xs leading-5 text-muted-foreground">
      <p>Google and Apple sign-in will be available when ORIGIN connects an OAuth provider.</p>
      <p>Email accounts are verified and stored by the ORIGIN marketplace service.</p>
    </div>
  );
}

function errorsFrom(result: z.ZodSafeParseError<unknown>): FieldErrors {
  const next: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!next[key]) next[key] = issue.message;
  }
  return next;
}

export function JoinPage() {
  return (
    <AccountFrame wide>
      <AccountHeading
        title="Join ORIGIN"
        subtitle="A global marketplace connecting independent brands with buyers worldwide."
      />
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <AccountChoiceCard
          image={mesobImg.url}
          imageAlt="Handcrafted Ethiopian basket and homeware"
          icon={<UsersRound className="size-5" />}
          title="I'm a Buyer."
          description="Discover brands, purchase products, and request wholesale quotations."
          href="/register/buyer"
          cta="Continue with Buyer Account"
        />
        <AccountChoiceCard
          image={weaverImg.url}
          imageAlt="Ethiopian artisan weaving traditional textiles"
          icon={<Store className="size-5" />}
          title="I'm a Seller."
          description="Register your brand, showcase products, and reach global buyers."
          href="/register/seller"
          cta="Continue with Seller Account"
        />
        <AccountChoiceCard
          image={mesobImg.url}
          imageAlt="Handcrafted products available for wholesale sourcing"
          icon={<Building2 className="size-5" />}
          title="I'm a Wholesale Buyer."
          description="Create a business account to discover suppliers and source products in bulk."
          href="/register/wholesale"
          cta="Create Wholesale Account"
        />
      </div>
      <div className="mt-8 rounded-xl border border-border bg-card px-5 py-4 text-center shadow-sm">
        <p className="text-xs font-semibold tracking-[0.16em] text-muted-foreground uppercase">
          A trusted marketplace network
        </p>
        <p className="mt-2 text-sm text-foreground">
          Independent brands <span className="mx-2 text-gold">·</span> Ethiopian makers{" "}
          <span className="mx-2 text-gold">·</span> Buyers worldwide
        </p>
      </div>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to="/account" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </AccountFrame>
  );
}

function AccountChoiceCard({
  image,
  imageAlt,
  icon,
  title,
  description,
  href,
  cta,
}: {
  image: string;
  imageAlt: string;
  icon: ReactNode;
  title: string;
  description: string;
  href: "/register/buyer" | "/register/seller" | "/register/wholesale";
  cta: string;
}) {
  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      <div className="relative aspect-[16/8] overflow-hidden bg-cream">
        <img
          src={image}
          alt={imageAlt}
          width={1200}
          height={600}
          className="size-full object-cover"
        />
      </div>
      <div className="p-5 sm:p-6">
        <div className="flex size-10 items-center justify-center rounded-full bg-gold-soft text-gold-foreground">
          {icon}
        </div>
        <h2 className="mt-4 font-display text-2xl font-semibold">{title}</h2>
        <p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">{description}</p>
        <Link
          to={href}
          className={buttonVariants({
            variant: "default",
            className: "mt-5 h-11 w-full rounded-full bg-[#292929] text-white hover:bg-[#202020]",
          })}
        >
          {cta}
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export function BuyerRegistrationPage() {
  const navigate = useNavigate();
  const { register } = useAccount();
  const [values, setValues] = useState<BuyerValues>({
    name: "",
    email: "",
    password: "",
    country: "",
    phone: "",
    buyerType: "individual",
    terms: false,
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  function update<K extends keyof BuyerValues>(key: K, value: BuyerValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = buyerSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(errorsFrom(parsed));
      return;
    }
    setSubmitting(true);
    try {
      const result = await register({
        role: "buyer",
        email: values.email,
        displayName: values.name,
        country: values.country,
        ...(values.phone ? { phone: values.phone } : {}),
        buyerType: values.buyerType,
        password: values.password,
      });
      toast.success(result.verificationEmailSent ? "Account created. A verification email was accepted for delivery." : "Account created. You can verify your email from your dashboard.");
      await navigate({ to: "/dashboard/buyer", replace: true });
    } catch (error) {
      setErrors({
        form: error instanceof Error ? error.message : "We couldn't create your account.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RegistrationFrame
      eyebrow="Buyer account"
      title="Create your buyer account"
      subtitle="Discover independent brands and keep your marketplace activity in one place."
    >
      <div
        className="mb-5 grid grid-cols-2 rounded-lg bg-secondary p-1"
        role="radiogroup"
        aria-label="Buyer account type"
      >
        {(["individual", "business"] as const).map((type) => (
          <button
            key={type}
            type="button"
            role="radio"
            aria-checked={values.buyerType === type}
            onClick={() => update("buyerType", type)}
            className={cn(
              "h-9 rounded-md px-3 text-sm font-medium capitalize transition-colors",
              values.buyerType === type
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {type === "individual" ? "Individual Buyer" : "Business Buyer"}
          </button>
        ))}
      </div>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field id="name" label="Full name" error={errors.name}>
          <Input
            id="name"
            value={values.name}
            onChange={(event) => update("name", event.currentTarget.value)}
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
          />
        </Field>
        <Field id="email" label="Email address" error={errors.email}>
          <Input
            id="email"
            type="email"
            value={values.email}
            onChange={(event) => update("email", event.currentTarget.value)}
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
          />
        </Field>
        <PasswordField
          value={values.password}
          onChange={(value) => update("password", value)}
          error={errors.password}
        />
        <CountryField
          value={values.country}
          onChange={(value) => update("country", value)}
          error={errors.country}
        />
        <Field id="phone" label="Phone number (optional)" error={errors.phone}>
          <Input
            id="phone"
            type="tel"
            value={values.phone}
            onChange={(event) => update("phone", event.currentTarget.value)}
            autoComplete="tel"
          />
        </Field>
        <TermsField
          checked={values.terms}
          onChange={(checked) => update("terms", checked)}
          error={errors.terms}
        />
        {errors.form && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {errors.form}
          </p>
        )}
        <Button
          type="submit"
          disabled={submitting}
          className="h-11 w-full rounded-full bg-[#292929] text-white hover:bg-[#202020]"
        >
          {submitting ? "Creating account…" : "Create Account"}
        </Button>
      </form>
      <AuthDivider />
      <OAuthOptions
        onUnavailable={(provider) => toast.info(`${provider} sign-in is not configured yet.`)}
      />
      <OAuthNotice />
      <p className="mt-5 text-center text-sm text-muted-foreground">
        Existing account?{" "}
        <Link to="/account" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </RegistrationFrame>
  );
}

export function SellerRegistrationPage() {
  const navigate = useNavigate();
  const { register } = useAccount();
  const [values, setValues] = useState<SellerValues>({
    businessName: "",
    email: "",
    password: "",
    country: "",
    businessType: "brand",
    terms: false,
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  function update<K extends keyof SellerValues>(key: K, value: SellerValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = sellerSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(errorsFrom(parsed));
      return;
    }
    setSubmitting(true);
    try {
      const result = await register({
        role: "seller",
        email: values.email,
        displayName: values.businessName,
        businessName: values.businessName,
        country: values.country,
        businessType: values.businessType,
        password: values.password,
      });
      toast.success(result.verificationEmailSent ? "Seller account created. A verification email was accepted for delivery." : "Seller account created. You can verify your email from your dashboard.");
      await navigate({ to: "/dashboard/seller", replace: true });
    } catch (error) {
      setErrors({
        form: error instanceof Error ? error.message : "We couldn't create your account.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RegistrationFrame
      eyebrow="Seller account"
      title="Bring your brand to ORIGIN"
      subtitle="Create a seller account, then tell buyers what makes your business distinct."
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field id="businessName" label="Business / brand name" error={errors.businessName}>
          <Input
            id="businessName"
            value={values.businessName}
            onChange={(event) => update("businessName", event.currentTarget.value)}
            autoComplete="organization"
            aria-invalid={Boolean(errors.businessName)}
          />
        </Field>
        <Field id="email" label="Business email" error={errors.email}>
          <Input
            id="email"
            type="email"
            value={values.email}
            onChange={(event) => update("email", event.currentTarget.value)}
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
          />
        </Field>
        <PasswordField
          value={values.password}
          onChange={(value) => update("password", value)}
          error={errors.password}
        />
        <CountryField
          value={values.country}
          onChange={(value) => update("country", value)}
          error={errors.country}
        />
        <Field id="businessType" label="Business type" error={errors.businessType}>
          <select
            id="businessType"
            value={values.businessType}
            onChange={(event) => update("businessType", event.currentTarget.value as BusinessType)}
            className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            <option value="brand">Independent brand</option>
            <option value="manufacturer">Manufacturer / producer</option>
            <option value="artisan">Artisan / creator</option>
            <option value="cooperative">Cooperative / collective</option>
            <option value="enterprise">Enterprise partner</option>
          </select>
        </Field>
        <TermsField
          checked={values.terms}
          onChange={(checked) => update("terms", checked)}
          error={errors.terms}
        />
        {errors.form && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {errors.form}
          </p>
        )}
        <Button
          type="submit"
          disabled={submitting}
          className="h-11 w-full rounded-full bg-[#292929] text-white hover:bg-[#202020]"
        >
          {submitting ? "Creating account…" : "Create Seller Account"}
        </Button>
      </form>
      <AuthDivider />
      <OAuthOptions
        onUnavailable={(provider) => toast.info(`${provider} sign-in is not configured yet.`)}
      />
      <OAuthNotice />
      <p className="mt-5 text-center text-sm text-muted-foreground">
        Already registered?{" "}
        <Link to="/account" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </RegistrationFrame>
  );
}

function RegistrationFrame({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <AccountFrame>
      <div className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-8">
        <AccountHeading eyebrow={eyebrow} title={title} subtitle={subtitle} />
        {children}
      </div>
    </AccountFrame>
  );
}

export function SignInPage() {
  const navigate = useNavigate();
  const { account, ready, signIn } = useAccount();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotMessage, setForgotMessage] = useState("");

  useEffect(() => {
    if (!ready || !account) return;
    if (account.role === "seller" && !account.sellerCategory)
      void navigate({ to: "/seller/onboarding", replace: true });
    else if (account.role === "seller") void navigate({ to: "/dashboard/seller", replace: true });
    else if (account.role === "wholesale-buyer")
      void navigate({ to: "/dashboard/wholesale", replace: true });
    else void navigate({ to: "/dashboard/buyer", replace: true });
  }, [account, ready, navigate]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = z
      .object({
        email: z.string().trim().email("Enter a valid email address."),
        password: z.string().min(1, "Enter your password."),
      })
      .safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check your details.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const profile = await signIn(email, password);
      if (profile.role === "seller" && !profile.sellerCategory)
        await navigate({ to: "/seller/onboarding" });
      else if (profile.role === "seller") await navigate({ to: "/dashboard/seller" });
      else if (profile.role === "wholesale-buyer") await navigate({ to: "/dashboard/wholesale" });
      else await navigate({ to: "/dashboard/buyer" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't sign you in.");
    } finally {
      setSubmitting(false);
    }
  }

  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedEmail = z.string().trim().email("Enter a valid email address.").safeParse(email);
    if (!parsedEmail.success) {
      setError(parsedEmail.error.issues[0]?.message ?? "Enter a valid email address.");
      return;
    }
    setError("");
    setForgotMessage("");
    setSubmitting(true);
    try {
      await apiRequest("/auth/forgot-password", { method: "POST", body: JSON.stringify({ email: parsedEmail.data }) });
      setForgotMessage("If an account matches that email, check your inbox for reset instructions if delivery is available.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We couldn't request a password reset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <RegistrationFrame
      eyebrow="Welcome back"
      title="Sign in to ORIGIN"
      subtitle="Pick up where you left off with your orders, saved products, and store."
    >
      {forgotMode ? <form onSubmit={(event) => void requestPasswordReset(event)} noValidate className="space-y-4">
        <p className="text-sm text-muted-foreground">Enter the email address for your ORIGIN account. If it exists, reset instructions will be sent when delivery is available.</p>
        <Field id="reset-email" label="Email address"><Input id="reset-email" type="email" value={email} onChange={(event) => setEmail(event.currentTarget.value)} autoComplete="email" /></Field>
        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
        {forgotMessage && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{forgotMessage}</p>}
        <Button type="submit" disabled={submitting} className="h-11 w-full rounded-full bg-[#292929] text-white hover:bg-[#202020]">{submitting ? "Requesting…" : "Send reset instructions"}</Button>
        <button type="button" onClick={() => { setForgotMode(false); setError(""); setForgotMessage(""); }} className="w-full text-center text-sm font-medium text-primary hover:underline">Back to sign in</button>
      </form> : <form onSubmit={submit} noValidate className="space-y-4">
        <Field id="email" label="Email address">
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.currentTarget.value)}
            autoComplete="email"
          />
        </Field>
        <div className="flex justify-end"><button type="button" onClick={() => { setForgotMode(true); setError(""); setForgotMessage(""); }} className="text-xs font-medium text-primary hover:underline">Forgot password?</button></div>
        <PasswordField value={password} onChange={setPassword} />
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <Button
          type="submit"
          disabled={submitting}
          className="h-11 w-full rounded-full bg-[#292929] text-white hover:bg-[#202020]"
        >
          {submitting ? "Signing in…" : "Sign In"}
        </Button>
      </form>}
      <AuthDivider />
      <OAuthOptions
        onUnavailable={(provider) => toast.info(`${provider} sign-in is not configured yet.`)}
      />
      <OAuthNotice />
      <p className="mt-5 text-center text-sm text-muted-foreground">
        New to ORIGIN?{" "}
        <Link to="/join" className="font-semibold text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </RegistrationFrame>
  );
}

export function VerifyEmailPage() {
  const verificationStarted = useRef(false);
  const [status, setStatus] = useState<"verifying" | "verified" | "error">("verifying");
  const [message, setMessage] = useState("Checking your verification link…");
  const [signInRequired, setSignInRequired] = useState(false);
  const [administratorVerification, setAdministratorVerification] = useState(false);
  useEffect(() => {
    if (verificationStarted.current) return;
    verificationStarted.current = true;
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setStatus("error");
      setMessage("This verification link is missing its token.");
      return;
    }
    apiRequest<{ accessToken?: string; refreshToken?: string; signInRequired?: boolean; administrator?: boolean }>("/auth/verify-email", {
      method: "POST", body: JSON.stringify({ token }),
    }).then((result) => {
      if (result.accessToken && result.refreshToken) {
        sessionStorage.setItem("access_token", result.accessToken);
        sessionStorage.setItem("refresh_token", result.refreshToken);
      }
      if (result.signInRequired) {
        setSignInRequired(true);
        setAdministratorVerification(Boolean(result.administrator));
        setStatus("verified");
        setMessage("Your email is verified. Sign in with your password and administrator MFA code to continue.");
        return;
      }
      setStatus("verified");
      setMessage("Your email is verified. Opening your account…");
      window.setTimeout(() => window.location.assign("/account"), 800);
    }).catch((error: unknown) => {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "This verification link is invalid or expired.");
    });
  }, []);
  return <RegistrationFrame eyebrow="Email verification" title={status === "verified" ? "Email verified" : status === "error" ? "Verification failed" : "Verifying email"} subtitle={message}>
    {administratorVerification && <a href="/admin/login" className="mt-4 block text-center text-sm font-semibold text-primary underline">Continue to administrator sign in</a>}
    {status === "error" && <Link to="/account" className="mt-4 block text-center text-sm font-semibold text-primary underline">Return to sign in</Link>}
    {signInRequired && !administratorVerification && <Link to="/account" className="mt-4 block text-center text-sm font-semibold text-primary underline">Return to sign in</Link>}
  </RegistrationFrame>;
}

const sellerCategories: { id: SellerCategory; title: string; note: string; icon: ReactNode }[] = [
  {
    id: "independent-brand",
    title: "Independent Brand",
    note: "A product-led brand building a distinctive collection.",
    icon: <Store />,
  },
  {
    id: "manufacturer-producer",
    title: "Manufacturer / Producer",
    note: "A business making or sourcing its own goods.",
    icon: <Building2 />,
  },
  {
    id: "artisan-creator",
    title: "Artisan / Creator",
    note: "An independent maker sharing original work.",
    icon: <Hammer />,
  },
  {
    id: "cooperative-collective",
    title: "Cooperative / Collective",
    note: "A group of makers working together.",
    icon: <UsersRound />,
  },
  {
    id: "enterprise-partner",
    title: "Enterprise Partner",
    note: "A larger organization with a broad catalogue.",
    icon: <Building2 />,
  },
];

const businessTypeByCategory: Record<SellerCategory, BusinessType> = {
  "independent-brand": "brand",
  "manufacturer-producer": "manufacturer",
  "artisan-creator": "artisan",
  "cooperative-collective": "cooperative",
  "enterprise-partner": "enterprise",
};
const categoryByBusinessType: Record<BusinessType, SellerCategory> = {
  brand: "independent-brand",
  manufacturer: "manufacturer-producer",
  artisan: "artisan-creator",
  cooperative: "cooperative-collective",
  enterprise: "enterprise-partner",
};

export function SellerOnboardingPage() {
  const navigate = useNavigate();
  const { account, ready, updateProfile } = useAccount();
  const [values, setValues] = useState<OnboardingValues>({
    category: account?.sellerCategory ?? "independent-brand",
    businessName: account?.businessName ?? account?.displayName ?? "",
    businessType: account?.businessType ?? "brand",
    country: account?.country ?? "",
    storeDescription: account?.storeDescription ?? "",
    storeUrl: account?.storeUrl ?? "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (!account) {
      window.location.replace("/account");
      return;
    }
    if (account.role !== "seller") {
      window.location.replace(
        account.role === "wholesale-buyer" ? "/dashboard/wholesale" : "/dashboard/buyer",
      );
      return;
    }
    setValues({
      category: account.sellerCategory ?? "independent-brand",
      businessName: account.businessName ?? account.displayName,
      businessType: account.businessType ?? "brand",
      country: account.country,
      storeDescription: account.storeDescription ?? "",
      storeUrl: account.storeUrl ?? "",
    });
  }, [account, ready]);

  if (!ready || !account || account.role !== "seller") {
    return (
      <div className="container-page py-20 text-center text-sm text-muted-foreground">
        Loading your seller setup…
      </div>
    );
  }

  function update<K extends keyof OnboardingValues>(key: K, value: OnboardingValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      const { [key]: _fieldError, form: _formError, ...remaining } = current;
      return remaining;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = onboardingSchema.safeParse(values);
    if (!parsed.success) {
      setErrors(errorsFrom(parsed));
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        sellerCategory: values.category,
        businessName: values.businessName.trim(),
        displayName: values.businessName.trim(),
        businessType: values.businessType,
        country: values.country.trim(),
        storeDescription: values.storeDescription.trim(),
        storeUrl: values.storeUrl.trim().toLowerCase(),
      });
      toast.success("Brand profile saved.");
      await navigate({ to: "/dashboard/seller", replace: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not save your brand profile. Try again.";
      setErrors((current) => ({ ...current, form: message }));
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AccountFrame wide>
      <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-card p-5 shadow-card sm:p-8">
        <AccountHeading
          eyebrow="Seller onboarding"
          title="Tell us about your business"
          subtitle="Help buyers understand what you make and the story behind your store."
        />
        <div className="mb-6 flex flex-col items-center rounded-xl border border-border bg-secondary/30 p-5">
          <p className="mb-3 text-sm font-semibold">Brand profile picture</p>
          <ProfileImageUpload src={account.avatarUrl} name={account.displayName} size="lg" />
        </div>
        <form onSubmit={submit} noValidate className="space-y-6">
          <fieldset>
            <legend className="mb-3 text-sm font-semibold">
              Which best describes your business?
            </legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {sellerCategories.map((category) => (
                <label
                  key={category.id}
                  className={cn(
                    "flex cursor-pointer gap-3 rounded-xl border p-4 transition-colors",
                    values.category === category.id
                      ? "border-[#B89552] bg-[#B89552]/10"
                      : "border-border hover:bg-secondary/60",
                  )}
                >
                  <input
                    type="radio"
                    name="category"
                    value={category.id}
                    checked={values.category === category.id}
                    onChange={() => {
                      update("category", category.id);
                      update("businessType", businessTypeByCategory[category.id]);
                    }}
                    className="sr-only"
                  />
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-[#B89552]">
                    {category.icon}
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">{category.title}</span>
                    <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                      {category.note}
                    </span>
                  </span>
                  {values.category === category.id && (
                    <Check className="ml-auto size-4 shrink-0 text-[#B89552]" aria-hidden="true" />
                  )}
                </label>
              ))}
            </div>
            {errors.category && (
              <p role="alert" className="mt-2 text-xs text-destructive">
                {errors.category}
              </p>
            )}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="businessName" label="Business / brand name" error={errors.businessName}>
              <Input
                id="businessName"
                value={values.businessName}
                onChange={(event) => update("businessName", event.currentTarget.value)}
                aria-invalid={Boolean(errors.businessName)}
              />
            </Field>
            <Field id="businessType" label="Business type" error={errors.businessType}>
              <select
                id="businessType"
                value={values.businessType}
                onChange={(event) => {
                  const businessType = event.currentTarget.value as BusinessType;
                  update("businessType", businessType);
                  update("category", categoryByBusinessType[businessType]);
                }}
                aria-invalid={Boolean(errors.businessType)}
                className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
              >
                <option value="brand">Independent brand</option>
                <option value="manufacturer">Manufacturer / producer</option>
                <option value="artisan">Artisan / creator</option>
                <option value="cooperative">Cooperative / collective</option>
                <option value="enterprise">Enterprise partner</option>
              </select>
            </Field>
            <CountryField
              value={values.country}
              onChange={(value) => update("country", value)}
              error={errors.country}
            />
            <Field id="storeUrl" label="Preferred store address (optional)" error={errors.storeUrl}>
              <div className="flex h-10 items-center rounded-md border border-input bg-muted/50 px-3 text-sm">
                <span className="shrink-0 text-muted-foreground">origin.market/</span>
                <input
                  id="storeUrl"
                  value={values.storeUrl}
                  onChange={(event) => update("storeUrl", event.currentTarget.value)}
                  aria-invalid={Boolean(errors.storeUrl)}
                  className="min-w-0 flex-1 bg-transparent outline-none"
                />
              </div>
            </Field>
          </div>
          <Field id="storeDescription" label="Brand profile" error={errors.storeDescription}>
            <textarea
              id="storeDescription"
              rows={4}
              value={values.storeDescription}
              onChange={(event) => update("storeDescription", event.currentTarget.value)}
              aria-invalid={Boolean(errors.storeDescription)}
              placeholder="Share your craft, materials, and what makes your products distinctive."
              className="w-full resize-y rounded-md border border-input bg-card px-3 py-2 text-sm leading-6 placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
            />
          </Field>
          <p className="rounded-lg bg-secondary/70 p-3 text-xs leading-5 text-muted-foreground">
            You can update your business information and store details from your seller dashboard
            settings.
          </p>
          {errors.form && <p role="alert" className="text-sm font-medium text-destructive">{errors.form}</p>}
          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={saving}
              className="h-11 rounded-full bg-[#292929] px-6 text-white hover:bg-[#202020]"
            >
              {saving ? "Saving profile…" : "Save Brand Profile"}
              <ArrowRight aria-hidden="true" />
            </Button>
          </div>
        </form>
      </div>
    </AccountFrame>
  );
}
