-- Craque da partida: quem jogou vota no melhor jogador do jogo.
-- Voto secreto (cada um só vê o próprio), de quando o jogo começa até 48 horas depois.
-- Só quem estava escalado (presencas.time preenchido) vota e pode ser votado; ninguém vota em si mesmo.

create table public.votos_craque (
  jogo_id    uuid not null references public.jogos(id) on delete cascade,
  eleitor_id uuid not null references public.jogadores(id) on delete cascade,
  votado_id  uuid not null references public.jogadores(id) on delete cascade,
  votado_em  timestamptz not null default now(),
  primary key (jogo_id, eleitor_id),
  check (eleitor_id <> votado_id)
);

create index votos_craque_votado on public.votos_craque (jogo_id, votado_id);

alter table public.votos_craque enable row level security;

create policy "jogador ve o proprio voto" on public.votos_craque
  for select to authenticated using (eleitor_id = public.meu_jogador_id());
create policy "jogador vota" on public.votos_craque
  for insert to authenticated with check (eleitor_id = public.meu_jogador_id());
create policy "jogador troca o proprio voto" on public.votos_craque
  for update to authenticated
  using (eleitor_id = public.meu_jogador_id())
  with check (eleitor_id = public.meu_jogador_id());

-- Regras do voto, com mensagens para a tela.
create or replace function public.validar_voto_craque()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
declare j record;
begin
  if tg_op = 'UPDATE' then
    new.jogo_id := old.jogo_id;
    new.eleitor_id := old.eleitor_id;
  end if;
  select data_hora, times_publicados into j from public.jogos where id = new.jogo_id;
  if not found or not j.times_publicados then
    raise exception 'A votação só abre depois que os times são publicados';
  end if;
  if now() < j.data_hora then
    raise exception 'A votação abre quando o jogo começa';
  end if;
  if now() > j.data_hora + interval '48 hours' then
    raise exception 'A votação do craque deste jogo já foi encerrada';
  end if;
  if not exists (select 1 from public.presencas p
                 where p.jogo_id = new.jogo_id and p.jogador_id = new.eleitor_id and p.time is not null) then
    raise exception 'Só quem jogou pode votar no craque';
  end if;
  if new.votado_id = new.eleitor_id then
    raise exception 'Não vale votar em si mesmo';
  end if;
  if not exists (select 1 from public.presencas p
                 where p.jogo_id = new.jogo_id and p.jogador_id = new.votado_id and p.time is not null) then
    raise exception 'Esse jogador não estava escalado neste jogo';
  end if;
  new.votado_em := now();
  return new;
end $$;

create trigger validar_voto_craque
  before insert or update on public.votos_craque
  for each row execute function public.validar_voto_craque();

-- Resultado só das votações encerradas, sem dizer quem votou em quem.
create or replace function public.craques(inicio timestamptz, fim timestamptz)
returns table(jogo_id uuid, jogador_id uuid, votos integer)
language sql
stable
security definer
set search_path to ''
as $$
  select v.jogo_id, v.votado_id, count(*)::int
  from public.votos_craque v
  join public.jogos j on j.id = v.jogo_id
  where public.meu_jogador_id() is not null
    and j.data_hora >= inicio and j.data_hora < fim
    and now() > j.data_hora + interval '48 hours'
  group by v.jogo_id, v.votado_id
$$;

-- Quantos já votaram num jogo (para a votação em andamento).
create or replace function public.total_votos_craque(jogo uuid)
returns integer
language sql
stable
security definer
set search_path to ''
as $$
  select count(*)::int from public.votos_craque v
  where v.jogo_id = jogo and public.meu_jogador_id() is not null
$$;

revoke execute on function public.validar_voto_craque() from public, anon;
revoke execute on function public.craques(timestamptz, timestamptz) from public, anon;
revoke execute on function public.total_votos_craque(uuid) from public, anon;
grant execute on function public.craques(timestamptz, timestamptz) to authenticated;
grant execute on function public.total_votos_craque(uuid) to authenticated;
