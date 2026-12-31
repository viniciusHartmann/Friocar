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
Menu **Nova OS**. Campos com `*` são obrigatórios: **nome do cliente, veículo, placa e data de entrada**. A **data de saída** só é obrigatória para finalizar.

### Datas da OS

| Campo | Salvar como aberta | Finalizar OS |
|---|---|---|
| **Data de entrada** | obrigatória | obrigatória |
| **Data de saída** | opcional (pode ficar em branco) | obrigatória |

- A data de entrada já vem preenchida com **hoje**, mas pode ser **retroativa** (ex.: cadastrar hoje uma OS de ontem).
- A data de saída não pode ser anterior à de entrada.
- OS antiga sem data de entrada: o sistema pede a data na próxima vez que ela for salva ou reaberta.

| Seção | Observações |
|---|---|
| Cliente | CPF e CNPJ ganham a máscara (`000.000.000-00`, `00.000.000/0000-00`) enquanto você digita. |
| Endereço | Digite o **CEP** (8 dígitos) e o endereço é preenchido sozinho. Ou digite o **nome da rua** (com cidade e UF preenchidos) e clique em **Buscar**; se houver vários resultados, escolha um. Depois informe o número. |
| Veículo | Placa é convertida para maiúsculas. |
| Dados da ordem | **Data de saída não pode ser anterior à entrada.** Forma de pagamento: se for **Cartão de crédito**, aparece o campo **Parcelas** (obrigatório, de 1x a 12x). |
| Serviços | Use **Adicionar serviço** quantas vezes precisar (quantidade, serviço, valor). O serviço é **escolhido de uma lista** (veja abaixo). O **total** é calculado sozinho. |

### Desconto (opcional)
Fica abaixo dos serviços. Escolha **R$** ou **%** e digite o valor (trocar entre R$ e % limpa o campo).
- A tela mostra o aviso *Desconto de x% aplicado em cima de R$ y*, e cada serviço passa a mostrar o valor original riscado e o valor com desconto. O desconto é dividido proporcionalmente entre os serviços.
- O campo **Valor** de cada serviço continua com o que você digitou: apague o desconto e os valores voltam ao normal.
- No **PDF** do cliente aparecem **Total**, **Desconto** (em R$ ou em %, conforme você escolheu) e **Valor a pagar**; os serviços saem com o valor original.
- A lista de OS, o financeiro e a mensagem do WhatsApp usam o **valor a pagar**.

Botões no fim da tela:
- **Salvar como aberta** — guarda e deixa a OS em andamento (não exige data de saída).
- **Finalizar OS** — guarda e fecha a OS (exige a **data de saída**, ao menos um serviço e a **forma de pagamento**).

## Escolher ou cadastrar um serviço
1. Clique no campo **Serviço** e digite parte do nome. A pesquisa não diferencia maiúsculas nem acentos (`gas` encontra *Carga de Gás*).
2. Clique no serviço (ou use as setas e **Enter**).
3. Se ele não existir, clique em **+ Cadastrar serviço "…"** e confirme em **Sim, cadastrar**: ele é salvo e já fica selecionado. **Cancelar** (ou **Esc**) volta ao campo sem salvar nada. Nas próximas OS aparece na lista.

Não dá para salvar texto livre: o que não for selecionado é descartado ao sair do campo. O mesmo nome com outra grafia de acento ou maiúscula (*Carga de gas* e *Carga de Gás*) é um serviço só. Para corrigir um nome ou excluir um serviço, use o menu **Serviços**.

**OS antigas:** um serviço digitado antes da lista, sem correspondente, aparece com o aviso *Texto antigo*. A OS pode ser salva como aberta assim, mas para **finalizar** é preciso escolher um serviço da lista.

## Administrar serviços
Menu **Serviços**: lista o catálogo, com a quantidade de OS que usam cada serviço.
- **Cadastrar:** digite o nome e clique em **Cadastrar**. O cadastro pela própria OS continua funcionando.
- **Editar** (lápis): o novo nome passa a valer em todas as OS, inclusive finalizadas, no PDF e no Financeiro. Os valores não mudam.
- **Excluir** (lixeira): se o serviço estiver em alguma OS, é obrigatório escolher em **Substituir por** o serviço que ficará no lugar. As OS passam a mostrar o substituto, com os mesmos valores, e o faturamento é somado a ele. **Não dá para desfazer.**

## Abrir, editar e finalizar uma OS
- OS **aberta**: pode ser editada livremente. Salve com **Salvar como aberta** ou feche com **Finalizar OS**.
- OS **finalizada**: fica **somente leitura** (aviso amarelo no topo). Para alterar, clique em **Reabrir OS**, edite e finalize de novo.

