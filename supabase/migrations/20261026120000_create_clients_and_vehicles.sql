-- Clientes y vehículos multitenant. No importa datos locales.
-- Convención opcional: NULL en SQL; el repositorio mapeará NULL a '' en React.

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  first_name text not null check (char_length(btrim(first_name)) between 1 and 140),
  last_name text not null default '' check (char_length(last_name) <= 140),
  phone text not null check (char_length(btrim(phone)) between 1 and 30),
  address text check (address is null or char_length(address) <= 160),
  whatsapp text check (whatsapp is null or char_length(whatsapp) <= 30),
  observations text check (observations is null or char_length(observations) <= 500),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clients_business_id_id_key unique (business_id, id)
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete restrict,
  client_id uuid not null,
  plate text not null check (char_length(btrim(plate)) between 1 and 10),
  normalized_plate text generated always as (
    regexp_replace(lower(normalize(btrim(plate), NFD)) collate "C", '[^a-z0-9]', '', 'g')
  ) stored,
  type text not null check (type in ('Moto', 'Carro', 'Camioneta')),
  brand text not null check (char_length(btrim(brand)) between 1 and 60),
  model text not null check (char_length(btrim(model)) between 1 and 60),
  color text check (color is null or char_length(color) <= 40),
  observations text check (observations is null or char_length(observations) <= 500),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vehicles_client_same_business_fk
    foreign key (business_id, client_id)
    references public.clients (business_id, id) on delete restrict,
  constraint vehicles_business_normalized_plate_key unique (business_id, normalized_plate),
  constraint vehicles_business_id_id_key unique (business_id, id),
  constraint vehicles_normalized_plate_not_empty check (normalized_plate <> '')
);

create index clients_business_name_idx on public.clients (business_id, lower(first_name), lower(last_name));
create index clients_business_phone_idx on public.clients (business_id, phone);
create index vehicles_business_client_idx on public.vehicles (business_id, client_id);

-- Verificación remota previa: no existe una función equivalente en private.
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  new.updated_at := now();
  if tg_table_name = 'vehicles' then
    new.plate := upper(btrim(new.plate));
  end if;
  return new;
end;
$function$;

create trigger clients_set_updated_at before insert or update on public.clients
for each row execute function private.set_updated_at();
create trigger vehicles_set_updated_at before insert or update on public.vehicles
for each row execute function private.set_updated_at();

alter table public.clients enable row level security;
alter table public.vehicles enable row level security;

create policy clients_select_members on public.clients for select to authenticated
using ((select private.has_business_role(business_id, array['ADMIN', 'EMPLOYEE']::text[])));
create policy clients_insert_members on public.clients for insert to authenticated
with check ((select private.has_business_role(business_id, array['ADMIN', 'EMPLOYEE']::text[])));
create policy clients_update_admin on public.clients for update to authenticated
using ((select private.has_business_role(business_id, array['ADMIN']::text[])))
with check ((select private.has_business_role(business_id, array['ADMIN']::text[])));
create policy clients_delete_admin on public.clients for delete to authenticated
using ((select private.has_business_role(business_id, array['ADMIN']::text[])));

create policy vehicles_select_members on public.vehicles for select to authenticated
using ((select private.has_business_role(business_id, array['ADMIN', 'EMPLOYEE']::text[])));
create policy vehicles_insert_members on public.vehicles for insert to authenticated
with check ((select private.has_business_role(business_id, array['ADMIN', 'EMPLOYEE']::text[])));
create policy vehicles_update_admin on public.vehicles for update to authenticated
using ((select private.has_business_role(business_id, array['ADMIN']::text[])))
with check ((select private.has_business_role(business_id, array['ADMIN']::text[])));
create policy vehicles_delete_admin on public.vehicles for delete to authenticated
using ((select private.has_business_role(business_id, array['ADMIN']::text[])));

revoke all on table public.clients from public, anon;
revoke all on table public.vehicles from public, anon;
revoke all on table public.clients from authenticated;
revoke all on table public.vehicles from authenticated;

grant select, insert, delete on table public.clients to authenticated;
grant select, insert, delete on table public.vehicles to authenticated;

revoke update on table public.clients from authenticated;
revoke update on table public.vehicles from authenticated;
grant update (first_name, last_name, phone, address, whatsapp, observations, active)
  on table public.clients to authenticated;
grant update (client_id, plate, type, brand, model, color, observations, active)
  on table public.vehicles to authenticated;

