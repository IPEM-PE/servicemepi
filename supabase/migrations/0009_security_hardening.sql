-- Adiciona: PIN de acesso do chamado, troca obrigatória de senha no
-- primeiro login, log anti-abuso das rotas públicas, e o bucket de
-- armazenamento dos anexos.

-- 1) PIN de acesso (protocolo + PIN autorizam a consulta em /acompanhar)
create or replace function generate_access_pin()
returns text
language sql
as $$
  select lpad((floor(random() * 10000))::int::text, 4, '0');
$$;

alter table tickets add column if not exists access_pin text;
update tickets set access_pin = generate_access_pin() where access_pin is null;
alter table tickets alter column access_pin set not null;
alter table tickets alter column access_pin set default generate_access_pin();

-- 2) Troca obrigatória de senha no primeiro acesso — só para contas NOVAS
-- daqui pra frente; usuários que já existem não são forçados de surpresa.
alter table profiles add column if not exists must_change_password boolean not null default true;
update profiles set must_change_password = false;

-- 3) Log de requisições públicas (anti-abuso / rate limiting)
create table if not exists public_request_log (
  id uuid primary key default gen_random_uuid(),
  ip text not null,
  endpoint text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_public_request_log_lookup on public_request_log (ip, endpoint, created_at);
alter table public_request_log enable row level security;
-- Sem políticas propositalmente — só a service_role acessa esta tabela.

-- 4) Bucket de anexos
insert into storage.buckets (id, name, public)
values ('ticket-attachments', 'ticket-attachments', false)
on conflict (id) do nothing;
