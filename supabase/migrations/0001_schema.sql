-- Service MEPI — schema inicial (V1, sem integração Slack)
-- Extensões necessárias
create extension if not exists "pgcrypto";

-- =========================================================
-- Papéis e usuários
-- =========================================================

create table roles (
  id uuid primary key default gen_random_uuid(),
  name text unique not null check (name in ('requester','technician','manager','admin'))
);

insert into roles (name) values ('requester'), ('technician'), ('manager'), ('admin');

create table departments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text unique not null,
  department_id uuid references departments (id),
  is_active boolean not null default true,
  -- true para toda conta nova (criada pelo Admin) — força a troca da senha
  -- provisória no primeiro acesso (ver /change-password).
  must_change_password boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table user_roles (
  user_id uuid not null references profiles (id) on delete cascade,
  role_id uuid not null references roles (id) on delete cascade,
  primary key (user_id, role_id)
);

create table teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  department_id uuid references departments (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table team_members (
  team_id uuid not null references teams (id) on delete cascade,
  user_id uuid not null references profiles (id) on delete cascade,
  primary key (team_id, user_id)
);

-- =========================================================
-- Categorias
-- =========================================================

create table categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories (id) on delete cascade,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- =========================================================
-- Protocolo sequencial (reinicia por ano)
-- =========================================================

create table ticket_protocol_counters (
  year int primary key,
  last_value bigint not null default 0
);

create or replace function next_ticket_protocol()
returns text
language plpgsql
as $$
declare
  y int := extract(year from now())::int;
  n bigint;
begin
  insert into ticket_protocol_counters (year, last_value)
  values (y, 1)
  on conflict (year)
  do update set last_value = ticket_protocol_counters.last_value + 1
  returning last_value into n;

  return 'SD-' || y::text || '-' || lpad(n::text, 6, '0');
end;
$$;

-- =========================================================
-- Código de acesso do chamado (PIN de 4 dígitos)
-- =========================================================
-- Usado junto com o protocolo para autorizar a consulta pública em
-- /acompanhar — o protocolo sozinho é sequencial (previsível), então o PIN
-- aleatório evita que alguém "adivinhe" o andamento de chamados de outras
-- pessoas só incrementando o número do protocolo.

create or replace function generate_access_pin()
returns text
language sql
as $$
  select lpad((floor(random() * 10000))::int::text, 4, '0');
$$;

-- =========================================================
-- Chamados
-- =========================================================

create table tickets (
  id uuid primary key default gen_random_uuid(),
  protocol text unique not null default next_ticket_protocol(),
  access_pin text not null default generate_access_pin(),
  title text not null check (char_length(title) between 5 and 120),
  description text not null check (char_length(description) between 10 and 2000),
  category_id uuid not null references categories (id),
  subcategory_id uuid references subcategories (id),
  priority text not null default 'NORMAL' check (priority in ('CRITICA','ALTA','NORMAL','BAIXA')),
  status text not null default 'NOVO' check (
    status in ('NOVO','EM_ATENDIMENTO','AGUARDANDO_USUARIO','RESOLVIDO','FECHADO','CANCELADO')
  ),
  -- Quem abriu o chamado NÃO tem conta no sistema (só Admin e Técnico têm
  -- login) — o solicitante é identificado por nome/contato em texto livre,
  -- preenchidos no formulário público. requester_id fica reservado para uma
  -- eventual evolução futura (ex.: se um dia o solicitante passar a logar).
  requester_id uuid references profiles (id),
  requester_name text not null check (char_length(requester_name) between 2 and 120),
  requester_contact text check (requester_contact is null or char_length(requester_contact) between 3 and 120),
  -- setor/departamento de quem está solicitando (não é o time da TI que
  -- atende — é a área do órgão de origem do chamado).
  department_id uuid not null references departments (id),
  -- técnico/admin que registrou o chamado em nome do solicitante (ex.: ligação
  -- telefônica); nulo quando o chamado veio do formulário público.
  created_by uuid references profiles (id),
  assigned_to uuid references profiles (id),
  team_id uuid references teams (id),
  asset_tag text,
  source text not null default 'public' check (source in ('public','web','slack')),
  sla_breached boolean not null default false,
  resolved_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_tickets_status on tickets (status);
create index idx_tickets_requester on tickets (requester_id);
create index idx_tickets_assigned on tickets (assigned_to);
create index idx_tickets_created_at on tickets (created_at desc);

create table ticket_comments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references tickets (id) on delete cascade,
  author_id uuid not null references profiles (id),
  body text not null check (char_length(body) between 1 and 4000),
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_comments_ticket on ticket_comments (ticket_id);

create table ticket_history (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references tickets (id) on delete cascade,
  actor_id uuid references profiles (id),
  action text not null,
  from_value text,
  to_value text,
  created_at timestamptz not null default now()
);

create index idx_history_ticket on ticket_history (ticket_id);

create table ticket_attachments (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references tickets (id) on delete cascade,
  uploaded_by uuid references profiles (id),
  storage_path text not null,
  file_name text not null,
  mime_type text not null,
  size_bytes integer not null,
  source text not null default 'web' check (source in ('web','slack')),
  created_at timestamptz not null default now()
);

create index idx_attachments_ticket on ticket_attachments (ticket_id);

-- =========================================================
-- SLA
-- =========================================================

create table sla_policies (
  id uuid primary key default gen_random_uuid(),
  priority text not null unique check (priority in ('CRITICA','ALTA','NORMAL','BAIXA')),
  response_minutes integer not null,
  resolution_minutes integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table ticket_sla (
  ticket_id uuid primary key references tickets (id) on delete cascade,
  response_due_at timestamptz,
  resolution_due_at timestamptz,
  response_at timestamptz,
  paused_minutes integer not null default 0,
  paused_since timestamptz,
  breached boolean not null default false
);

create table business_calendar (
  holiday_date date primary key,
  description text
);

-- =========================================================
-- Notificações (canal web apenas nesta versão)
-- =========================================================

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  ticket_id uuid references tickets (id) on delete cascade,
  channel text not null default 'web' check (channel in ('web','slack')),
  type text not null,
  payload jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_notifications_user on notifications (user_id, read_at);

-- =========================================================
-- Auditoria administrativa
-- =========================================================

create table admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles (id),
  action text not null,
  entity text not null,
  entity_id text,
  from_value text,
  to_value text,
  created_at timestamptz not null default now()
);

-- =========================================================
-- Log de requisições públicas (anti-abuso)
-- =========================================================
-- Usado apenas pela service_role (nunca por usuário comum) para limitar
-- quantas vezes um mesmo IP pode chamar as rotas públicas (abertura de
-- chamado e consulta de andamento) em uma janela de tempo — ver lib/rateLimit.ts.

create table public_request_log (
  id uuid primary key default gen_random_uuid(),
  ip text not null,
  endpoint text not null,
  created_at timestamptz not null default now()
);

create index idx_public_request_log_lookup on public_request_log (ip, endpoint, created_at);

-- =========================================================
-- updated_at automático
-- =========================================================

create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated before update on profiles for each row execute function set_updated_at();
create trigger trg_departments_updated before update on departments for each row execute function set_updated_at();
create trigger trg_teams_updated before update on teams for each row execute function set_updated_at();
create trigger trg_categories_updated before update on categories for each row execute function set_updated_at();
create trigger trg_subcategories_updated before update on subcategories for each row execute function set_updated_at();
create trigger trg_tickets_updated before update on tickets for each row execute function set_updated_at();
create trigger trg_sla_policies_updated before update on sla_policies for each row execute function set_updated_at();
