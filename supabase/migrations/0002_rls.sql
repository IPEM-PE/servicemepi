-- Service MEPI — Row Level Security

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

create or replace function is_team_member(uid uuid, tid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from team_members
    where user_id = uid and team_id = tid
  );
$$;

create or replace function same_department(uid uuid, other_user uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from profiles p1
    join profiles p2 on p1.department_id = p2.department_id
    where p1.id = uid and p2.id = other_user and p1.department_id is not null
  );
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

-- =========================================================
-- profiles
-- =========================================================

create policy profiles_select on profiles for select
  using (
    id = auth.uid()
    or has_role(auth.uid(), 'admin')
    or has_role(auth.uid(), 'manager')
    or has_role(auth.uid(), 'technician')
  );

create policy profiles_update_self on profiles for update
  using (id = auth.uid())
  with check (id = auth.uid());

create policy profiles_admin_all on profiles for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

-- =========================================================
-- roles / user_roles (leitura ampla, escrita só admin)
-- =========================================================

create policy roles_select_all on roles for select using (true);

create policy user_roles_select on user_roles for select
  using (
    user_id = auth.uid()
    or has_role(auth.uid(), 'admin')
    or has_role(auth.uid(), 'manager')
  );

create policy user_roles_admin_write on user_roles for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

-- =========================================================
-- departments / teams / team_members
-- =========================================================

create policy departments_select_all on departments for select using (true);
create policy departments_admin_write on departments for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

create policy teams_select_all on teams for select using (true);
create policy teams_admin_write on teams for insert
  with check (has_role(auth.uid(), 'admin') or has_role(auth.uid(), 'manager'));
create policy teams_admin_update on teams for update
  using (has_role(auth.uid(), 'admin') or has_role(auth.uid(), 'manager'))
  with check (has_role(auth.uid(), 'admin') or has_role(auth.uid(), 'manager'));
create policy teams_admin_delete on teams for delete
  using (has_role(auth.uid(), 'admin'));

create policy team_members_select on team_members for select using (true);
create policy team_members_write on team_members for all
  using (has_role(auth.uid(), 'admin') or has_role(auth.uid(), 'manager'))
  with check (has_role(auth.uid(), 'admin') or has_role(auth.uid(), 'manager'));

-- =========================================================
-- categories / subcategories (leitura ampla, escrita admin)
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
-- tickets
-- =========================================================

-- SELECT: solicitante vê os próprios; técnico vê da equipe (via team_members);
-- gestor vê do(s) time(s) que gerencia (aqui simplificado: mesmo departamento
-- do solicitante/atendente); admin vê tudo.
create policy tickets_select on tickets for select
  using (
    requester_id = auth.uid()
    or assigned_to = auth.uid()
    or has_role(auth.uid(), 'admin')
    or (has_role(auth.uid(), 'technician') and team_id is not null and is_team_member(auth.uid(), team_id))
    or (has_role(auth.uid(), 'manager') and (
      team_id is null
      or is_team_member(auth.uid(), team_id)
      or same_department(auth.uid(), requester_id)
    ))
  );

-- INSERT: qualquer usuário autenticado pode abrir chamado para si mesmo
create policy tickets_insert on tickets for insert
  with check (requester_id = auth.uid());

-- UPDATE: técnico/gestor/admin responsáveis podem alterar; solicitante
-- só pode fazer ações restritas (reabrir/cancelar) — refinar via API,
-- aqui a política permite update apenas a quem não é puramente solicitante,
-- exceto o próprio solicitante em seus chamados (para reabertura/cancelamento).
create policy tickets_update on tickets for update
  using (
    has_role(auth.uid(), 'admin')
    or (has_role(auth.uid(), 'manager') and (team_id is null or is_team_member(auth.uid(), team_id)))
    or (has_role(auth.uid(), 'technician') and (assigned_to = auth.uid() or (team_id is not null and is_team_member(auth.uid(), team_id))))
    or requester_id = auth.uid()
  )
  with check (
    has_role(auth.uid(), 'admin')
    or (has_role(auth.uid(), 'manager') and (team_id is null or is_team_member(auth.uid(), team_id)))
    or (has_role(auth.uid(), 'technician') and (assigned_to = auth.uid() or (team_id is not null and is_team_member(auth.uid(), team_id))))
    or requester_id = auth.uid()
  );

-- =========================================================
-- ticket_comments — espelha visibilidade do ticket; nota interna nunca
-- aparece para o solicitante puro.
-- =========================================================

create policy comments_select on ticket_comments for select
  using (
    exists (
      select 1 from tickets t
      where t.id = ticket_comments.ticket_id
      and (
        t.assigned_to = auth.uid()
        or has_role(auth.uid(), 'admin')
        or (has_role(auth.uid(), 'technician') and t.team_id is not null and is_team_member(auth.uid(), t.team_id))
        or (has_role(auth.uid(), 'manager') and (t.team_id is null or is_team_member(auth.uid(), t.team_id) or same_department(auth.uid(), t.requester_id)))
        or (t.requester_id = auth.uid() and ticket_comments.is_internal = false)
      )
    )
  );

