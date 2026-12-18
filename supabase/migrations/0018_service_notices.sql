-- Avisos públicos de indisponibilidade editados pela equipe de TI.
create table service_notices (
  id boolean primary key default true check (id = true),
  unavailable_systems text[] not null default '{}',
  other_notices text not null default '',
  updated_at timestamptz not null default now()
);

insert into service_notices (id) values (true);

alter table service_notices enable row level security;

create policy service_notices_public_read on service_notices for select using (true);
create policy service_notices_staff_update on service_notices for update
  using (is_staff(auth.uid())) with check (is_staff(auth.uid()));

grant select on service_notices to anon, authenticated;
grant update on service_notices to authenticated;
