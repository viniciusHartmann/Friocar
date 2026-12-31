# Friocar — Ordens de Serviço

Sistema web (responsivo) para cadastrar, consultar e enviar ordens de serviço da **Ps Peças e Soluções Ar Automotivo**.

| Camada | Tecnologia | Hospedagem (gratuita p/ testar) |
|---|---|---|
| Front | Next.js 15 + Tailwind 4 (`apps/web`) | Vercel |
| API | NestJS 11 em Docker (`apps/api`) | Render |
| Login | Firebase Authentication (e-mail/senha) | Firebase |
| Dados | Supabase Postgres (`supabase/migrations`) | Supabase |
| PDF | `@react-pdf/renderer`, gerado no navegador na hora | — |

O PDF **não é guardado**: é montado em tempo real a partir dos dados salvos. No celular, "Enviar por WhatsApp" abre o compartilhamento nativo já com o PDF anexado; no computador, compartilha o PDF (`Nome - Veículo - PLACA.pdf`) com o WhatsApp Desktop e copia o número do cliente, se houver; em navegador sem compartilhamento de arquivos, baixa o PDF e abre o WhatsApp Web.

## Documentação
- [Manual de uso](docs/USO.md) — para quem usa o sistema na oficina.
- [Guia de desenvolvimento](docs/DESENVOLVIMENTO.md) — arquitetura, regras de negócio e como alterar o código.

## Estrutura

```
apps/web         Next.js (login, OS, usuários, PDF)
apps/api         NestJS (guard Firebase, OS, usuários, health, rate limit)
packages/shared  schemas Zod e tipos compartilhados web/api
supabase/migrations/   0001 (tabelas), 0002 (cidade/UF), 0003 (parcelas), 0004 (serviços), 0005 (desconto), 0006 (mensagem do WhatsApp) — rodar em ordem no SQL Editor
docs/                  USO.md e DESENVOLVIMENTO.md
```

> Gerenciador: **npm workspaces** (não precisa instalar pnpm). Node 20+.

## Rodando local

```powershell
npm install
Copy-Item apps/api/.env.example apps/api/.env          # preencha
Copy-Item apps/web/.env.example apps/web/.env.local    # preencha
npm run dev:api     # http://localhost:3001  (/health)
npm run dev:web     # http://localhost:3000
```

Com Docker (formato de produção): copie `.env.example` → `.env`, preencha `apps/api/.env` e rode `docker compose up --build`.

## Passo a passo de configuração (manual)

### 1. Firebase (login)
Os nomes abaixo seguem a interface em português do console; se algum rótulo estiver um pouco diferente para você, procure pelo equivalente.

1. https://console.firebase.google.com → **Criar um projeto** → nome `friocar` → desative o Google Analytics → **Criar projeto**.
2. Menu lateral **Criação (Build) → Authentication → Vamos começar** → aba **Método de login** → **E-mail/senha** → ative só a primeira chave (**E-mail/senha**; deixe **Link de e-mail (login sem senha)** desligado) → **Salvar**.
3. Em Authentication, aba **Configurações → Ações do usuário** → **desmarque "Ativar criação (cadastro)"** → **Salvar**. Assim ninguém consegue criar conta sozinho.
4. Aba **Modelos → Redefinição de senha** → clique no lápis, ajuste o idioma para **Português (Brasil)** e o nome do remetente para "Friocar" → **Salvar**.
5. Aba **Configurações → Domínios autorizados → Adicionar domínio** → informe o endereço da Vercel (ex.: `friocar.vercel.app`, sem `https://`). `localhost` já vem liberado.
6. Clique na **engrenagem → Configurações do projeto → Geral**, role até **Seus apps** e clique no ícone **Web `</>`**:
   - **Apelido do app:** `friocar-app`.
   - **NÃO marque** "Configure também o Firebase Hosting" (o site fica na Vercel).
   - Clique em **Registrar app** e copie `apiKey`, `authDomain`, `projectId` e `appId` do `firebaseConfig` para `apps/web/.env.local` (`NEXT_PUBLIC_FIREBASE_*`). Pode ignorar os passos de instalação do SDK e clicar em **Continuar no console**.