create policy comments_insert on ticket_comments for insert
  with check (
    author_id = auth.uid()
    and exists (
      select 1 from tickets t
      where t.id = ticket_comments.ticket_id
      and (
        t.requester_id = auth.uid()
        or t.assigned_to = auth.uid()
        or has_role(auth.uid(), 'admin')
        or (has_role(auth.uid(), 'technician') and t.team_id is not null and is_team_member(auth.uid(), t.team_id))
        or (has_role(auth.uid(), 'manager') and (t.team_id is null or is_team_member(auth.uid(), t.team_id)))
      )
    )
    -- solicitante nunca pode marcar comentário como interno
    and (is_internal = false or has_role(auth.uid(), 'admin') or has_role(auth.uid(), 'manager') or has_role(auth.uid(), 'technician'))
  );

-- =========================================================
-- ticket_history — leitura espelha o ticket; escrita só via service role
-- (a API sempre grava histórico com o cliente autenticado do usuário,
-- então liberamos insert para quem pode ver/alterar o ticket).
-- =========================================================

create policy history_select on ticket_history for select
  using (
    exists (
      select 1 from tickets t
      where t.id = ticket_history.ticket_id
      and (
        t.requester_id = auth.uid()
        or t.assigned_to = auth.uid()
        or has_role(auth.uid(), 'admin')
        or (has_role(auth.uid(), 'technician') and t.team_id is not null and is_team_member(auth.uid(), t.team_id))
        or (has_role(auth.uid(), 'manager') and (t.team_id is null or is_team_member(auth.uid(), t.team_id)))
      )
    )
  );

create policy history_insert on ticket_history for insert
  with check (
    exists (
      select 1 from tickets t where t.id = ticket_history.ticket_id
    )
  );

-- =========================================================
-- ticket_attachments — mesma regra do ticket
-- =========================================================

create policy attachments_select on ticket_attachments for select
  using (
    exists (
      select 1 from tickets t
      where t.id = ticket_attachments.ticket_id
      and (
        t.requester_id = auth.uid()
        or t.assigned_to = auth.uid()
        or has_role(auth.uid(), 'admin')
        or (has_role(auth.uid(), 'technician') and t.team_id is not null and is_team_member(auth.uid(), t.team_id))
        or (has_role(auth.uid(), 'manager') and (t.team_id is null or is_team_member(auth.uid(), t.team_id)))
      )
    )
  );

create policy attachments_insert on ticket_attachments for insert
  with check (
    uploaded_by = auth.uid()
    and exists (
      select 1 from tickets t
      where t.id = ticket_attachments.ticket_id
      and (t.requester_id = auth.uid() or t.assigned_to = auth.uid() or has_role(auth.uid(), 'admin'))
    )
  );

-- =========================================================
-- sla_policies (leitura ampla, escrita admin)
-- =========================================================

create policy sla_policies_select on sla_policies for select using (true);
create policy sla_policies_admin_write on sla_policies for all
  using (has_role(auth.uid(), 'admin'))
  with check (has_role(auth.uid(), 'admin'));

create policy ticket_sla_select on ticket_sla for select
  using (
    exists (
      select 1 from tickets t
      where t.id = ticket_sla.ticket_id
      and (
        t.requester_id = auth.uid()
        or t.assigned_to = auth.uid()
        or has_role(auth.uid(), 'admin')
        or (has_role(auth.uid(), 'technician') and t.team_id is not null and is_team_member(auth.uid(), t.team_id))
        or (has_role(auth.uid(), 'manager') and (t.team_id is null or is_team_member(auth.uid(), t.team_id)))
      )
    )
  );

create policy ticket_sla_write on ticket_sla for all
  using (has_role(auth.uid(), 'admin') or has_role(auth.uid(), 'manager') or has_role(auth.uid(), 'technician'))
  with check (has_role(auth.uid(), 'admin') or has_role(auth.uid(), 'manager') or has_role(auth.uid(), 'technician'));

create policy business_calendar_select on business_calendar for select using (true);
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

create policy notifications_insert on notifications for insert
  with check (true);

-- =========================================================
-- admin_audit_log — leitura só gestor/admin, escrita ampla (a API decide
-- quando gravar; RLS garante que só entradas coerentes com o ator sejam
-- inseridas por usuários comuns, mas na prática só admin grava).
-- =========================================================

create policy audit_select on admin_audit_log for select
  using (has_role(auth.uid(), 'admin') or has_role(auth.uid(), 'manager'));

create policy audit_insert on admin_audit_log for insert
  with check (actor_id = auth.uid());
