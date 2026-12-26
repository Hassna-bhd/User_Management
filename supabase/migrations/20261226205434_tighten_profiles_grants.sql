/*
# Tighten grants on Profiles and hide trigger function

1. Modified Tables
- `Profiles`: revoke the default all-privileges grant from the `anon` role.
  Anonymous (signed-out) visitors must have no direct access at all;
  authenticated users keep their granted privileges.

2. Security changes
- REVOKE all privileges ON "Profiles" FROM anon.
- REVOKE EXECUTE on the trigger function
  `enforce_profile_privileged_columns()` from PUBLIC, anon and
  authenticated: it is an internal mechanism, never meant to be called
  through the API.
*/

REVOKE ALL ON "Profiles" FROM anon;

REVOKE EXECUTE ON FUNCTION public.enforce_profile_privileged_columns()
FROM PUBLIC, anon, authenticated;
