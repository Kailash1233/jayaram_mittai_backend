-- Security lockdown: `users`, `products`, and `deliveryzones` had no RLS
-- migration in this repo at all, which means they may still have Postgres'
-- default-open grants to the anon/authenticated roles — i.e. anyone holding
-- the public anon key (shipped in every page's JS bundle) could potentially
-- read admin password hashes directly from `users`, or write/delete menu
-- items and delivery zones directly via PostgREST, completely bypassing
-- the backend. Run this once in the Supabase SQL Editor.
--
-- Safe to run multiple times. Wrapped in a transaction so the public-read
-- policies land in the same instant RLS is turned on — no window where a
-- table is RLS-enabled but has zero policies (which would otherwise 403
-- the live storefront between these two statements).

BEGIN;

-- `users` holds admin bcrypt password hashes. Only the backend's secret
-- (service-role) key may ever touch it — that key bypasses RLS entirely,
-- so this table needs ZERO policies for anon/authenticated. No policy +
-- RLS enabled = nobody using the public key can read or write a single row.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- `products` is the public menu — customers must be able to read it
-- without logging in, but only the backend's admin client should ever
-- write to it.
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read products" ON public.products;
CREATE POLICY "Public can read products" ON public.products
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- `deliveryzones` is read by the public catalog/checkout flow (anon key)
-- to show delivery fees and zone coverage; admin writes go through the
-- backend's admin client, which bypasses RLS regardless of these policies.
ALTER TABLE public.deliveryzones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read delivery zones" ON public.deliveryzones;
CREATE POLICY "Public can read delivery zones" ON public.deliveryzones
  FOR SELECT
  TO anon, authenticated
  USING (true);

COMMIT;

-- After running this, verify from a browser console or curl using ONLY
-- the anon/publishable key (never the secret key) that:
--   1. GET  .../rest/v1/products          → still returns the menu (200)
--   2. GET  .../rest/v1/deliveryzones      → still returns zones (200)
--   3. GET  .../rest/v1/users              → now returns [] / 401, not rows
--   4. POST .../rest/v1/products           → now fails (RLS violation), not a created row
