-- Permite que o solicitante (sem conta) participe da conversa do chamado.
-- Comentários da equipe continuam vinculados ao perfil autenticado; os do
-- solicitante guardam apenas o nome informado na abertura do chamado.
alter table ticket_comments
  add column if not exists author_type text not null default 'staff'
    check (author_type in ('staff', 'requester')),
  add column if not exists author_name text;

alter table ticket_comments
  alter column author_id drop not null;

alter table ticket_comments
  add constraint ticket_comments_requester_author_check check (
    (author_type = 'staff' and author_id is not null)
    or (author_type = 'requester' and author_id is null and char_length(author_name) between 2 and 120)
  );
