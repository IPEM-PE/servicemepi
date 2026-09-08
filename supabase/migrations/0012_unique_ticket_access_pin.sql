-- Um solicitante acompanha o chamado apenas pelo PIN. Para isso, cada PIN
-- precisa identificar no máximo um chamado, inclusive quando o protocolo
-- não é informado na consulta pública.

do $$
begin
  if (select count(*) from tickets) > 10000 then
    raise exception 'Não é possível usar PIN único de 4 dígitos com mais de 10.000 chamados.';
  end if;
end;
$$;

create or replace function assign_unique_ticket_access_pin()
returns trigger
language plpgsql
as $$
declare
  candidate text;
begin
  if tg_op = 'INSERT' or new.access_pin is null then
    -- Serializa a geração para impedir colisões entre dois chamados criados
    -- simultaneamente.
    perform pg_advisory_xact_lock(94621012);

    loop
      candidate := generate_access_pin();
      exit when not exists (
        select 1 from tickets where access_pin = candidate
      );
    end loop;

    new.access_pin := candidate;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_unique_ticket_access_pin on tickets;
create trigger trg_unique_ticket_access_pin
before insert or update of access_pin on tickets
for each row execute function assign_unique_ticket_access_pin();

-- Preserva os PINs já únicos; somente os duplicados recebem outro valor
-- antes de criar a restrição única.
with duplicated as (
  select id,
         row_number() over (partition by access_pin order by created_at, id) as position
  from tickets
)
update tickets
set access_pin = null
where id in (select id from duplicated where position > 1);

create unique index if not exists idx_tickets_access_pin_unique
on tickets (access_pin);
