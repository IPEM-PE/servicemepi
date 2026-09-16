-- Muda três coisas no chamado:
--   1. O setor de origem passa a ser texto livre: o solicitante digita o seu
--      setor em vez de escolher de uma lista cadastrada pelo Admin.
--   2. Adiciona a sede de origem (lista fixa das unidades atendidas).
--   3. Remove a categoria "Sistemas" das opções do formulário.

-- =========================================================
-- 1. Setor em texto livre
-- =========================================================

alter table tickets add column if not exists department_name text;

-- Chamados antigos mantêm o nome do setor que já estava cadastrado — nada de
-- histórico se perde (o nome é copiado antes de a coluna virar obrigatória).
update tickets t
set department_name = d.name
from departments d
where t.department_id = d.id
  and t.department_name is null;

update tickets
set department_name = 'Não informado'
where department_name is null or char_length(btrim(department_name)) < 2;

alter table tickets alter column department_name set not null;

alter table tickets drop constraint if exists tickets_department_name_check;
alter table tickets add constraint tickets_department_name_check
  check (char_length(btrim(department_name)) between 2 and 120);

-- department_id deixa de ser exigido: os chamados novos guardam o setor como
-- texto (department_name) e não apontam mais para a tabela departments. A
-- coluna continua existindo apenas como registro dos chamados antigos — a
-- tabela departments segue em uso pelos perfis de usuário (ver /departments).
alter table tickets alter column department_id drop not null;

-- =========================================================
-- 2. Sede de origem
-- =========================================================
-- Chamados anteriores a esta migração ficam com branch nulo (a informação
-- nunca existiu); os novos são obrigatórios no formulário e validados aqui.

alter table tickets add column if not exists branch text;

alter table tickets drop constraint if exists tickets_branch_check;
alter table tickets add constraint tickets_branch_check
  check (
    branch is null
    or branch in ('Sede Recife', 'Regional Suape', 'Regional Petrolina', 'Regional Caruaru')
  );

-- =========================================================
-- 3. Remove a categoria "Sistemas" das opções
-- =========================================================
-- Se já houver chamados usando a categoria, ela é apenas desativada (some do
-- formulário sem apagar o histórico, mesma regra da tela /categories); caso
-- contrário, é excluída de vez junto com suas subcategorias.

do $$
begin
  if exists (
    select 1
    from tickets t
    join categories c on c.id = t.category_id
    where c.name = 'Sistemas'
  ) then
    update categories set is_active = false where name = 'Sistemas';
  else
    delete from categories where name = 'Sistemas';
  end if;
end;
$$;
