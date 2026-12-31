# Friocar — Guia de desenvolvimento

Para quem vai manter o código e alterar regras de negócio. Setup e deploy (Firebase, Supabase, Render, Vercel, ping) estão no [README](../README.md); uso no [USO.md](USO.md).

## Visão geral

```
Navegador (Next.js)  ──HTTP + Bearer <ID token Firebase>──▶  API NestJS  ──service_role──▶  Supabase Postgres
        │                                                          │
        └── login direto no Firebase Auth                          └── valida token (firebase-admin)
```

- O front **nunca** acessa o banco. Só a API, com a chave `service_role`. O RLS do Supabase está ligado **sem policies**.
- O **PDF é gerado no navegador** (`@react-pdf/renderer`); nada é armazenado.
- Monorepo com **npm workspaces** (`apps/*`, `packages/*`). Node 20+ (local) / 22 (Docker).

## Estrutura

```
packages/shared/src/index.ts     Schemas Zod, tipos e regras compartilhadas (FONTE DA VERDADE)
apps/api/src
  main.ts                        Bootstrap: Helmet, CORS, trust proxy, pipes
  app.module.ts                  Guards globais (ordem: Throttler → FirebaseAuth)
  config/env.ts                  Validação das variáveis de ambiente (Zod)
  auth/                          auth.guard.ts, decorators (@Public, @AllowPasswordChange, @CurrentUser)
  common/zod.pipe.ts             Valida o body com um schema Zod
  orders/                        controller, service, mapper (camelCase <-> snake_case)
  users/                         criação de usuário com senha temporária, remoção
  finance/                       Relatório financeiro (GET /finance)
  services/                      Catálogo de serviços (listar, cadastrar, renomear, excluir)
  health/                        /health (consulta o Supabase; usado pelo ping)
  scripts/bootstrap-admin.ts     Dá a claim `staff` a um usuário existente
apps/web/src
  app/login, trocar-senha        Telas públicas
  app/(app)/                     Área logada: layout (guard + menu), os/, os/nova, os/[id], usuarios/
  components/OrderForm.tsx       Formulário da OS (criar/editar/finalizar/reabrir)
  components/ServiceSelect.tsx   Pesquisa, seleção e cadastro rápido de serviço
  components/OrderPdf.tsx        Layout do PDF
  components/PdfActions.tsx      Baixar PDF e enviar por WhatsApp
  lib/                           api.ts (fetch + token), auth-context.tsx, firebase.ts, format.ts, viacep.ts
supabase/migrations/             SQL (rodar na ordem, manualmente no SQL Editor; só 0001-0003 são versionados)
docker-compose.yml               api :3001 + web :3000
```

## Comandos

| Comando | O que faz |
|---|---|
| `npm install` | Instala tudo (raiz). |
| `npm run build:shared` | Compila `packages/shared` para `dist` (CJS). **Rode após alterar o shared** se for usar fora do Docker. |
| `npm run dev:api` / `npm run dev:web` | Desenvolvimento local. |
| `npm run typecheck` | Checa tipos em shared, api e web. |
| `npm run build` | Build de tudo. |
| `npm run bootstrap:admin -- email@dominio.com` | Dá permissão de equipe (`staff`) a um usuário do Firebase. |
| `docker compose up --build -d` | Sobe api e web em containers (as imagens embutem o shared; rebuild após qualquer mudança). |

## Modelo de dados

`service_orders` (cabeçalho, `number` sequencial por identity, `total` calculado) e `service_order_items` (itens, ordenados por `position`). Quem grava é a função SQL **`save_service_order(p_id, p_order jsonb, p_items jsonb, p_user)`**: cria ou atualiza a OS e **substitui todos os itens** numa única transação, recalculando o `total` no banco.

Desconto (migration 0005): `discount_type` (`valor` ou `percentual`), `discount_value` (o que foi digitado) e `discount_amount` (em reais, calculado pela função SQL). `total` é o **valor a pagar**; o subtotal é `total + discount_amount`. O `unit_price` dos itens nunca é alterado: o rateio por item é calculado na leitura.

`services` é o catálogo (`name` e `name_key`, coluna gerada e única). Cada item aponta para ele por `service_id`; `description` continua guardando o nome (é o que o PDF usa). `service_id` nulo só existe em itens antigos, digitados antes do catálogo.

- `service_key(text)` (SQL) e `serviceKey()` (shared) definem quando dois nomes são o mesmo: ignoram maiúsculas, acentos e espaços repetidos. **Mantenha as duas iguais.** `name_key` é gravada: se a função mudar, é preciso recriar a coluna.
- `find_or_create_service(p_name, p_user)` cadastra ou devolve o equivalente.
- `save_service_order` grava `service_id`; sem ele, tenta casar pelo nome.
- `list_services_usage()`, `rename_service(p_id, p_name)` e `delete_service(p_id, p_replacement_id)` (migration `0007_service_admin.sql`) atendem a tela **Serviços**. Renomear atualiza `description` em todas as OS; excluir um serviço em uso exige substituto e não altera valores.
- **Não rode a `0004` de novo:** a carga inicial traria de volta serviços excluídos ou renomeados.

