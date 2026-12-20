-- Friocar: ordens de serviço
-- Rode no Supabase: SQL Editor > New query > cole tudo > Run.

create table if not exists public.service_orders (
  id              uuid primary key default gen_random_uuid(),
  number          bigint generated always as identity unique,   -- nº sequencial da OS (1, 2, 3...)
  client_name     text not null,
  vehicle         text not null,
  plate           text not null,
  phone           text,
  email           text,
  cpf             text,
  cnpj            text,
  address         text,
  address_number  text,
  neighborhood    text,
  zip_code        text,
  color           text,
  year            text,
  employee        text,
  entry_date      date,
  exit_date       date,
  hours           text,
  diagnosis       text,
  warranty        text,
  payment_method  text,
  status          text not null default 'aberta' check (status in ('aberta', 'finalizada')),
  total           numeric(12,2) not null default 0,
  created_by      text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.service_order_items (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.service_orders(id) on delete cascade,
  position    int  not null default 0,
  quantity    numeric(10,2) not null check (quantity > 0),
  description text not null,
  unit_price  numeric(12,2) not null check (unit_price >= 0)
);

create index if not exists idx_orders_created   on public.service_orders (created_at desc);
create index if not exists idx_orders_plate     on public.service_orders (upper(plate));
create index if not exists idx_orders_client    on public.service_orders (lower(client_name));
create index if not exists idx_orders_status    on public.service_orders (status);
create index if not exists idx_items_order      on public.service_order_items (order_id, position);

-- Segurança: RLS ligado SEM policies = ninguém acessa pelo navegador/anon key.
-- Somente a API (service_role key) lê e grava.
alter table public.service_orders      enable row level security;
alter table public.service_order_items enable row level security;

-- Cria ou atualiza uma OS + itens em uma única transação.
-- p_id = null  -> cria;  p_id preenchido -> atualiza e recria os itens.
create or replace function public.save_service_order(
  p_id    uuid,
  p_order jsonb,
  p_items jsonb,
  p_user  text
) returns uuid
language plpgsql
as $$
declare
  v_id    uuid;
  v_total numeric(12,2);
begin
  select coalesce(sum(round((i->>'quantity')::numeric * (i->>'unit_price')::numeric, 2)), 0)
    into v_total
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) as i;

  if p_id is null then
    insert into public.service_orders (
      client_name, vehicle, plate, phone, email, cpf, cnpj, address, address_number,
      neighborhood, zip_code, color, year, employee, entry_date, exit_date, hours,
      diagnosis, warranty, payment_method, status, total, created_by
    ) values (
      p_order->>'client_name', p_order->>'vehicle', p_order->>'plate',
      nullif(p_order->>'phone',''), nullif(p_order->>'email',''), nullif(p_order->>'cpf',''),
      nullif(p_order->>'cnpj',''), nullif(p_order->>'address',''), nullif(p_order->>'address_number',''),
      nullif(p_order->>'neighborhood',''), nullif(p_order->>'zip_code',''), nullif(p_order->>'color',''),
      nullif(p_order->>'year',''), nullif(p_order->>'employee',''),
      nullif(p_order->>'entry_date','')::date, nullif(p_order->>'exit_date','')::date,
      nullif(p_order->>'hours',''), nullif(p_order->>'diagnosis',''), nullif(p_order->>'warranty',''),
      nullif(p_order->>'payment_method',''), coalesce(p_order->>'status','aberta'), v_total, p_user
    ) returning id into v_id;
  else
    update public.service_orders set
      client_name    = p_order->>'client_name',
      vehicle        = p_order->>'vehicle',
      plate          = p_order->>'plate',
      phone          = nullif(p_order->>'phone',''),
      email          = nullif(p_order->>'email',''),
      cpf            = nullif(p_order->>'cpf',''),
      cnpj           = nullif(p_order->>'cnpj',''),
      address        = nullif(p_order->>'address',''),
      address_number = nullif(p_order->>'address_number',''),
      neighborhood   = nullif(p_order->>'neighborhood',''),
      zip_code       = nullif(p_order->>'zip_code',''),
      color          = nullif(p_order->>'color',''),
      year           = nullif(p_order->>'year',''),
      employee       = nullif(p_order->>'employee',''),
      entry_date     = nullif(p_order->>'entry_date','')::date,
      exit_date      = nullif(p_order->>'exit_date','')::date,
      hours          = nullif(p_order->>'hours',''),
      diagnosis      = nullif(p_order->>'diagnosis',''),
      warranty       = nullif(p_order->>'warranty',''),
      payment_method = nullif(p_order->>'payment_method',''),
      status         = coalesce(p_order->>'status','aberta'),
      total          = v_total,
      updated_at     = now()
    where id = p_id
    returning id into v_id;

    if v_id is null then
      raise exception 'OS não encontrada' using errcode = 'P0002';
    end if;

    delete from public.service_order_items where order_id = v_id;
  end if;

  insert into public.service_order_items (order_id, position, quantity, description, unit_price)
  select v_id, (t.ord - 1)::int, (t.i->>'quantity')::numeric, t.i->>'description', (t.i->>'unit_price')::numeric
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as t(i, ord);

  return v_id;
end;
$$;

-- Só a service_role (API) pode executar a função.
revoke all on function public.save_service_order(uuid, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.save_service_order(uuid, jsonb, jsonb, text) to service_role;
