-- Preserva chamados, mensagens e auditoria quando uma conta da equipe é
-- excluída. O usuário de autenticação e seu profile somem, mas os registros
-- históricos continuam disponíveis sem apontar para uma conta removida.
update ticket_comments as comment
set author_name = profile.full_name
from profiles as profile
where comment.author_id = profile.id
  and comment.author_type = 'staff'
  and comment.author_name is null;

alter table tickets drop constraint if exists tickets_requester_id_fkey;
alter table tickets add constraint tickets_requester_id_fkey
  foreign key (requester_id) references profiles(id) on delete set null;

alter table tickets drop constraint if exists tickets_created_by_fkey;
alter table tickets add constraint tickets_created_by_fkey
  foreign key (created_by) references profiles(id) on delete set null;

alter table tickets drop constraint if exists tickets_assigned_to_fkey;
alter table tickets add constraint tickets_assigned_to_fkey
  foreign key (assigned_to) references profiles(id) on delete set null;

alter table ticket_comments drop constraint if exists ticket_comments_author_id_fkey;
alter table ticket_comments add constraint ticket_comments_author_id_fkey
  foreign key (author_id) references profiles(id) on delete set null;

alter table ticket_history drop constraint if exists ticket_history_actor_id_fkey;
alter table ticket_history add constraint ticket_history_actor_id_fkey
  foreign key (actor_id) references profiles(id) on delete set null;

alter table admin_audit_log drop constraint if exists admin_audit_log_actor_id_fkey;
alter table admin_audit_log add constraint admin_audit_log_actor_id_fkey
  foreign key (actor_id) references profiles(id) on delete set null;
