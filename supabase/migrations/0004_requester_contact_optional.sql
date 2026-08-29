-- Torna o contato do solicitante (e-mail/telefone) opcional.
-- Rode este arquivo só se você já tinha aplicado 0001_schema.sql antes
-- desta mudança. Quem ainda vai aplicar as migrações do zero pode pular
-- este arquivo — 0001_schema.sql já vem sem essa exigência.

alter table tickets alter column requester_contact drop not null;

alter table tickets drop constraint if exists tickets_requester_contact_check;

alter table tickets
  add constraint tickets_requester_contact_check
  check (requester_contact is null or char_length(requester_contact) between 3 and 120);
