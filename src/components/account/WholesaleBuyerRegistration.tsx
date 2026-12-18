import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Eye, EyeOff, Globe2, ShieldCheck } from "lucide-react";
import { z } from "zod";

import { Logo } from "@/components/site/Logo";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { categories } from "@/data/catalog";
import { useAccount, type WholesaleBusinessType } from "@/lib/account-context";

const businessTypes: { value: WholesaleBusinessType; label: string }[] = [
  { value: "retailer", label: "Retailer" },
  { value: "wholesaler", label: "Wholesaler" },
  { value: "distributor", label: "Distributor" },
  { value: "importer", label: "Importer" },
  { value: "exporter", label: "Exporter" },
  { value: "manufacturer", label: "Manufacturer" },
  { value: "online-store", label: "Online Store" },
  { value: "boutique", label: "Boutique" },
  { value: "other", label: "Other" },
];

const countrySuggestions = [
  "Australia",
  "Austria",
  "Belgium",
  "Brazil",
  "Canada",
  "China",
  "Denmark",
  "Egypt",
  "Ethiopia",
  "Finland",
  "France",
  "Germany",
  "Ghana",
  "India",
  "Indonesia",
  "Ireland",
  "Israel",
  "Italy",
  "Japan",
  "Kenya",
  "Mexico",
  "Netherlands",
  "New Zealand",
  "Nigeria",
  "Norway",
  "Pakistan",
  "Portugal",
  "Saudi Arabia",
  "Singapore",
  "South Africa",
  "South Korea",
  "Spain",
  "Sweden",
  "Switzerland",
  "Tanzania",
  "Thailand",
  "Türkiye",
  "Uganda",
  "United Arab Emirates",
  "United Kingdom",
  "United States",
];

const phoneCodes = [
  ["+1", "United States / Canada (+1)"],
  ["+20", "Egypt (+20)"],
  ["+27", "South Africa (+27)"],
  ["+33", "France (+33)"],
  ["+34", "Spain (+34)"],
  ["+39", "Italy (+39)"],
  ["+44", "United Kingdom (+44)"],
  ["+49", "Germany (+49)"],
  ["+55", "Brazil (+55)"],
  ["+61", "Australia (+61)"],
  ["+64", "New Zealand (+64)"],
  ["+81", "Japan (+81)"],
  ["+82", "South Korea (+82)"],
  ["+86", "China (+86)"],
  ["+91", "India (+91)"],
  ["+234", "Nigeria (+234)"],
  ["+251", "Ethiopia (+251)"],
  ["+254", "Kenya (+254)"],
  ["+255", "Tanzania (+255)"],
  ["+256", "Uganda (+256)"],
  ["+971", "United Arab Emirates (+971)"],
];

const wholesaleSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name."),
    email: z.string().trim().email("Enter a valid business email."),
    phoneCode: z.string().regex(/^\+\d{1,4}$/, "Choose an international calling code."),
    phoneNumber: z
      .string()
      .trim()
      .regex(/^[\d\s().-]{6,20}$/, "Enter a valid phone number."),
    businessName: z.string().trim().min(2, "Enter your registered business name."),
    country: z.string().trim().min(2, "Enter your business country."),
    businessType: z.enum([
      "retailer",
      "wholesaler",
      "distributor",
      "importer",
      "exporter",
      "manufacturer",
      "online-store",
      "boutique",
      "other",
    ]),
    registrationNumber: z.string().trim().max(100, "Use 100 characters or fewer."),
    streetAddress: z.string().trim().min(3, "Enter your street address."),
    city: z.string().trim().min(2, "Enter your city."),
    region: z.string().trim().min(2, "Enter your state or region."),
    postalCode: z.string().trim().max(30, "Use 30 characters or fewer."),
    website: z.union([z.literal(""), z.string().trim().url("Enter a valid website URL.")]),
    description: z.string().trim().max(800, "Use 800 characters or fewer."),
    productCategories: z.array(z.string()),
    expectedVolume: z.string(),
    targetCountries: z.string().trim().max(300, "Use 300 characters or fewer."),
    password: z
      .string()
      .min(10, "Use at least 10 characters.")
      .regex(/[a-z]/, "Include a lowercase letter.")
      .regex(/[A-Z]/, "Include an uppercase letter.")
      .regex(/\d/, "Include a number."),
    confirmPassword: z.string(),
    termsAccepted: z.boolean().refine(Boolean, "Accept the Terms and Conditions."),
    privacyAccepted: z.boolean().refine(Boolean, "Accept the Privacy Policy."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

type WholesaleValues = z.infer<typeof wholesaleSchema>;
type FormErrors = Partial<Record<keyof WholesaleValues | "form", string>>;

const initialValues: WholesaleValues = {
  fullName: "",
  email: "",
  phoneCode: "+1",
  phoneNumber: "",
  businessName: "",
  country: "",
  businessType: "retailer",
  registrationNumber: "",
  streetAddress: "",
  city: "",
  region: "",
  postalCode: "",
  website: "",
  description: "",
  productCategories: [],
  expectedVolume: "",
  targetCountries: "",
  password: "",
  confirmPassword: "",
  termsAccepted: false,
  privacyAccepted: false,
};

function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-[#252321]">
        {label} {required && <span className="text-[#C99A3B]">*</span>}
      </label>
      {children}
      {hint && <p className="text-xs leading-5 text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function PasswordInput({
  id,
  label,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <Field id={id} label={label} required error={error}>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          autoComplete="new-password"
          aria-invalid={Boolean(error)}
          className="h-11 rounded-xl border-black/10 bg-white pr-11"
        />
        <button
          type="button"
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          onClick={() => setVisible((current) => !current)}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center text-muted-foreground hover:text-foreground"
        >
          {visible ? <EyeOffIcon /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </div>
    </Field>
  );
}

function EyeOffIcon() {
  return <EyeOff className="size-4" aria-hidden="true" />;
}

function controlClass() {
  return "h-11 w-full rounded-xl border border-black/10 bg-white px-3 text-sm text-[#252321] focus-visible:ring-2 focus-visible:ring-[#C99A3B]/50 focus-visible:outline-hidden";
}

export function WholesaleBuyerRegistrationPage() {
  const navigate = useNavigate();
  const { registerWholesale } = useAccount();
  const [values, setValues] = useState<WholesaleValues>(initialValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");

  const passwordChecks = useMemo(
    () => [
      values.password.length >= 10,
      /[a-z]/.test(values.password) && /[A-Z]/.test(values.password),
      /\d/.test(values.password),
    ],
    [values.password],
  );
  const strength = passwordChecks.filter(Boolean).length;

  function update<K extends keyof WholesaleValues>(key: K, value: WholesaleValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined, form: undefined }));
    setSuccessMessage("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setSuccessMessage("");
    const parsed = wholesaleSchema.safeParse(values);
    if (!parsed.success) {
      const next: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof WholesaleValues;
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }

    setSubmitting(true);
    try {
      const data = parsed.data;
      const acceptedAt = new Date().toISOString();
      await registerWholesale({
        email: data.email,
        password: data.password,
        displayName: data.fullName,
        businessName: data.businessName,
        country: data.country,
        phone: `${data.phoneCode} ${data.phoneNumber.trim()}`,
        wholesaleProfile: {
          businessType: data.businessType,
          registrationNumber: data.registrationNumber || undefined,
          streetAddress: data.streetAddress,
          city: data.city,
          region: data.region,
          postalCode: data.postalCode || undefined,
          website: data.website || undefined,
          description: data.description || undefined,
          productCategories: data.productCategories,
          expectedVolume: data.expectedVolume || undefined,
          targetCountries: data.targetCountries || undefined,
          termsAcceptedAt: acceptedAt,
          privacyAcceptedAt: acceptedAt,
        },
      });
      setSuccessMessage("Your wholesale account is ready. Opening your buyer dashboard…");
      await navigate({ to: "/dashboard/wholesale", replace: true });
    } catch (cause) {
      setErrors({
        form: cause instanceof Error ? cause.message : "We couldn't create your wholesale account.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F5EF] px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-5xl">
        <div className="mb-7 flex justify-center">
          <Link
            to="/"
            aria-label="ORIGIN home"
            className="rounded focus-visible:ring-2 focus-visible:ring-[#C99A3B]"
          >
            <Logo />
          </Link>
        </div>
        <header className="mb-8 text-center">
          <p className="text-xs font-semibold tracking-[0.18em] text-[#C99A3B] uppercase">
            Wholesale buyer registration
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#171717] sm:text-4xl">
            Create Your Wholesale Account
          </h1>
          <p className="mx-auto mt-3 max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base">
            Join ORIGIN to discover independent brands, connect with suppliers, and source
            exceptional products for your business.
          </p>
        </header>

        <form
          onSubmit={submit}
          noValidate
          className="rounded-2xl border border-black/5 bg-white p-5 shadow-[0_16px_50px_-28px_rgba(37,35,33,0.3)] sm:p-8 lg:p-10"
        >
          <p className="mb-7 rounded-xl bg-[#F8F5EF] px-4 py-3 text-sm leading-6 text-[#5C574F]">
            Already have an ORIGIN account? Enter the same email and password to add wholesale
            access to that account without creating a duplicate.
          </p>

          <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
            <section className="md:col-span-2">
              <h2 className="font-display text-xl font-semibold text-[#252321]">
                Personal Information
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field id="wholesale-full-name" label="Full Name" required error={errors.fullName}>
                  <Input
                    id="wholesale-full-name"
                    value={values.fullName}
                    onChange={(event) => update("fullName", event.currentTarget.value)}
                    placeholder="Enter your full name"
                    autoComplete="name"
                    aria-invalid={Boolean(errors.fullName)}
                    className="h-11 rounded-xl border-black/10"
                  />
                </Field>
                <Field id="wholesale-email" label="Business Email" required error={errors.email}>
                  <Input
                    id="wholesale-email"
                    type="email"
                    value={values.email}
                    onChange={(event) => update("email", event.currentTarget.value)}
                    placeholder="name@company.com"
                    autoComplete="email"
                    aria-invalid={Boolean(errors.email)}
                    className="h-11 rounded-xl border-black/10"
                  />
                </Field>
                <Field
                  id="wholesale-phone-number"
                  label="Phone Number"
                  required
                  error={errors.phoneNumber ?? errors.phoneCode}
                >
                  <div className="flex gap-2">
                    <label className="sr-only" htmlFor="wholesale-phone-code">
                      International country calling code
                    </label>
                    <input
                      id="wholesale-phone-code"
                      list="wholesale-phone-codes"
                      value={values.phoneCode}
                      onChange={(event) => update("phoneCode", event.currentTarget.value)}
                      aria-label="International country calling code"
                      className="h-11 w-28 rounded-xl border border-black/10 bg-white px-3 text-sm"
                    />
                    <datalist id="wholesale-phone-codes">
                      {phoneCodes.map(([code, label]) => (
                        <option key={code} value={code} label={label} />
                      ))}
                    </datalist>
                    <Input
                      id="wholesale-phone-number"
                      type="tel"
                      value={values.phoneNumber}
                      onChange={(event) => update("phoneNumber", event.currentTarget.value)}
                      placeholder="Phone number"
                      autoComplete="tel-national"
                      aria-invalid={Boolean(errors.phoneNumber)}
                      className="h-11 min-w-0 flex-1 rounded-xl border-black/10"
                    />
                  </div>
                </Field>
              </div>
            </section>

            <section className="md:col-span-2">
              <h2 className="border-t border-border pt-6 font-display text-xl font-semibold text-[#252321]">
                Business Information
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field
                  id="wholesale-business-name"
                  label="Business Name"
                  required
                  error={errors.businessName}
                >
                  <Input
                    id="wholesale-business-name"
                    value={values.businessName}
                    onChange={(event) => update("businessName", event.currentTarget.value)}
                    placeholder="Enter your registered business name"
                    autoComplete="organization"
                    aria-invalid={Boolean(errors.businessName)}
                    className="h-11 rounded-xl border-black/10"
                  />
                </Field>
                <Field id="wholesale-country" label="Country" required error={errors.country}>
                  <div className="relative">
                    <Input
                      id="wholesale-country"
                      list="wholesale-countries"
                      value={values.country}
                      onChange={(event) => update("country", event.currentTarget.value)}
                      placeholder="Search or enter your country"
                      autoComplete="country-name"
                      aria-invalid={Boolean(errors.country)}
                      className="h-11 rounded-xl border-black/10 pr-10"
                    />
                    <datalist id="wholesale-countries">
                      {countrySuggestions.map((country) => (
                        <option key={country} value={country} />
                      ))}
                    </datalist>
                    <Globe2
                      className="absolute top-3 right-3 size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                </Field>
                <Field
                  id="wholesale-business-type"
                  label="Business Type"
                  required
                  error={errors.businessType}
                >
                  <select
                    id="wholesale-business-type"
                    value={values.businessType}
                    onChange={(event) =>
                      update("businessType", event.currentTarget.value as WholesaleBusinessType)
                    }
                    aria-invalid={Boolean(errors.businessType)}
                    className={controlClass()}
                  >
                    {businessTypes.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  id="wholesale-registration-number"
                  label="Business Registration Number"
                  hint="Optional where applicable. Requirements vary by country."
                  error={errors.registrationNumber}
                >
                  <Input
                    id="wholesale-registration-number"
                    value={values.registrationNumber}
                    onChange={(event) => update("registrationNumber", event.currentTarget.value)}
                    placeholder="Enter your business registration number"
                    className="h-11 rounded-xl border-black/10"
                  />
                </Field>
              </div>

              <fieldset className="mt-5 rounded-xl bg-[#F8F5EF] p-4 sm:p-5">
                <legend className="px-1 text-sm font-semibold text-[#252321]">
                  Business Address
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    id="wholesale-street"
                    label="Street Address"
                    required
                    error={errors.streetAddress}
                  >
                    <Input
                      id="wholesale-street"
                      value={values.streetAddress}
                      onChange={(event) => update("streetAddress", event.currentTarget.value)}
                      autoComplete="street-address"
                      placeholder="Street and building"
                      className="h-11 rounded-xl border-black/10 bg-white"
                    />
                  </Field>
                  <Field id="wholesale-city" label="City" required error={errors.city}>
                    <Input
                      id="wholesale-city"
                      value={values.city}
                      onChange={(event) => update("city", event.currentTarget.value)}
                      autoComplete="address-level2"
                      placeholder="City"
                      className="h-11 rounded-xl border-black/10 bg-white"
                    />
                  </Field>
                  <Field
                    id="wholesale-region"
                    label="State / Region"
                    required
                    error={errors.region}
                  >
                    <Input
                      id="wholesale-region"
                      value={values.region}
                      onChange={(event) => update("region", event.currentTarget.value)}
                      autoComplete="address-level1"
                      placeholder="State or region"
                      className="h-11 rounded-xl border-black/10 bg-white"
                    />
                  </Field>
                  <Field id="wholesale-postal" label="Postal Code" error={errors.postalCode}>
                    <Input
                      id="wholesale-postal"
                      value={values.postalCode}
                      onChange={(event) => update("postalCode", event.currentTarget.value)}
                      autoComplete="postal-code"
                      placeholder="Postal code, if applicable"
                      className="h-11 rounded-xl border-black/10 bg-white"
                    />
                  </Field>
                  <div className="space-y-1.5 sm:col-span-2">
                    <p className="text-sm font-medium text-[#252321]">Country</p>
                    <p className="flex h-11 items-center rounded-xl border border-black/10 bg-white px-3 text-sm text-muted-foreground">
                      {values.country || "Select your business country above"}
                    </p>
                  </div>
                </div>
              </fieldset>
            </section>

            <section className="md:col-span-2">
              <h2 className="border-t border-border pt-6 font-display text-xl font-semibold text-[#252321]">
                Account Security
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <PasswordInput
                    id="wholesale-password"
                    label="Password"
                    value={values.password}
                    onChange={(value) => update("password", value)}
                    error={errors.password}
                  />
                  <div className="mt-2" aria-live="polite">
                    <div
                      role="meter"
                      aria-label="Password strength"
                      aria-valuemin={0}
                      aria-valuemax={3}
                      aria-valuenow={strength}
                      aria-valuetext={`${strength} of 3 strength checks passed`}
                      className="flex gap-1"
                    >
                      {[0, 1, 2].map((part) => (
                        <span
                          key={part}
                          className={`h-1.5 flex-1 rounded-full ${part < strength ? "bg-[#C99A3B]" : "bg-[#E7E3DC]"}`}
                        />
                      ))}
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Use 10+ characters with uppercase, lowercase, and a number.
                    </p>
                  </div>
                </div>
                <PasswordInput
                  id="wholesale-confirm-password"
                  label="Confirm Password"
                  value={values.confirmPassword}
                  onChange={(value) => update("confirmPassword", value)}
                  error={errors.confirmPassword}
                />
              </div>
              <div className="mt-5 grid gap-3 rounded-xl bg-[#F8F5EF] p-4 sm:p-5">
                <ConsentField
                  id="wholesale-terms"
                  checked={values.termsAccepted}
                  onChange={(checked) => update("termsAccepted", checked)}
                  error={errors.termsAccepted}
                >
                  I accept the{" "}
                  <Link to="/help" hash="policy-status">
                    Terms and Conditions
                  </Link>
                  .
                </ConsentField>
                <ConsentField
                  id="wholesale-privacy"
                  checked={values.privacyAccepted}
                  onChange={(checked) => update("privacyAccepted", checked)}
                  error={errors.privacyAccepted}
                >
                  I have read and accept the{" "}
                  <Link to="/help" hash="policy-status">
                    Privacy Policy
                  </Link>
                  .
                </ConsentField>
              </div>
            </section>

            <details className="md:col-span-2">
              <summary className="cursor-pointer border-t border-border pt-6 font-display text-xl font-semibold text-[#252321] marker:text-[#C99A3B]">
                Additional Business Details{" "}
                <span className="font-sans text-sm font-normal text-muted-foreground">
                  (optional)
                </span>
              </summary>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field id="wholesale-website" label="Business Website" error={errors.website}>
                  <Input
                    id="wholesale-website"
                    type="url"
                    value={values.website}
                    onChange={(event) => update("website", event.currentTarget.value)}
                    placeholder="https://yourbusiness.com"
                    autoComplete="url"
                    className="h-11 rounded-xl border-black/10"
                  />
                </Field>
                <Field id="wholesale-volume" label="Expected Purchasing Volume">
                  <select
                    id="wholesale-volume"
                    value={values.expectedVolume}
                    onChange={(event) => update("expectedVolume", event.currentTarget.value)}
                    className={controlClass()}
                  >
                    <option value="">Select an estimate (optional)</option>
                    <option value="under-1000">Under $1,000 per order</option>
                    <option value="1000-5000">$1,000–$5,000 per order</option>
                    <option value="5000-25000">$5,000–$25,000 per order</option>
                    <option value="over-25000">Over $25,000 per order</option>
                    <option value="undecided">Not sure yet</option>
                  </select>
                </Field>
                <Field
                  id="wholesale-description"
                  label="Business Description"
                  error={errors.description}
                >
                  <textarea
                    id="wholesale-description"
                    value={values.description}
                    onChange={(event) => update("description", event.currentTarget.value)}
                    rows={4}
                    maxLength={800}
                    placeholder="Tell suppliers a little about your business"
                    className="w-full rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm focus-visible:ring-2 focus-visible:ring-[#C99A3B]/50 focus-visible:outline-hidden"
                  />
                </Field>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-[#252321]">
                    Product Categories of Interest
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((category) => {
                      const selected = values.productCategories.includes(category.id);
                      return (
                        <button
                          key={category.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() =>
                            update(
                              "productCategories",
                              selected
                                ? values.productCategories.filter((id) => id !== category.id)
                                : [...values.productCategories, category.id],
                            )
                          }
                          className={`min-h-9 rounded-full border px-3 text-xs font-medium transition ${selected ? "border-[#C99A3B] bg-[#D4A548]/20 text-[#252321]" : "border-black/10 bg-white text-muted-foreground hover:border-[#C99A3B]"}`}
                        >
                          {category.shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <Field
                  id="wholesale-target-countries"
                  label="Target Sourcing Countries"
                  hint="Optional. Separate multiple countries with commas."
                >
                  <Input
                    id="wholesale-target-countries"
                    value={values.targetCountries}
                    onChange={(event) => update("targetCountries", event.currentTarget.value)}
                    placeholder="Ethiopia, Kenya, …"
                    className="h-11 rounded-xl border-black/10"
                  />
                </Field>
              </div>
            </details>
          </div>

          {errors.form && (
            <p
              role="alert"
              className="mt-5 rounded-lg bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
            >
              {errors.form}
            </p>
          )}
          {successMessage && (
            <p
              role="status"
              className="mt-5 rounded-lg bg-[#F0F5EF] px-4 py-3 text-sm font-medium text-[#31513A]"
            >
              {successMessage}
            </p>
          )}
          <div className="mt-7 border-t border-border pt-6">
            <Button
              type="submit"
              disabled={submitting}
              className="h-12 w-full rounded-full bg-[#D4A548] text-base font-semibold text-[#171717] hover:bg-[#C99A3B] sm:w-auto sm:min-w-64"
            >
              {submitting ? "Creating your account…" : "Create Wholesale Account"}
              {!submitting && <ArrowRight className="size-4" aria-hidden="true" />}
            </Button>
            <p className="mt-3 flex items-center gap-2 text-xs leading-5 text-muted-foreground">
              <ShieldCheck className="size-4 shrink-0 text-[#C99A3B]" aria-hidden="true" />
              Registration does not verify your business. Any verification process is separate.
            </p>
          </div>
        </form>

        <div className="mt-6 space-y-2 text-center text-sm text-muted-foreground">
          <p>
            Already have an account?{" "}
            <Link to="/account" className="font-semibold text-primary hover:underline">
              Sign In
            </Link>
          </p>
          <p>
            Register as a regular buyer instead.{" "}
            <Link to="/register/buyer" className="font-semibold text-primary hover:underline">
              Create a buyer account
            </Link>
          </p>
          <p className="mx-auto max-w-3xl pt-2 text-xs leading-5">
            This preview stores accounts and business details in this browser. Wholesale
            registration uses the existing demo sign-in; no server authentication or database is
            connected yet. Do not enter sensitive information or a password you use elsewhere.
          </p>
        </div>
      </div>
    </div>
  );
}

function ConsentField({
  id,
  checked,
  onChange,
  error,
  children,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-start gap-2.5">
        <Checkbox id={id} checked={checked} onCheckedChange={(value) => onChange(value === true)} />
        <label htmlFor={id} className="text-xs leading-5 text-muted-foreground">
          {children}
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
