-- Profiles RLS security (applied in Supabase SQL Editor)
drop policy if exists "Enable read access for all users" on public."Profiles";
drop policy if exists "insert_profil" on public."Profiles";
drop policy if exists "Chacun crée son profil" on public."Profiles";
create policy "Chacun crée son profil" on public."Profiles"
  for insert to authenticated
  with check (auth.uid() = id and role = 'USER' and status = 'ACTIVE');
create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
       or new.status is distinct from old.status then
      raise exception 'Modification du role ou du statut interdite';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_protect_profile on public."Profiles";
create trigger trg_protect_profile
  before update on public."Profiles"
  for each row execute function public.protect_profile_fields();
create or replace function public.is_admin()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  return exists (
    select 1 from public."Profiles"
    where id = auth.uid() and role = 'ADMIN' and status = 'ACTIVE'
  );
end;
$$;
