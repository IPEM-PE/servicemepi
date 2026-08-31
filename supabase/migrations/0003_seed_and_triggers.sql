-- Service MEPI — trigger para criar profile automaticamente e dados iniciais

-- Sempre que um usuário é criado no Supabase Auth, cria o profile
-- correspondente. Só Admin e Técnico têm conta no Service MEPI — o papel é
-- sempre atribuído explicitamente pelo Admin no momento da criação
-- (ver app/api/users/route.ts), nunca por padrão automático aqui.
create or replace function handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_auth_user();

-- =========================================================
-- Categorias e subcategorias (taxonomia inicial sugerida, editável depois)
-- =========================================================

insert into categories (name) values
  ('Hardware'), ('Software'), ('Sistemas'), ('Acesso e Permissões'),
  ('Rede'), ('Impressoras'), ('Telefonia'), ('E-mail'), ('Segurança'), ('Outros');

insert into subcategories (category_id, name)
select c.id, s.name from categories c
join (values
  ('Hardware', 'Computador'), ('Hardware', 'Monitor'),
  ('Hardware', 'Periféricos'), ('Hardware', 'Notebook'),
  ('Software', 'Instalação'), ('Software', 'Erro/Bug'), ('Software', 'Atualização'),
  ('Sistemas', 'Sistema interno'), ('Sistemas', 'Acesso a sistema'),
  ('Acesso e Permissões', 'Criação de usuário'),
  ('Acesso e Permissões', 'Redefinição de senha'),
  ('Acesso e Permissões', 'Permissão de pasta/sistema'),
  ('Rede', 'Wi-Fi'), ('Rede', 'Cabo/Ponto de rede'), ('Rede', 'VPN'),
  ('Impressoras', 'Instalação'), ('Impressoras', 'Manutenção')
) as s(category_name, name) on s.category_name = c.name;

-- =========================================================
-- Política de SLA inicial (sugestão de mercado — confirmar com o gestor)
-- =========================================================

insert into sla_policies (priority, response_minutes, resolution_minutes) values
  ('CRITICA', 15, 120),
  ('ALTA', 60, 480),
  ('NORMAL', 240, 2880),
  ('BAIXA', 1440, 7200);

-- =========================================================
-- Bucket de armazenamento dos anexos (privado — nunca público)
-- =========================================================
-- Todo upload/download passa pela API do sistema usando a service_role
-- (ver app/api/**/attachments/**), então não é necessário criar políticas
-- de RLS em storage.objects: o controle de acesso é feito na própria rota
-- (checa se o usuário é staff, ou se o protocolo+PIN batem, antes de gerar
-- a signed URL ou aceitar o upload).

insert into storage.buckets (id, name, public)
values ('ticket-attachments', 'ticket-attachments', false)
on conflict (id) do nothing;
