-- Adiciona o setor/departamento do solicitante ao chamado, e libera a
-- leitura de "departments" para o formulário público (mesma lógica já
-- usada em categories/subcategories).

alter table tickets add column if not exists department_id uuid references departments (id);

drop policy if exists departments_select on departments;
drop policy if exists departments_select_all on departments;

create policy departments_select_all on departments for select using (true);
