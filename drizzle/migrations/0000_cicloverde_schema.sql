create extension if not exists pgcrypto with schema extensions;

create type public.app_role as enum ('admin', 'servidor');
create type public.status_coleta as enum ('em_coleta', 'em_transito', 'triado', 'destinado');

-- PROFILES
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  matricula text not null default '',
  equipe text not null default '',
  email text,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

-- USER ROLES
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create or replace function public.is_servidor(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('servidor', 'admin'))
$$;

grant execute on function public.has_role(uuid, public.app_role) to authenticated;
grant execute on function public.is_servidor(uuid) to authenticated;

create policy "Ver próprio perfil ou servidores veem todos" on public.profiles
  for select to authenticated using (auth.uid() = id or public.is_servidor(auth.uid()));
create policy "Criar próprio perfil" on public.profiles
  for insert to authenticated with check (auth.uid() = id);
create policy "Editar próprio perfil" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

create policy "Ver próprios papéis ou admin vê todos" on public.user_roles
  for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));
create policy "Admin concede papéis" on public.user_roles
  for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));
create policy "Admin revoga papéis" on public.user_roles
  for delete to authenticated using (public.has_role(auth.uid(), 'admin'));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nome, matricula, equipe, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nome', ''),
    coalesce(new.raw_user_meta_data->>'matricula', ''),
    coalesce(new.raw_user_meta_data->>'equipe', ''),
    new.email
  );
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin'), (new.id, 'servidor');
  end if;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- EQUIPES
create table public.equipes (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nome text not null,
  regiao text not null,
  created_at timestamptz not null default now()
);
grant select, insert on public.equipes to authenticated;
grant all on public.equipes to service_role;
alter table public.equipes enable row level security;
create policy "Servidores veem equipes" on public.equipes
  for select to authenticated using (public.is_servidor(auth.uid()));
create policy "Admin cria equipes" on public.equipes
  for insert to authenticated with check (public.has_role(auth.uid(), 'admin'));

-- COLETAS
create sequence public.coletas_codigo_seq;
create table public.coletas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default ('MTR-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.coletas_codigo_seq')::text, 5, '0')),
  equipe_id uuid not null references public.equipes(id),
  "timestamp" timestamptz not null default now(),
  localizacao text not null default '',
  latitude double precision not null,
  longitude double precision not null,
  tipo_residuo text not null check (tipo_residuo in ('reciclavel_seco', 'organico', 'volumoso', 'rcc', 'misto')),
  placa_veiculo text,
  status public.status_coleta not null default 'em_coleta',
  fotos jsonb not null default '[]'::jsonb,
  observacoes text,
  criado_por uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index coletas_status_idx on public.coletas(status);
create index coletas_timestamp_idx on public.coletas("timestamp" desc);
create index coletas_equipe_idx on public.coletas(equipe_id);
grant select, insert, update on public.coletas to authenticated;
grant all on public.coletas to service_role;
grant usage, select on sequence public.coletas_codigo_seq to authenticated, service_role;
alter table public.coletas enable row level security;
create policy "Servidores veem coletas" on public.coletas
  for select to authenticated using (public.is_servidor(auth.uid()));
create policy "Servidores registram coletas" on public.coletas
  for insert to authenticated with check (public.is_servidor(auth.uid()));
create policy "Servidores avançam status" on public.coletas
  for update to authenticated using (public.is_servidor(auth.uid())) with check (public.is_servidor(auth.uid()));

-- Coletas: imutabilidade e transições válidas
create or replace function public.validar_coleta()
returns trigger language plpgsql set search_path = public as $$
declare v_interno boolean := coalesce(current_setting('app.interno', true), '') = '1';
begin
  if tg_op = 'INSERT' then
    if not v_interno then new.status := 'em_coleta'; end if;
    return new;
  end if;
  if (to_jsonb(new) - 'status' - 'updated_at') <> (to_jsonb(old) - 'status' - 'updated_at') then
    raise exception 'Registro imutável: apenas o status da coleta pode avançar';
  end if;
  if new.status <> old.status and not v_interno
     and not (old.status = 'em_coleta' and new.status = 'em_transito') then
    raise exception 'Transição de status inválida: % -> %', old.status, new.status;
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger validar_coleta_trg before insert or update on public.coletas
  for each row execute function public.validar_coleta();

