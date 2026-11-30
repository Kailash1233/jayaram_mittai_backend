-- sql/007 enabled RLS on `users` but added no policies, expecting that to
-- fully lock it down (RLS enabled + zero policies = deny all for anon/
-- authenticated). A live check via the anon key after running 007 still
-- returned the admin row — so `users` already had a pre-existing policy
-- from before this repo's migrations existed (e.g. a default "allow all"
-- template policy created when the table was first set up). Enabling RLS
-- doesn't remove policies that already exist, it just makes ALL of
-- them — old and new — take effect together.
--
-- This drops every policy currently on `users`, whatever it's named,
-- rather than guessing the name, then re-confirms RLS is on. Safe to
-- run more than once.

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'users'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.users', pol.policyname);
  END LOOP;
END $$;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Re-run this check with the ANON key afterward — it must now return
-- [] (or a permission error), not the admin row:
--   GET .../rest/v1/users?select=email,role
