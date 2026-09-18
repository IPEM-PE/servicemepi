-- Avaliação do solicitante após o chamado ser finalizado.

create table ticket_feedback (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null unique references tickets (id) on delete cascade,
  easy_to_use text not null check (easy_to_use in ('facil', 'mais_ou_menos', 'dificil')),
  problem_resolved text not null check (problem_resolved in ('sim', 'nao', 'em_parte')),
  why_text text check (why_text is null or char_length(why_text) between 1 and 2000),
  extra_text text check (extra_text is null or char_length(extra_text) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index idx_ticket_feedback_created_at on ticket_feedback (created_at desc);

alter table ticket_feedback enable row level security;

create policy ticket_feedback_staff_select on ticket_feedback for select
  using (is_staff(auth.uid()));
