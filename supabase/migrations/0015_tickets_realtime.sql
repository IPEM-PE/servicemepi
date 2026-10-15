-- Habilita Supabase Realtime na tabela de chamados.
--
-- O contador de notificações da aba (components/TicketNotifications.tsx) deixa
-- de depender apenas de polling: o navegador recebe o evento por WebSocket
-- assim que um chamado é criado ou muda de status, então o título da aba se
-- atualiza sozinho mesmo com a aba em segundo plano. Timers de aba oculta são
-- estrangulados (e depois congelados) pelo navegador, então polling puro não
-- dá conta desse caso — daí o push.
--
-- O Realtime respeita a RLS: cada usuário só recebe eventos das linhas que
-- pode ler, então o contador continua mostrando apenas a fila visível para o
-- papel dele. Nenhum dado de chamado trafega no payload usado pelo contador —
-- o cliente só usa o evento como aviso e reconfere o total no endpoint.
--
-- Idempotente: pode rodar mais de uma vez sem erro.

do $$
begin
  -- Em projeto Supabase hospedado a publicação já existe; o guarda cobre
  -- ambientes locais onde ela ainda não foi criada.
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    execute 'create publication supabase_realtime';
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tickets'
  ) then
    execute 'alter publication supabase_realtime add table public.tickets';
  end if;
end $$;
