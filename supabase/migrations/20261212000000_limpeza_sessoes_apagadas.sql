-- Limpeza automática do banco: sessões apagadas há mais de 30 dias saem de vez.
--
-- Quando uma sessão é excluída (ou quando o site junta blocos antigos do timer), a linha
-- fica marcada como apagado = true, para os outros aparelhos da pessoa também apagarem.
-- Depois de 30 dias todos os aparelhos já receberam a exclusão, então a linha pode sair.
-- Roda todo dia às 03:30 (UTC) com o pg_cron do Supabase.

-- ATENÇÃO: rode no projeto do site, o mesmo de js/nuvem.js (bcdstwkopsmjeeducnyb.supabase.co).
do $$
begin
  if to_regclass('public.sessoes') is null then
    raise exception 'Tabela public.sessoes não existe neste projeto. Rode este arquivo no projeto bcdstwkopsmjeeducnyb (o que o site usa em js/nuvem.js).';
  end if;
end $$;

create extension if not exists pg_cron;

create or replace function public.limpar_sessoes_apagadas(dias integer default 30)
returns integer
language sql
security definer
set search_path = public
as $$
  with apagadas as (
    delete from public.sessoes
    where apagado = true
      and atualizado_em < now() - make_interval(days => dias)
    returning 1
  )
  select count(*)::integer from apagadas;
$$;

-- Só o agendador (e quem administra o banco) chama esta função.
revoke all on function public.limpar_sessoes_apagadas(integer) from public, anon, authenticated;

select cron.unschedule('limpar-sessoes-apagadas')
where exists (select 1 from cron.job where jobname = 'limpar-sessoes-apagadas');

select cron.schedule('limpar-sessoes-apagadas', '30 3 * * *', $$select public.limpar_sessoes_apagadas(30);$$);
