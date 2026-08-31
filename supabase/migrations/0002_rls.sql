-- Service MEPI — Row Level Security
-- Só Admin e Técnico têm conta no sistema. O solicitante não loga — ele é
-- identificado por texto livre (requester_name/requester_contact) no
-- próprio chamado, criado a partir do formulário público (sem RLS: essa
-- rota usa a service_role no backend, ver app/api/public/tickets).

-- =========================================================
-- Funções auxiliares (security definer, reutilizadas nas políticas)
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
-- Habilitar RLS em todas as tabelas de negócio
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
alter table public_request_log enable row level security;
-- Sem políticas propositalmente: só a service_role (usada em
-- lib/rateLimit.ts) acessa esta tabela — nenhum usuário comum precisa.

-- =========================================================
-- profiles — só quem está logado (sempre staff) pode ver/editar
-- =========================================================

create policy profiles_select on profiles for select
  using (id = auth.uid() or is_staff(auth.uid()));

create policy profiles_update_self on profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

create policy profiles_admin_all on profiles for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

-- =========================================================
-- roles / user_roles
-- =========================================================

create policy roles_select_all on roles for select using (is_staff(auth.uid()));

create policy user_roles_select on user_roles for select
  using (user_id = auth.uid() or is_staff(auth.uid()));

create policy user_roles_admin_write on user_roles for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

-- =========================================================
-- departments / teams / team_members (não usados no MVP, mantidos para
-- evolução futura — leitura restrita à equipe, escrita só Admin)
-- =========================================================

create policy departments_select_all on departments for select using (true);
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

-- =========================================================
-- categories / subcategories — leitura para a equipe, escrita só Admin.
-- (O formulário público lê categorias com a anon key antes de logar —
-- por isso a leitura também é liberada para usuários não autenticados.)
-- =========================================================

create policy categories_select_all on categories for select using (true);
create policy categories_admin_write on categories for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

create policy subcategories_select_all on subcategories for select using (true);
create policy subcategories_admin_write on subcategories for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

-- =========================================================
-- tickets — só Admin/Técnico logados enxergam e alteram chamados.
-- A criação a partir do formulário público NÃO passa por aqui: usa a
-- service_role no backend (bypassa RLS), pois quem preenche o formulário
-- não tem sessão autenticada. Esta política cobre apenas o uso dentro
-- do painel (staff registrando/gerenciando chamados).
-- =========================================================

create policy tickets_select on tickets for select
  using (is_staff(auth.uid()));

create policy tickets_insert on tickets for insert
  with check (is_staff(auth.uid()));

create policy tickets_update on tickets for update
  using (is_staff(auth.uid()))
  with check (is_staff(auth.uid()));

-- =========================================================
-- ticket_comments / ticket_history / ticket_attachments / ticket_sla
-- — visibilidade e escrita restritas à equipe (Admin/Técnico).
-- =========================================================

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

-- =========================================================
-- notifications — cada usuário só vê as suas
-- =========================================================

create policy notifications_select on notifications for select
  using (user_id = auth.uid());

create policy notifications_update_own on notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy notifications_insert on notifications for insert with check (true);

-- =========================================================
-- admin_audit_log
-- =========================================================

create policy audit_select on admin_audit_log for select
  using (has_role(auth.uid(), 'admin'));

create policy audit_insert on admin_audit_log for insert
  with check (actor_id = auth.uid());
