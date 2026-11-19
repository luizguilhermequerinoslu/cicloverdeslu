create table public.incentivos_material (
  material text primary key check (material in ('papel','plastico','vidro','metal','organicos')),
  valor_por_tonelada numeric(12,2) not null check (valor_por_tonelada >= 0),
  atualizado_por uuid,
  updated_at timestamptz not null default now()
);
grant select, update on public.incentivos_material to authenticated;
grant all on public.incentivos_material to service_role;
alter table public.incentivos_material enable row level security;
create policy "Servidores veem incentivos" on public.incentivos_material
  for select to authenticated using (public.is_servidor(auth.uid()));
create policy "Admin atualiza incentivos" on public.incentivos_material
  for update to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role))
  with check (public.has_role(auth.uid(), 'admin'::public.app_role));

insert into public.incentivos_material (material, valor_por_tonelada) values
  ('papel', 450), ('plastico', 1100), ('vidro', 180), ('metal', 3200), ('organicos', 90);

create table public.incentivos_historico (
  id uuid primary key default gen_random_uuid(),
  material text not null,
  valor_anterior numeric(12,2) not null,
  valor_novo numeric(12,2) not null,
  motivo text not null default '',
  alterado_por uuid,
  alterado_por_nome text not null default '',
  created_at timestamptz not null default now()
);
grant select on public.incentivos_historico to authenticated;
grant all on public.incentivos_historico to service_role;
alter table public.incentivos_historico enable row level security;
create policy "Servidores veem histórico de incentivos" on public.incentivos_historico
  for select to authenticated using (public.is_servidor(auth.uid()));
create index incentivos_historico_created_idx on public.incentivos_historico (created_at desc);

-- Carimba autor/data e impede trocar o material
create or replace function public.carimbar_incentivo()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.material <> old.material then
    raise exception 'O material de um incentivo não pode ser alterado';
  end if;
  new.atualizado_por := auth.uid();
  new.updated_at := now();
  return new;
end $$;
create trigger a_carimbar before update on public.incentivos_material
  for each row execute function public.carimbar_incentivo();

-- Toda mudança de valor gera uma linha imutável no histórico
create or replace function public.registrar_historico_incentivo()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  if new.valor_por_tonelada = old.valor_por_tonelada then return new; end if;
  select coalesce(nullif(nome, ''), email, '') into v_nome from public.profiles where id = auth.uid();
  insert into public.incentivos_historico (material, valor_anterior, valor_novo, motivo, alterado_por, alterado_por_nome)
  values (new.material, old.valor_por_tonelada, new.valor_por_tonelada,
          coalesce(current_setting('app.motivo_incentivo', true), ''), auth.uid(), coalesce(v_nome, ''));
  return new;
end $$;
create trigger b_historico after update on public.incentivos_material
  for each row execute function public.registrar_historico_incentivo();

-- Atualização em lote, exclusiva de administradores, com motivo obrigatório
create or replace function public.atualizar_incentivos(p_valores jsonb, p_motivo text)
returns integer language plpgsql security invoker set search_path = public as $$
declare v_n integer;
begin
  if not public.has_role(auth.uid(), 'admin'::public.app_role) then
    raise exception 'Apenas administradores podem alterar os valores de incentivo';
  end if;
  if length(trim(coalesce(p_motivo, ''))) < 3 then
    raise exception 'Informe o motivo da alteração';
  end if;
  perform set_config('app.motivo_incentivo', trim(p_motivo), true);
  update public.incentivos_material m
     set valor_por_tonelada = (v.value)::numeric
    from jsonb_each_text(p_valores) v
   where m.material = v.key
     and m.valor_por_tonelada is distinct from (v.value)::numeric;
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke execute on function public.atualizar_incentivos(jsonb, text) from public, anon;
grant execute on function public.atualizar_incentivos(jsonb, text) to authenticated;

-- Sela cada alteração na cadeia de auditoria
create or replace function public.registrar_bloco()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare
  v_prev text; v_payload jsonb := to_jsonb(new); v_coleta uuid; v_evento text;
  v_ts timestamptz := clock_timestamp(); v_bloco bigint;
begin
  if tg_table_name = 'coletas' then
    if tg_op = 'UPDATE' then
      if new.status = old.status then return new; end if;
      v_evento := 'STATUS_' || upper(new.status::text);
    else
      v_evento := 'COLETA_REGISTRADA';
    end if;
    v_coleta := new.id;
  else
    v_coleta := (v_payload->>'coleta_id')::uuid;
    v_evento := case tg_table_name
      when 'pesagens' then 'PESAGEM_VALIDADA'
      when 'triagem' then 'TRIAGEM_CONCLUIDA'
      when 'destinacao' then 'DESTINACAO_FINAL'
      when 'incentivos_historico' then 'INCENTIVO_ATUALIZADO' end;
  end if;

  perform pg_advisory_xact_lock(7700112233);
  select hash into v_prev from public.auditoria_blockchain order by bloco desc limit 1;
  v_prev := coalesce(v_prev, repeat('0', 64));
  v_bloco := nextval('public.auditoria_bloco_seq');

  insert into public.auditoria_blockchain (bloco, coleta_id, tabela, evento, registro_id, payload, autor, hash_anterior, hash, created_at)
  values (v_bloco, v_coleta, tg_table_name, v_evento, (v_payload->>'id')::uuid, v_payload, auth.uid(), v_prev,
          public.calcular_hash(v_prev, v_bloco, v_evento, v_payload, v_ts), v_ts);
  return new;
end $$;
create trigger a_auditoria after insert on public.incentivos_historico
  for each row execute function public.registrar_bloco();