Para vincular itens antigos ou juntar sobras, use o bloco C da migration `0004_services.sql`.

Colunas de `service_orders` em snake_case (`client_name`, `entry_date`, `payment_method`, `installments`…); a API converte para camelCase em `orders.mapper.ts`.

## Autenticação e autorização

- Login: Firebase Auth (e-mail/senha), cadastro público **desativado** no console.
- Cada requisição leva `Authorization: Bearer <ID token>`. O `FirebaseAuthGuard` faz `verifyIdToken(token, checkRevoked=true)` e exige a custom claim **`staff: true`**.
- Enquanto a claim **`mustChangePassword: true`** existir, a API bloqueia tudo, exceto rotas com `@AllowPasswordChange()`. O front redireciona para `/trocar-senha`; após trocar, chama `POST /users/me/password-changed`.
- Rotas públicas: só com `@Public()` (ex.: `/health`).
- Rate limit global (`RATE_LIMIT_PER_MINUTE`, padrão 60/min por IP; criação de usuário 5/min), em memória — suficiente para 1 instância. Com várias instâncias, trocar o storage do throttler por Redis.

## API (resumo)

| Método e rota | Função |
|---|---|
| `GET /orders?search=&status=&page=&pageSize=` | Lista paginada. Com `search` ou `status`, inclui `filteredAmount` (soma de todas as páginas do filtro) |
| `GET /orders/:id` | OS com itens |
| `POST /orders` | Cria |
| `PUT /orders/:id` | Atualiza / finaliza / reabre |
| `GET /finance?from=YYYY-MM-DD&to=YYYY-MM-DD` | Relatório financeiro (`to` opcional = só o dia de `from`): total, resumos por forma de pagamento (`byMethod`) e por serviço (`byService`) e lista das OS |
| `GET /services` · `POST /services` | Lista o catálogo; cadastra (ou devolve o existente) |
| `GET /services/usage` | Catálogo com a quantidade de OS e de itens por serviço |
| `PUT /services/:id` | Renomeia (409 se o nome já existe) |
| `DELETE /services/:id?replacementId=` | Exclui; em uso sem substituto responde 409 |
| `GET /users` · `POST /users` · `DELETE /users/:uid` | Gestão de usuários |
| `POST /users/me/password-changed` | Limpa `mustChangePassword` |
| `GET /signature` | Assinatura do PDF (`{ dataUrl }`); 404 se não estiver no bucket |
| `GET /settings/whatsapp-message` · `PUT /settings/whatsapp-message` | Lê (ou devolve a padrão) e salva a mensagem do WhatsApp |
| `GET /health` | Público, testa o banco |

## Regras de negócio — onde mudar cada uma

A maioria das regras vive em **`packages/shared/src/index.ts`** e vale automaticamente para front e API.

| Regra | Onde |
|---|---|
| Campos obrigatórios (cliente, veículo, placa, data de entrada) e tamanhos máximos | `orderInputSchema` (shared) |
| **Data de entrada:** sempre obrigatória (aberta ou finalizada), aceita data retroativa, sem limite mínimo | `entryDate` no `orderInputSchema` (shared); nasce com hoje em `OrderForm.tsx` |
| **Data de saída:** opcional em OS aberta, obrigatória só para finalizar. **Não volte a exigi-la ao salvar como aberta** | `superRefine` (shared); aviso no rótulo em `OrderForm.tsx` |
| Data de saída ≥ data de entrada | `superRefine` do `orderInputSchema` (shared) **+** `min`/`max` nos inputs de data em `OrderForm.tsx` |
| Finalizar exige data de saída, ao menos 1 serviço e forma de pagamento | `superRefine` (shared) |
| Serviço só pode vir do catálogo; texto antigo sem vínculo só se mantém em OS aberta | `superRefine` (shared, ao finalizar) e `OrdersService.assertServicesFromCatalog` (API); tela `ServiceSelect.tsx` |
| Faturamento por serviço = soma de quantidade × valor dos itens das OS do período, já descontado | `FinanceService` (`groupItems`, `summarizeServices`) |
| Parcelas obrigatórias no cartão de crédito (1–12; o `check` da coluna está na migration 0003) | `CREDIT_CARD`, `MAX_INSTALLMENTS`, `superRefine` (shared); a API zera `installments` se a forma não for cartão (`orders.mapper.ts`); campo em `OrderForm.tsx`; texto "Cartão de crédito (3x)" em `paymentLabel()` (shared) |
| Formas de pagamento | `PAYMENT_METHODS` (shared) |
| **OS finalizada não pode ser alterada** (só reaberta) | API: `OrdersService.save` (409); front: `locked` em `OrderForm.tsx` (fieldset desabilitado) |
| **Financeiro:** "pagamento recebido" = OS finalizada com `exit_date` no período; valor pago = `total` da OS | `FinanceService.report` (`apps/api/src/finance`); filtro validado por `financeQuerySchema` (shared); tela `apps/web/src/app/(app)/financeiro/page.tsx` (gráfico Recharts, filtro por forma de pagamento no cliente). Somas em centavos. |
| Total = soma de quantidade × valor, menos o desconto | `calcTotal` e `calcOrderTotals` (shared) **e** `save_service_order` (SQL) — mantenha as duas iguais |
| Desconto opcional: % de 0 a 100, R$ até o total, 2 casas; rateio proporcional entre os itens | `superRefine` e `calcOrderTotals` (shared), usado por `OrderForm.tsx` e `FinanceService`; exibição ao cliente em `OrderPdf.tsx` |
| Nome do PDF `Cliente - Veículo - PLACA.pdf` | `pdfFileName` (shared) |
| Pasta dos PDFs no computador (Chrome/Edge; guardada no IndexedDB do navegador, sem sobrescrever) | `lib/pdfFolder.ts`, usado por `PdfActions.tsx` |
| Máscara de CPF/CNPJ, CEP | `maskCpf`/`maskCnpj` em `OrderForm.tsx`; `viacep.ts` |
| Layout e dados da empresa no PDF | `OrderPdf.tsx` |
| Assinatura do responsável no PDF | Arquivo `assinatura.png` no bucket **privado** `private` do Supabase Storage (PNG transparente, 563×283; ao trocar, ajuste a proporção em `signature` no `OrderPdf.tsx`). Entregue só a usuários logados por `GET /signature`; nunca coloque no git nem em `public/` |
| Mensagem do WhatsApp | Editável no menu **Mensagem** (tela `mensagem/page.tsx`, `GET`/`PUT /settings/whatsapp-message`, tabela `app_settings`, migration 0006). Variáveis, texto padrão e validação em `WHATSAPP_VARIABLES`, `DEFAULT_WHATSAPP_MESSAGE` e `whatsappMessageSchema` (shared); aplicada em `PdfActions.tsx` |
| Cores/tema | `globals.css` (`--color-brand-*`, utilitários `btn`, `card`, `input`…) |
| Quem acessa | claim `staff` (`auth.guard.ts`, `bootstrap-admin.ts`) |

