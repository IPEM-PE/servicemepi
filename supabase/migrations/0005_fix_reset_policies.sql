-- Service MEPI — script de correção (rode isto se você já tinha aplicado
-- uma versão anterior do schema/RLS e está vendo erros como:
--   "new row violates row-level security policy for table tickets"
--   "null value in column requester_contact ... violates not-null constraint"
--
-- Isso acontece porque `create policy` não sobrescreve uma política já
-- existente com o mesmo nome — rodar os arquivos 0001/0002 de novo por
-- cima, sem remover as políticas antigas primeiro, falha silenciosamente
-- (ou aborta a transação) e deixa as regras antigas valendo.
--
-- Este script remove TODAS as políticas de RLS do schema public e recria
-- exatamente as que o projeto usa hoje, além de corrigir a coluna
-- requester_contact para aceitar nulo. É seguro rodar mais de uma vez.

-- =========================================================
-- 1. Corrigir a coluna requester_contact (opcional desde a última versão)
-- =========================================================

alter table tickets alter column requester_contact drop not null;

alter table tickets drop constraint if exists tickets_requester_contact_check;

alter table tickets
  add constraint tickets_requester_contact_check
  check (requester_contact is null or char_length(requester_contact) between 3 and 120);

-- =========================================================
-- 2. Recriar as funções auxiliares usadas pelas políticas
-- =========================================================

create or replace function has_role(uid uuid, role_name text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from user_roles ur
    join roles r on r.id = ur.role_id
    where ur.user_id = uid and r.name = role_name
  );
$$;

create or replace function is_staff(uid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select has_role(uid, 'admin') or has_role(uid, 'technician');
$$;

-- =========================================================
-- 3. Remover TODAS as políticas existentes no schema public
--    (independente do nome — cobre qualquer versão anterior)
-- =========================================================

do $$
declare
  pol record;
begin
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
  loop
    execute format('drop policy if exists %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  end loop;
end $$;

-- =========================================================
-- 4. Recriar as políticas atuais (idêntico a supabase/migrations/0002_rls.sql)
-- =========================================================

alter table profiles enable row level security;
alter table roles enable row level security;
alter table user_roles enable row level security;
alter table departments enable row level security;
alter table teams enable row level security;
alter table team_members enable row level security;
alter table categories enable row level security;
alter table subcategories enable row level security;
alter table tickets enable row level security;
alter table ticket_comments enable row level security;
alter table ticket_history enable row level security;
alter table ticket_attachments enable row level security;
alter table sla_policies enable row level security;
alter table ticket_sla enable row level security;
alter table business_calendar enable row level security;
alter table notifications enable row level security;
alter table admin_audit_log enable row level security;

create policy profiles_select on profiles for select
  using (id = auth.uid() or is_staff(auth.uid()));

create policy profiles_update_self on profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

create policy profiles_admin_all on profiles for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

create policy roles_select_all on roles for select using (is_staff(auth.uid()));

create policy user_roles_select on user_roles for select
  using (user_id = auth.uid() or is_staff(auth.uid()));

create policy user_roles_admin_write on user_roles for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

create policy departments_select on departments for select using (is_staff(auth.uid()));
create policy departments_admin_write on departments for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

create policy teams_select on teams for select using (is_staff(auth.uid()));
create policy teams_admin_write on teams for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

create policy team_members_select on team_members for select using (is_staff(auth.uid()));
create policy team_members_admin_write on team_members for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

create policy categories_select_all on categories for select using (true);
create policy categories_admin_write on categories for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

create policy subcategories_select_all on subcategories for select using (true);
create policy subcategories_admin_write on subcategories for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

create policy tickets_select on tickets for select
  using (is_staff(auth.uid()));

create policy tickets_insert on tickets for insert
  with check (is_staff(auth.uid()));

create policy tickets_update on tickets for update
  using (is_staff(auth.uid()))
  with check (is_staff(auth.uid()));

create policy comments_select on ticket_comments for select using (is_staff(auth.uid()));
create policy comments_insert on ticket_comments for insert
  with check (author_id = auth.uid() and is_staff(auth.uid()));

create policy history_select on ticket_history for select using (is_staff(auth.uid()));
create policy history_insert on ticket_history for insert with check (true);

create policy attachments_select on ticket_attachments for select using (is_staff(auth.uid()));
create policy attachments_insert on ticket_attachments for insert
  with check (is_staff(auth.uid()));

create policy sla_policies_select on sla_policies for select using (is_staff(auth.uid()));
create policy sla_policies_admin_write on sla_policies for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

create policy ticket_sla_select on ticket_sla for select using (is_staff(auth.uid()));
create policy ticket_sla_write on ticket_sla for all
  using (is_staff(auth.uid()))
  with check (is_staff(auth.uid()));

create policy business_calendar_select on business_calendar for select using (is_staff(auth.uid()));
create policy business_calendar_admin_write on business_calendar for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

create policy notifications_select on notifications for select
  using (user_id = auth.uid());

create policy notifications_update_own on notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy notifications_insert on notifications for insert with check (true);

create policy audit_select on admin_audit_log for select
  using (has_role(auth.uid(), 'admin'));

create policy audit_insert on admin_audit_log for insert
  with check (actor_id = auth.uid());

-- =========================================================
-- 5. Diagnóstico: confirme que o seu usuário logado tem papel atribuído.
--    Rode a consulta abaixo (troque o e-mail) — se não retornar nenhuma
--    linha, é por isso que o /tickets/new dava erro de RLS: seu usuário
--    não tinha 'admin' nem 'technician' em user_roles.
-- =========================================================

-- select p.email, r.name as papel
-- from profiles p
-- join user_roles ur on ur.user_id = p.id
-- join roles r on r.id = ur.role_id
-- where p.email = 'seu-email@orgao.gov.br';

-- Se não aparecer nada, atribua o papel manualmente:

-- insert into user_roles (user_id, role_id)
-- select p.id, r.id
-- from profiles p, roles r
-- where p.email = 'seu-email@orgao.gov.br' and r.name = 'admin'
-- on conflict do nothing;
