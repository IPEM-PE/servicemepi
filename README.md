# Service MEPI — V1 (sem Slack)

Service Desk interno de TI. Esta versão implementa o MVP da especificação
**sem** o canal Slack: abertura e gestão de chamados 100% pela Web, com
Next.js + Supabase (Postgres, Auth, Storage) e Row Level Security.

A integração com Slack (seção 4/12 da especificação original) fica pronta
para ser adicionada depois: a regra de negócio já vive em `services/ticket/`,
separada das rotas web, exatamente para que um futuro handler do Slack
reaproveite as mesmas funções (`createTicket`, `assignTicket`, `changeStatus`,
`addComment`) sem duplicar lógica.

## O que está implementado

- Login (Supabase Auth, sem self-signup — contas criadas pelo Admin).
- Abertura de chamado pela Web, com geração automática de protocolo
  `SD-{ano}-{sequencial}`.
- Categorias/subcategorias (CRUD simples, Admin).
- Prioridade (Crítica/Alta/Normal/Baixa) — solicitante não escolhe Crítica.
- Máquina de estados completa (Novo → Triagem → Em Atendimento →
  Aguardando Usuário → Resolvido → Fechado, com Cancelado e reabertura),
  validada no backend (`services/ticket/stateMachine.ts`).
- Cálculo de SLA em horário comercial (08h–18h, seg-sex, com calendário de
  feriados), pausando em `AGUARDANDO_USUARIO`. Crítica conta 24/7.
- Comentários públicos e internos, histórico completo (`ticket_history`).
- Dashboard com os indicadores essenciais da seção 9 da especificação.
- RBAC (Solicitante/Técnico/Gestor/Admin) reforçado por RLS em **todas** as
  tabelas de negócio — dupla camada de proteção.
- Auditoria (histórico de chamados + `admin_audit_log`).

**Não incluído nesta V1** (ficam para depois, conforme roadmap):
integração Slack, anexos, relatórios exportáveis, notificação por e-mail,
escalonamento automático.

## Stack

Next.js 14 (App Router, TypeScript) · Supabase (Postgres + Auth) · Tailwind.

---

## 1. Rodando localmente

Você tem duas opções para o backend Supabase durante o desenvolvimento:
**(A) Supabase local via CLI** (recomendado — 100% offline, mais fiel ao
fluxo de migrações) ou **(B) um projeto Supabase na nuvem** (mais simples de
começar, sem precisar de Docker).

### Pré-requisitos

- Node.js 20+
- Para a opção A: Docker Desktop (ou compatível) instalado e rodando.

### Opção A — Supabase local (CLI + Docker)

```bash
# 1. Instalar dependências do projeto
npm install

# 2. Instalar a Supabase CLI (uma vez, globalmente)
npm install -g supabase

# 3. Subir o Supabase local (Postgres, Auth, Storage, Studio)
supabase start
```

Ao final, o comando imprime `API URL`, `anon key` e `service_role key`.
Copie-os para o `.env.local`:

```bash
cp .env.example .env.local
# edite .env.local com os valores impressos pelo `supabase start`
```

Aplique as migrações (schema + RLS + seed de categorias/SLA):

```bash
supabase db push
```

Crie o primeiro usuário Administrador (edite `SEED_ADMIN_EMAIL` /
`SEED_ADMIN_PASSWORD` no `.env.local` antes, se quiser outro e-mail/senha):

```bash
npm run seed
```

Rode a aplicação:

```bash
npm run dev
```

Acesse `http://localhost:3000`, faça login com o e-mail/senha do seed, e você
já pode abrir e gerenciar chamados. O Supabase Studio (útil para inspecionar
o banco) fica em `http://127.0.0.1:54323`.

### Opção B — Supabase na nuvem (mais simples, sem Docker)

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. Em **Project Settings → API**, copie `Project URL`, `anon public key` e
   `service_role key` para o `.env.local` (baseado em `.env.example`).
3. Em **Authentication → Providers**, confirme que "Email" está habilitado.
   Em **Authentication → Settings**, desabilite "Allow new users to sign up"
   (o app não tem self-signup — contas são criadas pelo Admin).
4. Aplique as migrações. Com a CLI instalada, sem precisar do `supabase
   start` local:
   ```bash
   supabase link --project-ref <seu-project-ref>
   supabase db push
   ```
   (o `project-ref` está na URL do projeto no painel do Supabase). Se
   preferir não instalar a CLI, cole o conteúdo dos 3 arquivos em
   `supabase/migrations/` (na ordem: `0001`, `0002`, `0003`) no
   **SQL Editor** do painel do Supabase e execute cada um.
