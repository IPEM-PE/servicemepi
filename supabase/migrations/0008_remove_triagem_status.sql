-- Remove o status TRIAGEM do fluxo. Agora o chamado vai direto de NOVO
-- para EM_ATENDIMENTO no momento em que é atribuído a um técnico — a
-- própria atribuição já é o "estamos cuidando disso" (ver seção sobre
-- "Atendente" na tela de detalhe do chamado).
--
-- Chamados que estavam parados em TRIAGEM voltam para NOVO (nenhum
-- trabalho de fato havia começado nesse status).

update tickets set status = 'NOVO' where status = 'TRIAGEM';

alter table tickets drop constraint if exists tickets_status_check;

alter table tickets
  add constraint tickets_status_check
  check (status in ('NOVO','EM_ATENDIMENTO','AGUARDANDO_USUARIO','RESOLVIDO','FECHADO','CANCELADO'));
