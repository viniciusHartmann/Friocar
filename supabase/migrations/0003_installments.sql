-- Friocar: numero de parcelas (usado quando a forma de pagamento e cartao de credito).
-- Rode no Supabase: SQL Editor > New query > cole tudo > Run.

alter table public.service_orders add column if not exists installments smallint
  check (installments is null or installments between 1 and 12);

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
      neighborhood, city, state, zip_code, color, year, employee, entry_date, exit_date, hours,
      diagnosis, warranty, payment_method, installments, status, total, created_by
    ) values (
      p_order->>'client_name', p_order->>'vehicle', p_order->>'plate',
      nullif(p_order->>'phone',''), nullif(p_order->>'email',''), nullif(p_order->>'cpf',''),
      nullif(p_order->>'cnpj',''), nullif(p_order->>'address',''), nullif(p_order->>'address_number',''),
      nullif(p_order->>'neighborhood',''), nullif(p_order->>'city',''), nullif(p_order->>'state',''),
      nullif(p_order->>'zip_code',''), nullif(p_order->>'color',''),
      nullif(p_order->>'year',''), nullif(p_order->>'employee',''),
      nullif(p_order->>'entry_date','')::date, nullif(p_order->>'exit_date','')::date,
      nullif(p_order->>'hours',''), nullif(p_order->>'diagnosis',''), nullif(p_order->>'warranty',''),
      nullif(p_order->>'payment_method',''), nullif(p_order->>'installments','')::smallint,
      coalesce(p_order->>'status','aberta'), v_total, p_user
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
      city           = nullif(p_order->>'city',''),
      state          = nullif(p_order->>'state',''),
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
      installments   = nullif(p_order->>'installments','')::smallint,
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

revoke all on function public.save_service_order(uuid, jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function public.save_service_order(uuid, jsonb, jsonb, text) to service_role;
