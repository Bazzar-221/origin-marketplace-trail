-- Public request forms: visitors can submit, nobody can read from the browser.
create table public.wholesale_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('rfq','bulk_order','consultation')),
  company_name text not null check (char_length(company_name) between 1 and 160),
  contact_name text not null check (char_length(contact_name) between 1 and 120),
  email text not null check (char_length(email) between 5 and 255 and email like '%_@_%._%'),
  phone text check (phone is null or char_length(phone) <= 40),
  country text not null check (char_length(country) between 2 and 80),
  business_type text check (business_type is null or char_length(business_type) <= 80),
  destination text check (destination is null or char_length(destination) <= 160),
  target_date text check (target_date is null or char_length(target_date) <= 40),
  private_label boolean not null default false,
  message text check (message is null or char_length(message) <= 3000),
  items jsonb not null default '[]'::jsonb check (pg_column_size(items) <= 20000),
  estimated_total_usd numeric(12,2) check (estimated_total_usd is null or estimated_total_usd >= 0),
  status text not null default 'new' check (status = 'new')
);

create table public.business_account_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  account_type text not null check (account_type in ('buyer','supplier')),
  company_name text not null check (char_length(company_name) between 1 and 160),
  contact_name text not null check (char_length(contact_name) between 1 and 120),
  email text not null check (char_length(email) between 5 and 255 and email like '%_@_%._%'),
  phone text check (phone is null or char_length(phone) <= 40),
  country text not null check (char_length(country) between 2 and 80),
  business_type text not null check (char_length(business_type) between 1 and 80),
  website text check (website is null or char_length(website) <= 200),
  interests text check (interests is null or char_length(interests) <= 2000),
  status text not null default 'new' check (status = 'new')
);

create table public.order_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  reference text not null check (char_length(reference) between 6 and 24),
  customer_name text not null check (char_length(customer_name) between 1 and 120),
  email text not null check (char_length(email) between 5 and 255 and email like '%_@_%._%'),
  phone text check (phone is null or char_length(phone) <= 40),
  address_line text not null check (char_length(address_line) between 1 and 200),
  city text not null check (char_length(city) between 1 and 100),
  region text check (region is null or char_length(region) <= 100),
  postal_code text check (postal_code is null or char_length(postal_code) <= 20),
  country text not null check (char_length(country) between 2 and 80),
  delivery_method text not null check (char_length(delivery_method) <= 60),
  payment_preference text not null check (char_length(payment_preference) <= 60),
  currency text not null check (currency in ('USD','EUR','GBP')),
  items jsonb not null check (pg_column_size(items) <= 20000),
  subtotal_usd numeric(12,2) not null check (subtotal_usd >= 0),
  shipping_estimate_usd numeric(12,2) not null check (shipping_estimate_usd >= 0),
  notes text check (notes is null or char_length(notes) <= 1000),
  -- No online payment is connected: every request starts unpaid.
  status text not null default 'awaiting_payment' check (status = 'awaiting_payment')
);

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null check (char_length(email) between 5 and 255 and email like '%_@_%._%'),
  source text not null default 'footer' check (char_length(source) <= 40)
);
create unique index newsletter_subscribers_email_key on public.newsletter_subscribers (lower(email));

grant insert on public.wholesale_requests, public.business_account_requests, public.order_requests, public.newsletter_subscribers to anon, authenticated;

alter table public.wholesale_requests enable row level security;
alter table public.business_account_requests enable row level security;
alter table public.order_requests enable row level security;
alter table public.newsletter_subscribers enable row level security;

create policy "Anyone can submit a wholesale request" on public.wholesale_requests for insert to anon, authenticated with check (status = 'new');
create policy "Anyone can request a business account" on public.business_account_requests for insert to anon, authenticated with check (status = 'new');
create policy "Anyone can submit an order request" on public.order_requests for insert to anon, authenticated with check (status = 'awaiting_payment');
create policy "Anyone can subscribe to the newsletter" on public.newsletter_subscribers for insert to anon, authenticated with check (true);