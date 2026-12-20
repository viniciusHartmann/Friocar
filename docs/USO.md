# Friocar — Manual de uso

Guia para quem usa o sistema no dia a dia (oficina). Funciona no computador e no celular.

## Entrar no sistema
1. Abra o endereço do sistema e entre com **e-mail e senha**.
2. Esqueceu a senha? Clique em **Esqueci minha senha**: um e-mail de redefinição é enviado.
3. No **primeiro acesso** com senha temporária, o sistema pede para criar uma senha nova.

Não existe cadastro aberto: só entra quem já foi criado por outro usuário (veja *Usuários*).

## Consultar ordens de serviço (OS)
Menu **Consultar OS**.
- Busque por **nome do cliente, placa, veículo ou nº da OS**; filtre por **status** (aberta / finalizada).
- A lista mostra: nº, entrada, **saída**, cliente, veículo, placa, total e status.
- **Clique na linha** (ou no cartão, no celular) para abrir a OS.

## Criar uma nova OS
Menu **Nova OS**. Campos com `*` são obrigatórios: **nome do cliente, veículo, placa e data de saída**. Todo o resto é opcional.

| Seção | Observações |
|---|---|
| Cliente | CPF e CNPJ ganham a máscara (`000.000.000-00`, `00.000.000/0000-00`) enquanto você digita. |
| Endereço | Digite o **CEP** (8 dígitos) e o endereço é preenchido sozinho. Ou digite o **nome da rua** (com cidade e UF preenchidos) e clique em **Buscar**; se houver vários resultados, escolha um. Depois informe o número. |
| Veículo | Placa é convertida para maiúsculas. |
| Dados da ordem | **Data de saída não pode ser anterior à entrada.** Forma de pagamento: se for **Cartão de crédito**, aparece o campo **Parcelas** (obrigatório, de 1x a 12x). |
| Serviços | Use **Adicionar serviço** quantas vezes precisar (quantidade, descrição, valor). O **total** é calculado sozinho. |

Botões no fim da tela:
- **Salvar como aberta** — guarda e deixa a OS em andamento.
- **Finalizar OS** — guarda e fecha a OS (exige ao menos um serviço e a **forma de pagamento**).

## Abrir, editar e finalizar uma OS
- OS **aberta**: pode ser editada livremente. Salve com **Salvar como aberta** ou feche com **Finalizar OS**.
- OS **finalizada**: fica **somente leitura** (aviso amarelo no topo). Para alterar, clique em **Reabrir OS**, edite e finalize de novo.

## PDF e WhatsApp
No topo da OS:
- **Baixar PDF** — gera o PDF na hora (nada fica guardado no servidor). Nome do arquivo: `Cliente - Veículo - PLACA.pdf`.
- **Enviar por WhatsApp**
  - **Celular:** abre o compartilhamento do aparelho com o PDF já anexado; escolha o contato.
  - **Computador:** baixa o PDF e abre o **WhatsApp Web** com a mensagem pronta e **sem contato definido**. Escolha o contato e **anexe o PDF baixado** (arraste o arquivo ou use o clipe → Documento). O navegador não permite anexar o arquivo automaticamente.

Salve a OS antes de enviar: o PDF usa os dados já salvos.

## Controle financeiro
Menu **Financeiro**: soma das OS **finalizadas** e gráfico por forma de pagamento.
- **Regra do período:** conta a **data de saída** da OS (dia em que o pagamento foi recebido). Só entram OS finalizadas.
- **Data inicial** é obrigatória e vem preenchida com **hoje**. A **data final** é opcional: vazia, mostra só o dia da data inicial; preenchida, mostra o período inteiro. O botão **Hoje** volta ao padrão.
- O **total** do período fica em destaque no topo.
- **Gráfico (rosca):** passe o mouse para ver valor e quantidade. **Clique numa fatia** (ou na forma de pagamento da lista ao lado) para filtrar: o total e a tabela passam a mostrar só aquela forma. Clique de novo, ou em **Limpar filtro**, para voltar a todas.
- **Tabela:** cliente, veículo, placa, valor pago, forma de pagamento (com parcelas no cartão de crédito), entrada e saída. Clique numa linha para abrir a OS.
- OS finalizadas sem forma de pagamento aparecem como **Não informada**.

## Usuários
Menu **Usuários** (todos os usuários são administradores).
1. Informe o e-mail da nova pessoa e crie.
2. O sistema mostra uma **senha temporária uma única vez**: copie e repasse à pessoa (anote antes de sair da tela).
3. No primeiro acesso ela troca a senha.
4. Dá para remover usuários (menos você mesmo).

## Problemas comuns
| Sintoma | O que fazer |
|---|---|
| Primeiro acesso do dia demora até ~1 min | O servidor gratuito estava "dormindo". Aguarde; o ping automático reduz isso. |
| Tela "sem permissão" | O usuário existe mas não recebeu permissão de equipe. Peça a um administrador técnico para rodar o `bootstrap:admin` (veja DESENVOLVIMENTO.md). |
| "Confira os campos destacados" | Preencha nome, veículo e placa; confira datas e parcelas. |
| WhatsApp Web abre mas sem o PDF | Esperado no computador: anexe o arquivo baixado manualmente. |
| Tela antiga depois de atualização | Pressione **Ctrl+F5**. |