## PDF e WhatsApp
No topo da OS:
- **Baixar PDF** — gera o PDF na hora (nada fica guardado no servidor). Nome do arquivo: `Cliente - Veículo - PLACA.pdf`.
- **Enviar por WhatsApp**
  - **Celular:** abre o compartilhamento do aparelho com o PDF já anexado; escolha o contato.
  - **Computador:** abre a janela de compartilhar do Windows com o PDF **já anexado**. Escolha o **WhatsApp**, escolha o contato, revise e envie. Se a OS tem telefone, o número vai copiado: cole (**Ctrl+V**) na busca. Se a mensagem não vier junto, clique em **Copiar mensagem** e cole na legenda. O sistema não consegue escolher o contato sozinho.
    - Precisa do **WhatsApp Desktop** instalado e conectado, usando **Chrome ou Edge**. Sem o aplicativo, clique em **Usar WhatsApp Web**: o PDF é baixado, para você **anexar o arquivo** (arraste ou use o clipe → Documento). O WhatsApp Web não permite anexar automaticamente.
    - Em navegador que não compartilha arquivos, o sistema já baixa o PDF e abre o WhatsApp Web.

### Pasta dos PDFs (computador)

No **Chrome ou Edge**, os PDFs podem ir para uma pasta sua em vez de Downloads:

1. Clique em **Baixar PDF** (ou em **Escolher pasta**, abaixo dos botões).
2. Na janela que abrir, vá em **Área de Trabalho**, clique em **Nova pasta**, dê o nome **OS - Friocar** e selecione-a.
3. Se o navegador perguntar se o site pode salvar arquivos, permita (se houver a opção **Permitir em todas as visitas**, escolha-a).

A escolha vale para este computador e navegador. Para mudar, clique em **Trocar pasta**. Se já existir um arquivo com o mesmo nome, o novo é salvo como `... (2).pdf`, sem apagar o anterior. Se a janela for cancelada ou a permissão negada, o PDF vai para Downloads. No celular, continua como antes.

Salve a OS antes de enviar: o PDF usa os dados já salvos.

O PDF já sai com a assinatura do responsável. Se aparecer o aviso *PDF gerado sem a assinatura*, tente de novo ou avise o administrador técnico.

## Mensagem do WhatsApp
Menu **Mensagem**: define o texto enviado junto com a OS. A mesma mensagem vale para todos os usuários.
1. Escreva o texto e **clique nas variáveis** para incluir dados da OS onde o cursor está. Exemplo: `Olá {{NomeCliente}}, aqui está sua OS no valor de {{valorDaOS}}. Muito obrigado!`
2. Confira a **Prévia** (usa dados de exemplo) e clique em **Salvar mensagem**.

Variáveis: nome do cliente, primeiro nome, número da OS, valor, desconto, veículo, placa, cor, ano, datas de entrada e saída, serviços, forma de pagamento, garantia e funcionário. Se a OS não tiver a informação, o trecho fica em branco. **Usar mensagem padrão** recupera o texto original (é preciso salvar).

## Controle financeiro
Menu **Financeiro**: soma das OS **finalizadas**, em duas abas: **Por forma de pagamento** e **Por serviço**. O período vale para as duas.
- **Regra do período:** conta a **data de saída** da OS (dia em que o pagamento foi recebido). Só entram OS finalizadas.
- **Data inicial** é obrigatória e vem preenchida com **hoje**. A **data final** é opcional: vazia, mostra só o dia da data inicial; preenchida, mostra o período inteiro. O botão **Hoje** volta ao padrão.
- O **total** do período fica em destaque no topo.
- **Aba Por forma de pagamento, gráfico (rosca):** passe o mouse para ver valor e quantidade. **Clique numa fatia** (ou na forma de pagamento da lista ao lado) para filtrar: o total e a tabela passam a mostrar só aquela forma. Clique de novo, ou em **Limpar filtro**, para voltar a todas.
- **Tabela:** cliente, veículo, placa, valor pago, forma de pagamento (com parcelas no cartão de crédito), entrada e saída. Clique numa linha para abrir a OS.
- OS finalizadas sem forma de pagamento aparecem como **Não informada**.
- **Aba Por serviço:** gráfico de barras (5 serviços por vez; role o gráfico para ver os demais) e lista do maior para o menor valor, com número de OS, quantidade, valor médio por unidade e participação no total. **Clique numa barra ou num serviço** (ex.: *Carga de Gás*) para ver quanto ele rendeu no período: o total e a tabela passam a mostrar o **valor daquele serviço** em cada OS, não o total da OS.
- Serviços antigos ainda não ligados à lista aparecem como **(sem vínculo)**.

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
| "Confira os campos destacados" | Preencha nome, veículo, placa e data de entrada (e a data de saída, se estiver finalizando); confira as parcelas. |
| WhatsApp Web abre mas sem o PDF | Esperado: anexe o arquivo baixado. Para ir anexado, use o WhatsApp Desktop no Chrome ou Edge. |
| O WhatsApp não aparece na janela de compartilhar | Instale e conecte o WhatsApp Desktop, ou clique em **Usar WhatsApp Web**. |
| Tela antiga depois de atualização | Pressione **Ctrl+F5**. |
