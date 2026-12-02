-- Esquema inicial. Ejecutar setup.sql, sync.sql y sales_returns.sql en ese orden.
-- Crea las cuentas desde Authentication > Users; este script no administra contrasenas.

begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  role text not null default 'admin' check (role in ('admin', 'cashier')),
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  barcode text not null,
  name text not null,
  category text not null default 'Sin categoría',
  emoji text not null default '🍽️',
  cost numeric(14, 2) not null default 0 check (cost >= 0),
  price numeric(14, 2) not null default 0 check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  stock_min integer not null default 0 check (stock_min >= 0),
  supplier text not null default '',
  inventory_type text not null default 'sale' check (inventory_type in ('sale', 'ingredient')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (owner_id, barcode)
);

alter table public.products
  add column if not exists inventory_type text not null default 'sale'
  check (inventory_type in ('sale', 'ingredient'));

alter table public.profiles enable row level security;
alter table public.products enable row level security;

drop policy if exists "Admin can read own profile" on public.profiles;
create policy "Admin can read own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

drop policy if exists "Users can read their products" on public.products;
create policy "Users can read their products"
  on public.products for select
  to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "Users can add their products" on public.products;
create policy "Users can add their products"
  on public.products for insert
  to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "Users can update their products" on public.products;
create policy "Users can update their products"
  on public.products for update
  to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "Users can delete their products" on public.products;
create policy "Users can delete their products"
  on public.products for delete
  to authenticated
  using (owner_id = (select auth.uid()));

grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.products to authenticated;

commit;