## Receita: adicionar um campo novo à OS

Exemplo real: *parcelas* (`installments`).

1. **Migration** nova em `supabase/migrations/000N_*.sql` (ignorada pelo git: guarde e compartilhe o arquivo fora do repositório): `alter table … add column …` **e** recriar `save_service_order` incluindo o campo no `insert` e no `update`. Rodar no SQL Editor (ordem numérica).
2. **Shared:** campo em `orderInputSchema`, em `ServiceOrder` (tipo) e regras extras no `superRefine`. `npm run build:shared`.
3. **API:** o mapper converte camelCase↔snake_case automaticamente; só mexa nele se houver regra (ex.: zerar o campo). A rota não muda.
4. **Front:** adicionar o nome em `TEXT_FIELDS` e o input em `OrderForm.tsx`; exibir em `OrderPdf.tsx` e/ou na lista (`os/page.tsx`) se fizer sentido.
5. `npm run typecheck` e `docker compose up --build -d`.
6. Documentar aqui e em `USO.md`.

> Esquecer a migration (passo 1) faz o salvamento falhar com erro de banco. Em produção, rode a migration **antes** de publicar o código.

## Padrões e cuidados

- **Validação sempre no shared**: o front valida para dar feedback rápido; a API valida de novo (nunca confie no front).
- **Tailwind v4:** classes próprias usam `@utility` em `globals.css` (não `@layer components` + `@apply`).
- **`NEXT_PUBLIC_*`** são embutidas no build do front; mudar exige novo build/deploy. Nunca coloque segredo nelas.
- **Segredos** (`FIREBASE_PRIVATE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) só em `apps/api/.env` / variáveis do Render. `.env*` está no `.gitignore`.
- **`FIREBASE_PRIVATE_KEY`** precisa dos `\n` literais entre aspas simples/duplas conforme o `.env.example`.
- **Busca da lista:** `OrdersService.list` limpa caracteres especiais antes de montar o filtro do PostgREST (evita injeção de filtro). Preserve isso ao mexer.
- **CEP:** consulta direta do navegador ao ViaCEP; a busca por rua exige UF + cidade.
- **PDF no servidor do Next:** `next.config.mjs` marca `@react-pdf/renderer` como externo; um aviso de fonte Helvetica nos logs do container web no boot é inofensivo (o PDF é gerado no navegador).

## Testes manuais antes de publicar

1. Criar OS só com obrigatórios; criar OS com todos os campos e itens.
2. Cartão de crédito sem parcelas → erro; com parcelas → PDF mostra "(Nx)".
3. Datas: salvar aberta sem saída → salva; finalizar sem saída → erro; salvar sem entrada → erro; entrada de ontem → aceita; saída anterior à entrada → bloqueada.
4. Finalizar → campos travados; **Reabrir OS** → editável; PUT direto em finalizada → 409.
5. PDF: cabeçalho, itens, total, pagamento, nome do arquivo.
8. Serviços: cadastrar `carga de gas` existindo *Carga de Gás* não duplica; a soma da aba **Por serviço** é igual ao total do período.
6. Sem token / sem claim `staff` → 401/403; excesso de requisições → 429.
7. Celular (375 px) e desktop sem quebras de layout.
