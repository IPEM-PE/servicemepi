# Service MEPI — V1 (sem Slack)

Service Desk interno de TI. Esta versão implementa o MVP da especificação
**sem** o canal Slack: abertura e gestão de chamados 100% pela Web, com
Next.js + Supabase (Postgres, Auth, Storage) e Row Level Security.

**Importante — quem tem conta no sistema:** só **Admin** e **Técnico**. O
solicitante (quem reporta o problema) **não loga** — ele preenche o
formulário público em `/solicitar`, informando nome e contato (e-mail ou
telefone) em texto livre. O sistema guarda esses dados no próprio chamado
(`requester_name`/`requester_contact`), sem criar usuário nenhum. Um
Técnico/Admin também pode registrar um chamado em nome de alguém (ex.:
ligação telefônica) pela tela interna `/tickets/new`.

A integração com Slack (seção 4/12 da especificação original) fica pronta
para ser adicionada depois: a regra de negócio já vive em `services/ticket/`,
separada das rotas web, exatamente para que um futuro handler do Slack
reaproveite as mesmas funções (`createTicket`, `assignTicket`, `changeStatus`,
`addComment`) sem duplicar lógica.

## O que está implementado

- Login (Supabase Auth, sem self-signup — contas de Técnico/Admin criadas
  pelo Admin).
- Formulário público de abertura de chamado em `/solicitar` (sem login),
  com geração automática de protocolo `SD-{ano}-{sequencial}`.
- Registro interno de chamado em nome de alguém (`/tickets/new`, staff logado).
- Setor/departamento de origem da solicitação (`/departments`, Admin), com
  seleção opcional no formulário de abertura.
- Categorias/subcategorias com **edição, exclusão e ativação/desativação**
  (`/categories`, Admin) — exclusão é bloqueada se houver chamados
  vinculados; nesse caso, a opção é desativar (some das opções do
  formulário sem apagar o histórico).
- Chamados separados em duas áreas: **Pendentes** (`/tickets`, padrão) e
  **Concluídos** (`/tickets/concluidos`, Resolvido/Fechado/Cancelado).
- **Layout responsivo**: menu lateral vira uma gaveta com hambúrguer no
  celular; tabelas rolam horizontalmente em vez de espremer colunas;
  formulários empilham em uma coluna nas telas estreitas.
- **Acompanhamento público do chamado** (`/acompanhar`, sem login): o
  solicitante informa o protocolo (e o contato, se tiver informado um) e vê
  uma "jornada" visual do andamento (Recebido → Em atendimento
  → Resolvido → Concluído), com mensagens tranquilizadoras em cada etapa e
  os comentários públicos da equipe — sem nunca expor dados internos
  (quem está atendendo, notas internas, outros chamados). Atualiza sozinho
  a cada 15s enquanto a página está aberta.
- Prioridade (Crítica/Alta/Normal/Baixa) — no formulário público o
  solicitante não escolhe Crítica (só um Técnico/Admin classifica assim).
- Máquina de estados completa (Novo → Em Atendimento →
  Aguardando Usuário → Resolvido → Fechado, com Cancelado e reabertura),
  validada no backend (`services/ticket/stateMachine.ts`). O chamado entra
  em "Em atendimento" no momento em que é atribuído a um técnico — a tela
  de detalhe sempre mostra quem está atendendo, com opção de assumir para
  si ou delegar a outro técnico/admin.
- Cálculo de SLA em horário comercial (08h–18h, seg-sex, com calendário de
  feriados), pausando em `AGUARDANDO_USUARIO`. Crítica conta 24/7.
- Comentários públicos e internos, histórico completo (`ticket_history`).
- Lista e detalhe de chamados atualizam sozinhos (sem precisar de F5): a
  cada 8s dentro do expediente (seg-sex, 07:30–14:30) e a cada 1h fora
  disso — ajustável em `lib/pollInterval.ts`.
- Dashboard com os indicadores essenciais da seção 9 da especificação.
- RBAC simplificado: só **Técnico** e **Admin** têm conta e são reforçados
  por RLS em **todas** as tabelas de negócio (o solicitante não loga, então
  não há política de "só vejo meus chamados" — quem tem conta é sempre
  equipe de TI e enxerga todos os chamados).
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

**Se você já tinha aplicado as migrações antes desta versão**, rode também
as migrações mais novas que ainda não aplicou (`0006` a `0008`) — o
`supabase db push` já cuida disso automaticamente se você não tiver pulado
nenhuma migração; se aplicou manualmente via SQL Editor antes, rode os
arquivos específicos também, **nesta ordem**:
- `0006_department_and_ticket_sector.sql` — adiciona o setor da solicitação.
- `0007_ticket_department_required.sql` — torna o setor obrigatório.
- `0008_remove_triagem_status.sql` — remove o status "Triagem" do fluxo.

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

