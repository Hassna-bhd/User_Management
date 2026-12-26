/*
# Create Profiles table with full Row Level Security

1. New Tables
- `Profiles` (public schema, quoted to match the frontend client exactly)
  - `id` (uuid, primary key, references auth.users) - same id as the auth account
  - `full_name` (text) - display name of the user
  - `email` (text) - email copied from the auth account
  - `role` (text, not null, default 'USER') - USER or ADMIN (MENTOR/INTERN later)
  - `status` (text, not null, default 'ACTIVE') - ACTIVE or SUSPENDED
  - `created_at` (timestamptz, default now()) - creation date

2. Security
- Enable Row Level Security on `Profiles`.
- Helper function `is_admin()` (SECURITY DEFINER) reads the caller's own role
  without triggering recursive policy evaluation.
- Trigger `profiles_protect_privileged` prevents a non-admin user from
  changing their own role, status, id, email or created_at through the API.
- Four separate policies (no FOR ALL):
  - SELECT: a user sees their own row; an ADMIN sees all rows.
  - INSERT: a user can create only their own row, with role 'USER' and
    status 'ACTIVE'; an ADMIN can create rows for new accounts.
  - UPDATE: a user can edit their own row (name), an ADMIN can edit any row;
    the trigger strips privileged column changes from non-admins.
  - DELETE: no policy and no grant for anon/authenticated - deletion goes
    through a server-side function using the service role key.
- Grants: SELECT, INSERT, UPDATE to `authenticated` only (no anon access).
  service_role gets full access for server-side code (e.g. delete-user).
- EXECUTE on `is_admin()` revoked from PUBLIC and anon, granted to authenticated.

3. Important notes
- The very first ADMIN must be promoted once from the Supabase dashboard
  (SQL editor), because no policy allows a normal user to self-promote:
  UPDATE "Profiles" SET role = 'ADMIN' WHERE email = '<your-email>';
*/

CREATE TABLE IF NOT EXISTS "Profiles" (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  email text,
  role text NOT NULL DEFAULT 'USER',
  status text NOT NULL DEFAULT 'ACTIVE',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE "Profiles" ENABLE ROW LEVEL SECURITY;

-- Helper: SECURITY DEFINER so the read of Profiles inside the function
-- runs as the owner and does not recurse into the SELECT policy.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM "Profiles"
    WHERE id = auth.uid() AND role = 'ADMIN'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- Trigger: non-admin users cannot change privileged columns via the API.
CREATE OR REPLACE FUNCTION public.enforce_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    NEW.id := OLD.id;
    NEW.email := OLD.email;
    NEW.role := OLD.role;
    NEW.status := OLD.status;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_protect_privileged ON "Profiles";
CREATE TRIGGER profiles_protect_privileged
BEFORE UPDATE ON "Profiles"
FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_privileged_columns();

-- SELECT: own row for everyone, all rows for admins.
DROP POLICY IF EXISTS "Users can view own profile" ON "Profiles";
CREATE POLICY "Users can view own profile"
ON "Profiles" FOR SELECT
TO authenticated
USING (auth.uid() = id OR public.is_admin());

-- INSERT: only your own row, as a plain ACTIVE user; admins can create
-- profile rows for accounts they manage.
DROP POLICY IF EXISTS "Users can insert own profile" ON "Profiles";
CREATE POLICY "Users can insert own profile"
ON "Profiles" FOR INSERT
TO authenticated
WITH CHECK (
  (
    auth.uid() = id
    AND role = 'USER'
    AND status = 'ACTIVE'
  )
  OR public.is_admin()
);

-- UPDATE: own row for the user (name only, enforced by the trigger),
-- any row for admins.
DROP POLICY IF EXISTS "Users can update own profile" ON "Profiles";
CREATE POLICY "Users can update own profile"
ON "Profiles" FOR UPDATE
TO authenticated
USING (auth.uid() = id OR public.is_admin())
WITH CHECK (auth.uid() = id OR public.is_admin());

-- No DELETE policy for client roles: deletion is done server-side.

GRANT SELECT, INSERT, UPDATE ON "Profiles" TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Profiles" TO service_role;