7. Ainda em **Configurações do projeto**, aba **Contas de serviço → Gerar nova chave privada → Gerar chave**. Será baixado um JSON: copie `project_id`, `client_email` e `private_key` para `apps/api/.env` (`FIREBASE_*`). **Nunca commite esse arquivo** (já está no `.gitignore`).
8. Em Authentication, aba **Usuários → Adicionar usuário** → e-mail e senha do primeiro usuário. Depois libere o acesso dele:
   ```powershell
   npm run build -w @friocar/api
   npm run bootstrap:admin -- seu@email.com
   ```
   (Não precisa de Firestore, de Hosting nem do plano Blaze.)
### 2. Supabase (banco)
1. https://supabase.com → **New project** (região South America / São Paulo; guarde a senha do banco).
2. **SQL Editor → New query** → cole e rode, em ordem, os arquivos de `supabase/migrations` (`0001` a `0005`). Do `0001` ao `0003` estão no repositório; o `0004_services.sql` em diante **não é versionado**: peça o arquivo a quem mantém o sistema. No `0004`, o bloco C (vincular OS antigas) é rodado um comando por vez.
3. **Storage → New bucket** → nome `private`, **Public bucket desligado** → envie o arquivo `assinatura.png` para a raiz do bucket (assinatura do PDF; o arquivo não está no repositório).
4. **Project settings → API** → copie **Project URL** e a chave **service_role** para `apps/api/.env`. A `service_role` é secreta: só no servidor.

### 3. API no Render (Docker)
1. https://render.com → **New → Web Service** → conecte o repositório do GitHub.
2. **Runtime: Docker**, **Dockerfile Path:** `apps/api/Dockerfile`, **Docker Build Context Directory:** `.` (raiz). Plano **Free**.
3. **Environment**: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (com `\n` literais), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CORS_ORIGIN` (URL do front, ex.: `https://friocar.vercel.app`).
4. **Health Check Path:** `/health`.

### 4. Front na Vercel
1. https://vercel.com → **Add New → Project** → importe o repositório.
2. **Root Directory:** `apps/web`. Em *Build Command* use `cd ../.. && npm run build:shared && npm run build -w @friocar/web` e habilite "Include source files outside of the Root Directory".
3. **Environment Variables:** `NEXT_PUBLIC_API_URL` (URL do Render) e as 4 `NEXT_PUBLIC_FIREBASE_*`.

### 5. Ping (evita sono do Render e pausa do Supabase)
https://cron-job.org (grátis) → GET `https://SUA-API.onrender.com/health` a cada 10 minutos.

## Usuários e senhas
- Qualquer usuário logado abre **Usuários → Cadastrar**, informa o e-mail e recebe uma **senha temporária** (mostrada uma única vez) para repassar. No 1º login a troca é obrigatória (a API bloqueia tudo até isso).
- "Esqueci minha senha" envia o link de redefinição pelo próprio Firebase.
- Quem criar conta por fora (sem passar pelo sistema) até consegue um token, mas a API recusa (falta a claim `staff`).

## Segurança (resumo)
- Segredos só em `.env`/variáveis da plataforma; `.env*` ignorados no git.
- Banco com RLS ligado e **sem policies**: só a API (service_role) acessa.
- Zod em todas as rotas, CORS restrito, Helmet, rate limit (60/min por IP; 5/min na criação de usuário), containers não-root.
- Token validado com checagem de revogação e usuário ativo.

## Próximos passos sugeridos
- Tela para renomear, juntar e excluir serviços do catálogo.
- Se a API rodar em mais de 1 instância, trocar o rate limit em memória por Redis (Upstash).
- Logo em alta resolução/vetor para o PDF.