5. Rode `npm run seed` (com as chaves do `.env.local` já apontando para o
   projeto na nuvem) para criar o Administrador.
6. `npm install && npm run dev`.

### Depois de logado como Admin

- Vá em **Usuários** e crie contas para Técnicos, Gestores e Solicitantes
  (não há cadastro público — é assim mesmo, por design, dado o contexto
  institucional).
- Vá em **Categorias** para revisar/ajustar a taxonomia (já vem com a
  sugestão inicial da especificação).
- Vá em **SLA** para confirmar os tempos de resposta/solução por prioridade
  (os valores iniciais são só um ponto de partida, não estão validados com
  o órgão).

---

## 2. Indo para produção no Supabase

1. **Crie um projeto de produção separado** do projeto de desenvolvimento
   (nunca reaproveite o mesmo projeto/dados de dev em produção).
2. Aplique as migrações nesse projeto (mesmo processo do passo 4 da Opção B
   acima: `supabase link` + `supabase db push`, ou colar o SQL no editor).
3. Em **Authentication → Settings**, mantenha "Allow new users to sign up"
   desabilitado, e configure a URL do site (`Site URL` /
   `Redirect URLs`) para a URL pública da sua aplicação em produção.
4. Rode `npm run seed` apontando `.env` para o projeto de produção, para
   criar o primeiro Administrador — depois troque a senha pelo próprio app
   (ainda não há tela de "esqueci minha senha" nesta V1; se precisar, use o
   painel do Supabase em **Authentication → Users** para resetar).
5. Faça o deploy do Next.js (Vercel é o caminho mais simples, mas qualquer
   plataforma compatível com Next.js serve, incluindo infraestrutura própria
   do órgão). Configure as variáveis de ambiente de produção
   (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`) diretamente nos secrets da plataforma —
   nunca commitadas.
6. **Nunca exponha `SUPABASE_SERVICE_ROLE_KEY` no cliente.** Ela só é usada
   em `app/api/users/route.ts` (criação de usuário) e em `scripts/seed.ts`,
   ambos código server-side.
7. Revise as políticas de RLS em `supabase/migrations/0002_rls.sql` junto
   com o time antes de ir ao ar — é o maior risco de segurança do projeto,
   como aponta a própria especificação. Teste com usuários de cada papel.

### Preparando o terreno para a V2 (Slack e além)

- A camada `services/ticket/` já concentra toda a regra de negócio. Quando
  for integrar o Slack, crie `slack/` (handlers Bolt) chamando essas mesmas
  funções — não reimplemente `createTicket`/`changeStatus` para o canal
  Slack.
- O schema já tem as colunas `source` (`web`/`slack`) e a tabela
  `ticket_attachments` com o mesmo campo, prontas para quando os anexos via
  thread do Slack forem implementados.
- `notifications` já suporta `channel = 'slack'`, mesmo sem nada
  escrevendo lá ainda.

---

## Estrutura do projeto

```text
app/
  login/                 # tela de login
  (app)/                 # rotas autenticadas (sidebar comum)
    dashboard/
    tickets/, tickets/new/, tickets/[id]/
    categories/, users/, sla/, audit/   # telas de Admin/Gestor
  api/                   # rotas de API (camada de transporte)
lib/
  supabase/              # clientes browser/server/admin
  auth.ts                # helper de usuário/papéis atual
services/ticket/         # camada de domínio: máquina de estados, SLA, CRUD
types/domain.ts          # tipos compartilhados
supabase/migrations/     # schema, RLS, seed de categorias/SLA
scripts/seed.ts          # cria o primeiro Administrador
```

## Comandos

```bash
npm run dev     # desenvolvimento
npm run build   # build de produção
npm run start   # servir o build
npm run seed    # cria o Administrador inicial (lê .env.local)
```

## Testes recomendados antes de usar em produção

A especificação original chama atenção para estes pontos como os de maior
risco — vale escrever testes automatizados para eles antes de expandir o
projeto:

- Transições de status bloqueadas corretamente (`services/ticket/stateMachine.ts`).
- Cálculo de SLA com feriados/fins de semana (`services/ticket/slaCalculator.ts`).
- Políticas de RLS com usuários de cada papel (Solicitante não deve ver
  chamado de outro; Técnico não deve ver chamado de outra equipe).
#   s e r v i c e m e p i  
 #   s e r v i c e m e p i  
 