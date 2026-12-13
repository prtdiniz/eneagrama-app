-- App Eneagrama: esquema inicial
-- Todas as escritas passam pelo servidor (chave service_role). O navegador só lê os próprios dados (RLS).

create table public.instituicoes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo text not null default 'empresa' check (tipo in ('empresa', 'escola')),
  gestor_email text not null,
  codigo_convite text not null unique,
  creditos integer not null default 0 check (creditos >= 0),
  contexto text not null default 'empresa',
  criada_em timestamptz not null default now()
);
create index on public.instituicoes (lower(gestor_email));

create table public.avaliacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  instituicao_id uuid references public.instituicoes (id) on delete set null,
  pessoa jsonb not null,                         -- nome, tratamento, faixa, contexto, papel, objetivo
  respostas jsonb not null default '{}'::jsonb,  -- lik, par, tb
  resultado jsonb,                               -- saída de calcular()
  status text not null default 'em_andamento' check (status in ('em_andamento', 'desempate', 'concluida')),
  liberado boolean not null default false,       -- relatório completo liberado
  liberado_por text check (liberado_por in ('pagamento', 'credito', 'admin')),
  consentimento_em timestamptz not null,
  criada_em timestamptz not null default now(),
  concluida_em timestamptz
);
create index on public.avaliacoes (user_id);
create index on public.avaliacoes (instituicao_id);

create table public.relatorios (
  id uuid primary key default gen_random_uuid(),
  avaliacao_id uuid not null references public.avaliacoes (id) on delete cascade,
  versao text not null check (versao in ('gratuito', 'completo')),
  conteudo jsonb not null,
  origem text not null check (origem in ('ia', 'base')),
  erros jsonb,
  criado_em timestamptz not null default now(),
  unique (avaliacao_id, versao)
);

create table public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  stripe_session_id text not null unique,
  tipo text not null check (tipo in ('relatorio', 'creditos')),
  avaliacao_id uuid references public.avaliacoes (id) on delete set null,
  instituicao_id uuid references public.instituicoes (id) on delete set null,
  quantidade integer not null default 1,
  valor_centavos integer not null,
  status text not null default 'pendente' check (status in ('pendente', 'pago', 'falhou')),
  criado_em timestamptz not null default now(),
  pago_em timestamptz
);

-- Consome 1 crédito da instituição de forma atômica e libera a avaliação. Retorna true se liberou.
create or replace function public.consumir_credito(p_avaliacao uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_inst uuid; v_ok boolean;
begin
  select instituicao_id into v_inst from avaliacoes where id = p_avaliacao and not liberado for update;
  if v_inst is null then return false; end if;
  update instituicoes set creditos = creditos - 1 where id = v_inst and creditos > 0 returning true into v_ok;
  if v_ok then
    update avaliacoes set liberado = true, liberado_por = 'credito' where id = p_avaliacao;
    return true;
  end if;
  return false;
end $$;

-- Confirma um pagamento uma única vez (idempotente para reentregas do webhook).
create or replace function public.confirmar_pagamento(p_session text) returns setof public.pagamentos
language plpgsql security definer set search_path = public as $$
begin
  return query update pagamentos set status = 'pago', pago_em = now()
    where stripe_session_id = p_session and status <> 'pago' returning *;
end $$;

create or replace function public.adicionar_creditos(p_inst uuid, p_qtd integer) returns void
language sql security definer set search_path = public as $$
  update instituicoes set creditos = creditos + p_qtd where id = p_inst;
$$;

revoke execute on function public.consumir_credito(uuid) from public, anon, authenticated;
revoke execute on function public.confirmar_pagamento(text) from public, anon, authenticated;
revoke execute on function public.adicionar_creditos(uuid, integer) from public, anon, authenticated;

alter table public.instituicoes enable row level security;
alter table public.avaliacoes enable row level security;
alter table public.relatorios enable row level security;
alter table public.pagamentos enable row level security;

create policy "pessoa lê as próprias avaliações" on public.avaliacoes
  for select using (auth.uid() = user_id);
create policy "pessoa lê os próprios relatórios" on public.relatorios
  for select using (exists (select 1 from public.avaliacoes a where a.id = avaliacao_id and a.user_id = auth.uid()));
-- instituicoes e pagamentos: sem políticas, acessados só pelo servidor.