-- PESAGENS
create table public.pesagens (
  id uuid primary key default gen_random_uuid(),
  coleta_id uuid not null unique references public.coletas(id) on delete cascade,
  peso_bruto numeric(10,2) not null check (peso_bruto > 0),
  tara numeric(10,2) not null check (tara >= 0),
  peso_liquido numeric(10,2) generated always as (peso_bruto - tara) stored,
  foto_path text,
  registrado_por uuid default auth.uid(),
  created_at timestamptz not null default now(),
  constraint tara_menor_que_bruto check (tara < peso_bruto)
);
grant select, insert on public.pesagens to authenticated;
grant all on public.pesagens to service_role;
alter table public.pesagens enable row level security;
create policy "Servidores veem pesagens" on public.pesagens
  for select to authenticated using (public.is_servidor(auth.uid()));
create policy "Servidores registram pesagens" on public.pesagens
  for insert to authenticated with check (public.is_servidor(auth.uid()));

-- TRIAGEM
create table public.triagem (
  id uuid primary key default gen_random_uuid(),
  coleta_id uuid not null unique references public.coletas(id) on delete cascade,
  unidade text not null,
  papel numeric(10,2) not null default 0 check (papel >= 0),
  plastico numeric(10,2) not null default 0 check (plastico >= 0),
  vidro numeric(10,2) not null default 0 check (vidro >= 0),
  metal numeric(10,2) not null default 0 check (metal >= 0),
  organicos numeric(10,2) not null default 0 check (organicos >= 0),
  rejeito numeric(10,2) not null default 0 check (rejeito >= 0),
  foto_path text,
  registrado_por uuid default auth.uid(),
  created_at timestamptz not null default now()
);
grant select, insert on public.triagem to authenticated;
grant all on public.triagem to service_role;
alter table public.triagem enable row level security;
create policy "Servidores veem triagem" on public.triagem
  for select to authenticated using (public.is_servidor(auth.uid()));
create policy "Servidores registram triagem" on public.triagem
  for insert to authenticated with check (public.is_servidor(auth.uid()));

-- DESTINACAO
create table public.destinacao (
  id uuid primary key default gen_random_uuid(),
  coleta_id uuid not null unique references public.coletas(id) on delete cascade,
  entidade_recebedora text not null,
  tipo_destinacao text not null default 'reciclagem' check (tipo_destinacao in ('reciclagem', 'compostagem', 'cooperativa', 'aterro')),
  comprovante_url text,
  registrado_por uuid default auth.uid(),
  created_at timestamptz not null default now()
);
grant select, insert on public.destinacao to authenticated;
grant all on public.destinacao to service_role;
alter table public.destinacao enable row level security;
create policy "Servidores veem destinação" on public.destinacao
  for select to authenticated using (public.is_servidor(auth.uid()));
create policy "Servidores registram destinação" on public.destinacao
  for insert to authenticated with check (public.is_servidor(auth.uid()));

-- Ordem do fluxo de rastreabilidade
create or replace function public.validar_etapa()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_status public.status_coleta;
begin
  select status into v_status from public.coletas where id = new.coleta_id;
  if v_status is null then raise exception 'Coleta não encontrada'; end if;
  if tg_table_name = 'pesagens' and v_status not in ('em_coleta', 'em_transito') then
    raise exception 'Pesagem só pode ser registrada antes da triagem';
  elsif tg_table_name = 'triagem' then
    if v_status <> 'em_transito' then raise exception 'A coleta precisa estar Em Trânsito para ser triada'; end if;
    if not exists (select 1 from public.pesagens where coleta_id = new.coleta_id) then
      raise exception 'Registre a pesagem antes da triagem';
    end if;
  elsif tg_table_name = 'destinacao' and v_status <> 'triado' then
    raise exception 'A coleta precisa estar Triada para ser destinada';
  end if;
  return new;
end $$;