- Vá em **Usuários** e crie contas para os Técnicos (e outros Admins, se
  necessário). Não existe conta de "Solicitante" — quem reporta problema usa
  `/solicitar` sem login.
- Vá em **Categorias** para revisar/ajustar a taxonomia (já vem com a
  sugestão inicial da especificação).
- Vá em **SLA** para confirmar os tempos de resposta/solução por prioridade
  (os valores iniciais são só um ponto de partida, não estão validados com
  o órgão).
- Compartilhe o link `/solicitar` com os servidores do órgão (ex.: fixado
  na intranet) — é a porta de entrada dos chamados.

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

## Sobre o formulário público (`/solicitar`)

Como o solicitante não tem conta, `/api/public/tickets` não tem sessão de
usuário para aplicar RLS — por isso essa rota usa a `service_role` no
servidor (a única no projeto que faz isso fora do `scripts/seed.ts`),
validando o payload rigorosamente com zod antes de gravar. **Isso não tem
proteção contra spam/abuso ainda** (ex.: sem captcha ou rate limiting) —
vale considerar adicionar antes de expor publicamente na internet aberta;
dentro da rede interna do órgão o risco é bem menor.

## Notificação da equipe quando chega um chamado novo

Nesta versão, a equipe de TI precisa entrar no sistema pra ver chamados
novos (a lista se atualiza sozinha, ver seção acima, mas ainda exige estar
com a tela aberta). Não implementei nenhuma notificação "no celular" ainda
— avaliei algumas opções e a decisão de qual seguir ficou em aberto:

- **Web Push (navegador)**: notificação nativa do sistema operacional, sem
  app de loja, gratuita, ficaria dentro do próprio projeto. Limitação: no
  iPhone só funciona se o site for "adicionado à Tela de Início" primeiro.
- **Bot do Telegram**: gratuito, simples de manter, entrega igual em
  Android/iPhone sem diferença de tratamento — mas depende de um serviço
  externo e de a equipe usar Telegram.
- **E-mail**: mais simples de implementar, mas não costuma gerar alerta
  imediato no celular.
- **WhatsApp via API paga** (Twilio, Zenvia etc.): mais familiar no dia a
  dia, porém é a única opção com custo recorrente.
- **App nativo dedicado**: mais robusto, mas desproporcional para o
  tamanho do projeto (exige conta de desenvolvedor, build separado, serviço
  de push, publicação em loja).

Quando a equipe decidir por qual caminho ir, essa é a próxima peça a
implementar.

## Acompanhamento público (`/acompanhar`)

Como o solicitante não tem conta, ele não pode simplesmente logar para ver o
andamento do próprio chamado. A saída foi uma consulta pública por
protocolo, com uma camada mínima de proteção: se o chamado tiver um
contato (e-mail/telefone) cadastrado, a consulta também exige esse contato
batendo — assim, só quem tem o protocolo *e* sabe o contato usado consegue
ver o andamento. Chamados sem contato cadastrado (o campo é opcional) ficam
com essa proteção mais fraca, o que é um trade-off aceitável dado que os
dados expostos são mínimos (status, categoria, comentários públicos — nunca
e-mail/telefone de terceiros, nem quem é o técnico responsável, nem notas
internas). Se isso for uma preocupação real para o seu órgão, considere
tornar o contato obrigatório de novo (reverta a mudança da seção anterior
sobre contato opcional).

A "jornada visual" (`components/StatusJourney.tsx`) traduz a máquina de
estados real do sistema (seção 3 da especificação) em 5 etapas amigáveis
para quem não é da TI: Recebido, Em atendimento, Resolvido e
Concluído — com uma mensagem tranquilizadora em cada uma. Chamados
cancelados têm uma tela própria, fora dessa jornada.

## Testes recomendados antes de usar em produção

A especificação original chama atenção para estes pontos como os de maior
risco — vale escrever testes automatizados para eles antes de expandir o
projeto:

- Transições de status bloqueadas corretamente (`services/ticket/stateMachine.ts`).
- Cálculo de SLA com feriados/fins de semana (`services/ticket/slaCalculator.ts`).
- Políticas de RLS com usuários de cada papel (Solicitante não deve ver
  chamado de outro; Técnico não deve ver chamado de outra equipe).
