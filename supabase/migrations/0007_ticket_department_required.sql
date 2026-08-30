-- Torna o setor de origem do chamado obrigatório. Chamados antigos, criados
-- antes dessa exigência, recebem automaticamente um setor "Não informado"
-- (criado se ainda não existir) para não travar a migração.

insert into departments (name)
select 'Não informado'
where not exists (select 1 from departments where name = 'Não informado');

update tickets
set department_id = (select id from departments where name = 'Não informado')
where department_id is null;

alter table tickets alter column department_id set not null;