create trigger validar_etapa_trg before insert on public.pesagens for each row execute function public.validar_etapa();
create trigger validar_etapa_trg before insert on public.triagem for each row execute function public.validar_etapa();
create trigger validar_etapa_trg before insert on public.destinacao for each row execute function public.validar_etapa();

create or replace function public.avancar_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform set_config('app.interno', '1', true);
  if tg_table_name = 'triagem' then
    update public.coletas set status = 'triado' where id = new.coleta_id;
  elsif tg_table_name = 'destinacao' then
    update public.coletas set status = 'destinado' where id = new.coleta_id;
  end if;
  perform set_config('app.interno', '', true);
  return new;
end $$;

-- AUDITORIA BLOCKCHAIN
create sequence public.auditoria_bloco_seq;
create table public.auditoria_blockchain (
  bloco bigint primary key default nextval('public.auditoria_bloco_seq'),
  coleta_id uuid references public.coletas(id) on delete set null,
  tabela text not null,
  evento text not null,
  registro_id uuid not null,
  payload jsonb not null,
  autor uuid,
  hash_anterior text not null,
  hash text not null unique,
  created_at timestamptz not null default now()
);
create index auditoria_coleta_idx on public.auditoria_blockchain(coleta_id);
grant select on public.auditoria_blockchain to authenticated;
grant all on public.auditoria_blockchain to service_role;
alter table public.auditoria_blockchain enable row level security;
create policy "Servidores auditam a cadeia" on public.auditoria_blockchain
  for select to authenticated using (public.is_servidor(auth.uid()));

create or replace function public.bloquear_alteracao_auditoria()
returns trigger language plpgsql as $$
begin
  raise exception 'Bloco de auditoria imutável';
end $$;
create trigger auditoria_imutavel before update or delete on public.auditoria_blockchain
  for each row execute function public.bloquear_alteracao_auditoria();

create or replace function public.calcular_hash(_anterior text, _bloco bigint, _evento text, _payload jsonb, _ts timestamptz)
returns text language sql immutable set search_path = public, extensions as $$
  select encode(extensions.digest(
    _anterior || '|' || _bloco::text || '|' || _evento || '|' || _payload::text || '|' ||
    to_char(_ts at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US'), 'sha256'), 'hex')
$$;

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
      when 'destinacao' then 'DESTINACAO_FINAL' end;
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

create trigger a_auditoria after insert or update of status on public.coletas for each row execute function public.registrar_bloco();
create trigger a_auditoria after insert on public.pesagens for each row execute function public.registrar_bloco();
create trigger a_auditoria after insert on public.triagem for each row execute function public.registrar_bloco();
create trigger a_auditoria after insert on public.destinacao for each row execute function public.registrar_bloco();
create trigger b_status after insert on public.triagem for each row execute function public.avancar_status();
create trigger b_status after insert on public.destinacao for each row execute function public.avancar_status();

create or replace function public.verificar_cadeia()
returns table (total bigint, integros bigint, primeiro_bloco_invalido bigint, ultimo_hash text)
language plpgsql stable security invoker set search_path = public, extensions as $$
declare r record; v_prev text := repeat('0', 64); v_total bigint := 0; v_ok bigint := 0; v_bad bigint;
begin
  for r in select * from public.auditoria_blockchain order by bloco loop
    v_total := v_total + 1;
    if r.hash_anterior = v_prev and r.hash = public.calcular_hash(r.hash_anterior, r.bloco, r.evento, r.payload, r.created_at) then
      v_ok := v_ok + 1;
    elsif v_bad is null then
      v_bad := r.bloco;
    end if;
    v_prev := r.hash;
  end loop;
  return query select v_total, v_ok, v_bad, v_prev;
end $$;
grant execute on function public.verificar_cadeia() to authenticated;

-- Registro atômico de coleta + pesagem (uma ida ao banco)
create or replace function public.registrar_coleta(
  p_equipe_id uuid, p_localizacao text, p_latitude double precision, p_longitude double precision,
  p_tipo_residuo text, p_placa text, p_fotos jsonb, p_peso_bruto numeric, p_tara numeric,
  p_foto_pesagem text, p_observacoes text
) returns json language plpgsql security invoker set search_path = public as $$
declare v_coleta public.coletas; v_bloco public.auditoria_blockchain;
begin
  insert into public.coletas (equipe_id, localizacao, latitude, longitude, tipo_residuo, placa_veiculo, fotos, observacoes)
  values (p_equipe_id, coalesce(p_localizacao, ''), p_latitude, p_longitude, p_tipo_residuo, p_placa, coalesce(p_fotos, '[]'::jsonb), p_observacoes)
  returning * into v_coleta;

  insert into public.pesagens (coleta_id, peso_bruto, tara, foto_path)
  values (v_coleta.id, p_peso_bruto, p_tara, p_foto_pesagem);

  select * into v_bloco from public.auditoria_blockchain where coleta_id = v_coleta.id order by bloco desc limit 1;

  return json_build_object('id', v_coleta.id, 'codigo', v_coleta.codigo, 'bloco', v_bloco.bloco, 'hash', v_bloco.hash, 'hash_anterior', v_bloco.hash_anterior);
end $$;
grant execute on function public.registrar_coleta(uuid, text, double precision, double precision, text, text, jsonb, numeric, numeric, text, text) to authenticated;

-- Métricas agregadas (uma única consulta para o painel)
create or replace function public.metricas_painel()
returns json language sql stable security invoker set search_path = public as $$
  with hoje as (select (now() at time zone 'America/Sao_Paulo')::date as d),
  dias as (select generate_series((select d from hoje) - 13, (select d from hoje), interval '1 day')::date as dia),
  col as (
    select (c."timestamp" at time zone 'America/Sao_Paulo')::date as dia, sum(p.peso_liquido) as coletado
    from public.coletas c join public.pesagens p on p.coleta_id = c.id group by 1
  ),
  tri as (
    select (c."timestamp" at time zone 'America/Sao_Paulo')::date as dia,
      sum(t.papel + t.plastico + t.vidro + t.metal + t.organicos) as recuperado,
      sum(t.papel + t.plastico + t.vidro + t.metal + t.organicos + t.rejeito) as triado
    from public.coletas c join public.triagem t on t.coleta_id = c.id group by 1
  )
  select json_build_object(
    'status', (select coalesce(json_object_agg(status, n), '{}'::json) from (select status, count(*) as n from public.coletas group by status) s),
    'total_coletado', (select coalesce(sum(peso_liquido), 0) from public.pesagens),
    'materiais', (select json_build_object(
        'papel', coalesce(sum(papel), 0), 'plastico', coalesce(sum(plastico), 0), 'vidro', coalesce(sum(vidro), 0),
        'metal', coalesce(sum(metal), 0), 'organicos', coalesce(sum(organicos), 0), 'rejeito', coalesce(sum(rejeito), 0))
      from public.triagem),
    'serie', (select coalesce(json_agg(json_build_object('dia', d.dia, 'coletado', coalesce(col.coletado, 0),
        'recuperado', coalesce(tri.recuperado, 0), 'triado', coalesce(tri.triado, 0)) order by d.dia), '[]'::json)
      from dias d left join col on col.dia = d.dia left join tri on tri.dia = d.dia),
    'por_unidade', (select coalesce(json_agg(u order by u.unidade), '[]'::json) from (
        select unidade, count(*) as triagens,
          sum(papel + plastico + vidro + metal + organicos) as recuperado, sum(rejeito) as rejeito
        from public.triagem group by unidade) u)
  )
$$;
grant execute on function public.metricas_painel() to authenticated;

-- STORAGE: fotos e comprovantes (bucket privado "registros")
create policy "Servidores veem arquivos de registros" on storage.objects
  for select to authenticated using (bucket_id = 'registros' and public.is_servidor(auth.uid()));
create policy "Servidores enviam arquivos de registros" on storage.objects
  for insert to authenticated with check (bucket_id = 'registros' and public.is_servidor(auth.uid()));

-- REALTIME para o mapa operacional
alter publication supabase_realtime add table public.coletas;

-- DADOS DE EXEMPLO
insert into public.equipes (id, codigo, nome, regiao) values
  ('a1000000-0000-4000-8000-000000000001', 'EQ-01', 'Equipe Seletiva Asa Sul', 'Plano Piloto'),
  ('a1000000-0000-4000-8000-000000000002', 'EQ-02', 'Equipe Seletiva Asa Norte', 'Plano Piloto'),
  ('a1000000-0000-4000-8000-000000000003', 'EQ-03', 'Equipe Ceilândia Centro', 'Ceilândia'),
  ('a1000000-0000-4000-8000-000000000004', 'EQ-04', 'Equipe Taguatinga Norte', 'Taguatinga'),
  ('a1000000-0000-4000-8000-000000000005', 'EQ-05', 'Equipe Guará / SIA', 'Guará'),
  ('a1000000-0000-4000-8000-000000000006', 'EQ-06', 'Equipe Volumosos Sobradinho', 'Sobradinho');

insert into public.coletas (id, equipe_id, "timestamp", localizacao, latitude, longitude, tipo_residuo, placa_veiculo) values
  ('c1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000001', now() - interval '9 days 3 hours', 'SQS 308 — Asa Sul', -15.8165, -47.9030, 'reciclavel_seco', 'JKL-4A21'),
  ('c1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000002', now() - interval '8 days 5 hours', 'SQN 410 — Asa Norte', -15.7600, -47.8790, 'reciclavel_seco', 'JKL-4B22'),
  ('c1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000003', now() - interval '7 days 2 hours', 'QNM 18 — Ceilândia', -15.8200, -48.1050, 'organico', 'PAZ-7C10'),
  ('c1000000-0000-4000-8000-000000000004', 'a1000000-0000-4000-8000-000000000004', now() - interval '6 days 4 hours', 'QNA 32 — Taguatinga', -15.8290, -48.0560, 'misto', 'PAZ-7D11'),
  ('c1000000-0000-4000-8000-000000000005', 'a1000000-0000-4000-8000-000000000005', now() - interval '5 days 1 hour', 'QE 26 — Guará II', -15.8250, -47.9790, 'reciclavel_seco', 'OVV-2E30'),
  ('c1000000-0000-4000-8000-000000000006', 'a1000000-0000-4000-8000-000000000006', now() - interval '4 days 6 hours', 'Quadra 12 — Sobradinho', -15.6520, -47.7910, 'volumoso', 'OVV-2F31'),
  ('c1000000-0000-4000-8000-000000000007', 'a1000000-0000-4000-8000-000000000001', now() - interval '3 days 2 hours', 'Sudoeste — CLSW 103', -15.7980, -47.9250, 'reciclavel_seco', 'JKL-4A21'),
  ('c1000000-0000-4000-8000-000000000008', 'a1000000-0000-4000-8000-000000000003', now() - interval '2 days 5 hours', 'Samambaia Sul — QR 302', -15.8780, -48.0870, 'organico', 'PAZ-7C10'),
  ('c1000000-0000-4000-8000-000000000009', 'a1000000-0000-4000-8000-000000000004', now() - interval '2 days 1 hour', 'Águas Claras — Av. Araucárias', -15.8390, -48.0270, 'reciclavel_seco', 'PAZ-7D11'),
  ('c1000000-0000-4000-8000-000000000010', 'a1000000-0000-4000-8000-000000000005', now() - interval '1 day 3 hours', 'SIA Trecho 3', -15.8040, -47.9550, 'rcc', 'OVV-2E30'),
  ('c1000000-0000-4000-8000-000000000011', 'a1000000-0000-4000-8000-000000000002', now() - interval '20 hours', 'Cruzeiro Novo — Q. 1301', -15.7900, -47.9400, 'reciclavel_seco', 'JKL-4B22'),
  ('c1000000-0000-4000-8000-000000000012', 'a1000000-0000-4000-8000-000000000003', now() - interval '3 hours', 'Ceilândia Norte — QNN 7', -15.8050, -48.1100, 'misto', 'PAZ-7C10'),
  ('c1000000-0000-4000-8000-000000000013', 'a1000000-0000-4000-8000-000000000004', now() - interval '2 hours', 'Vicente Pires — Rua 8', -15.8030, -48.0300, 'reciclavel_seco', 'PAZ-7D11'),
  ('c1000000-0000-4000-8000-000000000014', 'a1000000-0000-4000-8000-000000000006', now() - interval '40 minutes', 'Lago Norte — SHIN QI 5', -15.7290, -47.8580, 'volumoso', 'OVV-2F31');

insert into public.pesagens (coleta_id, peso_bruto, tara) values
  ('c1000000-0000-4000-8000-000000000001', 9840, 7200),
  ('c1000000-0000-4000-8000-000000000002', 10120, 7200),
  ('c1000000-0000-4000-8000-000000000003', 13650, 8900),
  ('c1000000-0000-4000-8000-000000000004', 12400, 8900),
  ('c1000000-0000-4000-8000-000000000005', 9560, 7100),
  ('c1000000-0000-4000-8000-000000000006', 11800, 8400),
  ('c1000000-0000-4000-8000-000000000007', 9920, 7200),
  ('c1000000-0000-4000-8000-000000000008', 14100, 8900),
  ('c1000000-0000-4000-8000-000000000009', 10050, 7200),
  ('c1000000-0000-4000-8000-000000000010', 15300, 9800),
  ('c1000000-0000-4000-8000-000000000011', 9700, 7200),
  ('c1000000-0000-4000-8000-000000000012', 12950, 8900),
  ('c1000000-0000-4000-8000-000000000013', 9880, 7200),
  ('c1000000-0000-4000-8000-000000000014', 10900, 8400);

update public.coletas set status = 'em_transito'
where id in (
  'c1000000-0000-4000-8000-000000000001', 'c1000000-0000-4000-8000-000000000002', 'c1000000-0000-4000-8000-000000000003',
  'c1000000-0000-4000-8000-000000000004', 'c1000000-0000-4000-8000-000000000005', 'c1000000-0000-4000-8000-000000000006',
  'c1000000-0000-4000-8000-000000000007', 'c1000000-0000-4000-8000-000000000008', 'c1000000-0000-4000-8000-000000000009',
  'c1000000-0000-4000-8000-000000000010', 'c1000000-0000-4000-8000-000000000011');

insert into public.triagem (coleta_id, unidade, papel, plastico, vidro, metal, organicos, rejeito) values
  ('c1000000-0000-4000-8000-000000000001', 'CT Asa Sul', 980, 720, 310, 160, 0, 470),
  ('c1000000-0000-4000-8000-000000000002', 'CT Asa Sul', 1040, 790, 280, 190, 0, 620),
  ('c1000000-0000-4000-8000-000000000003', 'Usina de Compostagem Asa Sul', 0, 120, 0, 30, 3900, 700),
  ('c1000000-0000-4000-8000-000000000004', 'CT Ceilândia', 620, 540, 210, 140, 1300, 690),
  ('c1000000-0000-4000-8000-000000000005', 'CT Estrutural', 870, 690, 240, 210, 0, 450),
  ('c1000000-0000-4000-8000-000000000006', 'CT Estrutural', 400, 300, 120, 980, 0, 1600),
  ('c1000000-0000-4000-8000-000000000007', 'CT Asa Sul', 1010, 760, 290, 170, 0, 490),
  ('c1000000-0000-4000-8000-000000000008', 'Usina de Compostagem Asa Sul', 0, 150, 0, 40, 4300, 710);

insert into public.destinacao (coleta_id, entidade_recebedora, tipo_destinacao) values
  ('c1000000-0000-4000-8000-000000000001', 'Cooperativa Renascer do Cerrado', 'cooperativa'),
  ('c1000000-0000-4000-8000-000000000002', 'Associação Recicla DF', 'reciclagem'),
  ('c1000000-0000-4000-8000-000000000003', 'Compostagem Verde Vida', 'compostagem'),
  ('c1000000-0000-4000-8000-000000000004', 'Cooperativa Renascer do Cerrado', 'cooperativa'),
  ('c1000000-0000-4000-8000-000000000005', 'Associação Recicla DF', 'reciclagem');