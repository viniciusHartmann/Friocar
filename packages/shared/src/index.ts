import { z } from 'zod';

/** Texto opcional: string vazia vira undefined (campo não preenchido). */
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : undefined));

const optDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida')
  .optional()
  .nullable()
  .or(z.literal('').transform(() => undefined))
  .transform((v) => (v ? v : undefined));

export const ORDER_STATUS = ['aberta', 'finalizada'] as const;
export type OrderStatus = (typeof ORDER_STATUS)[number];

export const PAYMENT_METHODS = [
  'Dinheiro',
  'Pix',
  'Cartão de débito',
  'Cartão de crédito',
  'Transferência',
  'Boleto',
  'A combinar',
] as const;

export const CREDIT_CARD = 'Cartão de crédito';
export const MAX_INSTALLMENTS = 12;

/** Texto da forma de pagamento para exibição (ex.: "Cartão de crédito (3x)"). */
export function paymentLabel(o: { paymentMethod?: string | null; installments?: number | null }): string {
  if (!o.paymentMethod) return '';
  return o.paymentMethod === CREDIT_CARD && o.installments
    ? `${o.paymentMethod} (${o.installments}x)`
    : o.paymentMethod;
}

/* ---------- Catálogo de serviços ---------- */

/**
 * Chave de comparação de nomes: ignora maiúsculas, acentos e espaços repetidos.
 * Mesma regra da função SQL `service_key` (migration 0004).
 */
export function serviceKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export const serviceInputSchema = z.object({
  name: z.string().trim().min(2, 'Informe o nome do serviço').max(200),
});
export type ServiceInput = z.output<typeof serviceInputSchema>;

export interface Service {
  id: string;
  name: string;
}

export interface ServiceUsage extends Service {
  /** OS que usam o serviço. */
  orderCount: number;
  /** Linhas de OS que usam o serviço. */
  itemCount: number;
}

/* ---------- Clientes ---------- */

/** Campos que, além do nome, justificam um cadastro (cidade e UF vêm preenchidas por padrão). */
export const CLIENT_DATA_FIELDS = [
  'phone', 'email', 'cpf', 'cnpj', 'zipCode', 'address', 'addressNumber', 'neighborhood',
] as const;
export const CLIENT_FIELDS = [...CLIENT_DATA_FIELDS, 'city', 'state'] as const;
export type ClientField = (typeof CLIENT_FIELDS)[number];

export type ClientData = { name: string } & { [F in ClientField]?: string | null };

export type Client = { id: string; name: string; updatedAt: string } & { [F in ClientField]: string | null };

export interface ClientListResponse {
  data: Client[];
  total: number;
  page: number;
  pageSize: number;
}

export function hasClientData(c: ClientData): boolean {
  return CLIENT_DATA_FIELDS.some((f) => c[f]?.trim());
}

/** Parte "cliente + endereço" de uma OS. */
export function orderClientData(o: { clientName: string } & { [F in ClientField]?: string | null }): ClientData {
  const data: ClientData = { name: o.clientName };
  for (const f of CLIENT_FIELDS) data[f] = o[f];
  return data;
}

export function clientDataChanged(a: ClientData, b: ClientData): boolean {
  return (['name', ...CLIENT_FIELDS] as const).some((f) => (a[f] ?? '').trim() !== (b[f] ?? '').trim());
}

const clientShape = {
  name: z.string().trim().min(1, 'Informe o nome do cliente').max(120),
  phone: optText(30),
  email: optText(120),
  cpf: optText(20),
  cnpj: optText(24),
  zipCode: optText(12),
  address: optText(160),
  addressNumber: optText(20),
  neighborhood: optText(80),
  city: optText(80),
  state: optText(2).transform((v) => v?.toUpperCase()),
};

/** Edição na tela Clientes. */
export const clientInputSchema = z.object(clientShape).superRefine((v, ctx) => {
  if (!hasClientData(v)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['name'],
      message: 'Informe ao menos um dado além do nome (telefone, e-mail, CPF, CNPJ ou endereço)',
    });
  }
});
export type ClientParsed = z.output<typeof clientInputSchema>;

/** Consulta feita antes de salvar a OS, para saber se o cadastro vai mudar. */
export const clientPreviewSchema = z.object({ ...clientShape, clientId: z.string().uuid().optional().nullable() });
export type ClientPreview = z.output<typeof clientPreviewSchema>;

/** O que fazer quando a OS traz dado diferente do cadastro. */
export const CLIENT_DECISIONS = ['update', 'keep', 'new'] as const;
export type ClientDecision = (typeof CLIENT_DECISIONS)[number];

export interface ClientChange {
  field: 'name' | ClientField;
  from: string;
  to: string;
}

export type ClientSyncPreview =
  | { action: 'none' | 'create' | 'complete' }
  | { action: 'conflict'; clientName: string; changes: ClientChange[]; canBeNew: boolean };

/* ---------- Desconto ---------- */

export const DISCOUNT_TYPES = ['valor', 'percentual'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export const orderItemSchema = z.object({
  quantity: z.coerce.number().positive('Quantidade deve ser maior que zero').max(9999),
  description: z.string().trim().min(1, 'Selecione um serviço da lista').max(200),
  unitPrice: z.coerce.number().min(0, 'Valor inválido').max(9_999_999),
  /** Serviço do catálogo. Só itens antigos (texto livre) podem vir sem ele, e apenas em OS aberta. */
  serviceId: z.string().uuid('Selecione um serviço da lista').optional().nullable(),
});
export type OrderItemInput = z.infer<typeof orderItemSchema>;

export const orderInputSchema = z
  .object({
    clientName: z.string().trim().min(1, 'Informe o nome do cliente').max(120),
    vehicle: z.string().trim().min(1, 'Informe o veículo').max(80),
    plate: z
      .string()
      .trim()
      .min(1, 'Informe a placa')
      .max(10)
      .transform((v) => v.toUpperCase()),
    phone: optText(30),
    email: optText(120),
    cpf: optText(20),
    cnpj: optText(24),
    address: optText(160),
    addressNumber: optText(20),
    neighborhood: optText(80),
    city: optText(80),
    state: optText(2).transform((v) => v?.toUpperCase()),
    zipCode: optText(12),
    color: optText(40),
    year: optText(10),
    employee: optText(80),
    /** Sempre obrigatória, inclusive em OS aberta. Pode ser retroativa (ex.: OS de ontem). */
    entryDate: z
      .string({ required_error: 'Informe a data de entrada', invalid_type_error: 'Informe a data de entrada' })
      .min(1, 'Informe a data de entrada')
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida'),
    /** Obrigatória só para finalizar (ver superRefine). */
    exitDate: optDate,
    hours: optText(20),
    diagnosis: optText(2000),
    warranty: optText(60),
    paymentMethod: optText(40),
    /** Parcelas: só vale (e é obrigatório) quando a forma de pagamento é cartão de crédito. */
    installments: z.preprocess(
      (v) => (v === '' || v === null ? undefined : v),
      z.coerce.number().int('Parcelas inválidas').min(1, 'Parcelas inválidas').max(MAX_INSTALLMENTS, 'Parcelas inválidas').optional(),
    ),
    /** Desconto opcional: em R$ ('valor') ou em % ('percentual'). Vazio ou zero = sem desconto. */
    discountType: z.enum(DISCOUNT_TYPES).optional().nullable(),
    discountValue: z.preprocess(
      (v) => (v === '' || v === null ? undefined : v),
      z.coerce
        .number({ invalid_type_error: 'Desconto inválido' })
        .min(0, 'Desconto inválido')
        .max(9_999_999, 'Desconto inválido')
        .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, 'Use no máximo 2 casas decimais')
        .optional(),
    ),
    status: z.enum(ORDER_STATUS).default('aberta'),
    items: z.array(orderItemSchema).max(100).default([]),
    /** Cadastro escolhido na lista de sugestões (não é gravado na OS). */
    clientId: z.string().uuid().optional().nullable(),
    clientDecision: z.enum(CLIENT_DECISIONS).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.entryDate && v.exitDate && v.exitDate < v.entryDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['exitDate'],
        message: 'A data de saída não pode ser anterior à data de entrada',
      });
    }
    if (v.discountValue) {
      const message = !v.discountType
        ? 'Informe se o desconto é em R$ ou em %'
        : v.discountType === 'percentual' && v.discountValue > 100
          ? 'O desconto não pode passar de 100%'
          : v.discountType === 'valor' && v.discountValue > calcTotal(v.items)
            ? 'O desconto não pode ser maior que o total'
            : '';
      if (message) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['discountValue'], message });
    }
    if (v.status === 'finalizada' && !v.paymentMethod) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['paymentMethod'],
        message: 'Informe a forma de pagamento para finalizar a OS',
      });
    }
    if (v.status === 'finalizada' && !v.exitDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['exitDate'],
        message: 'Informe a data de saída para finalizar a OS',
      });
    }
    if (v.paymentMethod === CREDIT_CARD && !v.installments) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['installments'],
        message: 'Informe em quantas vezes foi pago',
      });
    }
    if (v.status === 'finalizada' && v.items.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['items'],
        message: 'Adicione ao menos um serviço para finalizar a OS',
      });
    }
    if (v.status === 'finalizada') {
      v.items.forEach((item, i) => {
        if (!item.serviceId) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['items', i, 'description'],
            message: 'Selecione um serviço da lista',
          });
        }
      });
    }
  });

/** Tipo do formulário (antes da validação) e do que a API recebe já validado. */
export type OrderInput = z.input<typeof orderInputSchema>;
export type OrderParsed = z.output<typeof orderInputSchema>;

export interface ServiceOrderItem {
  id: string;
  serviceId: string | null;
  quantity: number;
  description: string;
  unitPrice: number;
}

export interface ServiceOrder {
  id: string;
  number: number;
  clientName: string;
  vehicle: string;
  plate: string;
  phone: string | null;
  email: string | null;
  cpf: string | null;
  cnpj: string | null;
  address: string | null;
  addressNumber: string | null;
  neighborhood: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
  color: string | null;
  year: string | null;
  employee: string | null;
  entryDate: string | null;
  exitDate: string | null;
  hours: string | null;
  diagnosis: string | null;
  warranty: string | null;
  paymentMethod: string | null;
  installments: number | null;
  status: OrderStatus;
  discountType: DiscountType | null;
  /** O que foi digitado: reais ou percentual, conforme `discountType`. */
  discountValue: number | null;
  /** Desconto em reais (0 = sem desconto). */
  discountAmount: number;
  /** Valor a pagar (já com o desconto). */
  total: number;
  items: ServiceOrderItem[];
  createdAt: string;
  updatedAt: string;
}

export type ServiceOrderSummary = Omit<ServiceOrder, 'items'>;

export interface OrderListResponse {
  data: ServiceOrderSummary[];
  total: number;
  page: number;
  pageSize: number;
  /** Soma em reais de todas as OS do filtro (todas as páginas). Só vem quando há busca ou status. */
  filteredAmount?: number;
}

/* ---------- Financeiro ---------- */

/** Filtro do relatório: `from` obrigatório; `to` opcional (vazio = só o dia de `from`). */
export const financeQuerySchema = z
  .object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data de início'),
    to: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data final inválida')
      .optional()
      .or(z.literal('').transform(() => undefined)),
  })
  .superRefine((v, ctx) => {
    if (v.to && v.to < v.from) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['to'],
        message: 'A data final não pode ser anterior à data inicial',
      });
    }
  });
export type FinanceQuery = z.output<typeof financeQuerySchema>;

/** Rótulo usado quando a OS finalizada não tem forma de pagamento. */
export const NO_PAYMENT_METHOD = 'Não informada';

export interface FinanceOrder {
  id: string;
  number: number;
  clientName: string;
  vehicle: string;
  plate: string;
  /** Valor pago (total da OS). */
  total: number;
  /** Forma de pagamento "pura" (ou NO_PAYMENT_METHOD); usada para agrupar/filtrar. */
  method: string;
  installments: number | null;
  entryDate: string | null;
  exitDate: string | null;
  items: FinanceOrderItem[];
}

export interface FinanceOrderItem {
  /** Agrupador: id do serviço ou, em item antigo sem vínculo, a chave do texto. */
  key: string;
  name: string;
  quantity: number;
  total: number;
}

export interface FinanceServiceSummary {
  key: string;
  name: string;
  total: number;
  /** Soma das quantidades. */
  quantity: number;
  /** Número de OS com o serviço. */
  count: number;
}

export interface FinanceMethodSummary {
  method: string;
  total: number;
  count: number;
}

export interface FinanceReport {
  from: string;
  to: string;
  total: number;
  count: number;
  byMethod: FinanceMethodSummary[];
  byService: FinanceServiceSummary[];
  orders: FinanceOrder[];
}

export const createUserSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido').max(160),
});
export type CreateUserInput = z.infer<typeof createUserSchema>;

export interface StaffUser {
  uid: string;
  email: string;
  disabled: boolean;
  mustChangePassword: boolean;
  createdAt: string | null;
  lastSignInAt: string | null;
}

export interface CreatedUserResponse {
  uid: string;
  email: string;
  tempPassword: string;
}

/** Soma dos itens (mesma regra usada no banco). */
export function calcTotal(items: { quantity: number; unitPrice: number }[]): number {
  const cents = items.reduce(
    (acc, i) => acc + Math.round(Number(i.quantity) * Number(i.unitPrice) * 100),
    0,
  );
  return cents / 100;
}

/**
 * Subtotal, desconto, valor a pagar e o rateio do desconto entre os itens (mesma ordem de `items`).
 * O desconto em reais segue a mesma regra de `save_service_order` (migration 0005).
 * O rateio é proporcional ao valor de cada item, em centavos, e a soma fecha exatamente.
 */
export function calcOrderTotals(
  items: { quantity: number; unitPrice: number }[],
  type?: DiscountType | null,
  value?: number | null,
) {
  const gross = items.map((i) => Math.round(Number(i.quantity) * Number(i.unitPrice) * 100));
  const subtotal = gross.reduce((acc, c) => acc + c, 0);

  let discount = 0;
  if (type && value && value > 0) {
    discount =
      type === 'percentual'
        ? Math.round((subtotal * Math.round(value * 100)) / 10_000)
        : Math.round(value * 100);
    discount = Math.min(discount, subtotal);
  }

  // Cada item recebe a parte inteira; os centavos que sobram vão para os maiores restos.
  const shares = gross.map((c) => (subtotal ? Math.floor((discount * c) / subtotal) : 0));
  let left = discount - shares.reduce((acc, c) => acc + c, 0);
  const byRemainder = gross
    .map((c, idx) => ({ idx, rest: subtotal ? (discount * c) % subtotal : 0 }))
    .sort((a, b) => b.rest - a.rest || a.idx - b.idx);
  for (const { idx } of byRemainder) {
    if (left <= 0) break;
    shares[idx] += 1;
    left -= 1;
  }

  return {
    subtotal: subtotal / 100,
    discount: discount / 100,
    total: (subtotal - discount) / 100,
    /** Percentual que o desconto representa sobre o subtotal. */
    percent: subtotal ? (discount / subtotal) * 100 : 0,
    lines: gross.map((c, idx) => ({
      gross: c / 100,
      discount: shares[idx] / 100,
      net: (c - shares[idx]) / 100,
    })),
  };
}

/** 47.3684… -> "47,37%". */
export function formatPercent(n: number): string {
  return `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
}

/** Nome do PDF: "Nome do cliente - Veículo - PLACA.pdf" (sem acentos/caracteres inválidos). */
export function pdfFileName(o: { clientName: string; vehicle: string; plate: string }): string {
  const clean = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[\\/:*?"<>|\r\n\t]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  return `${clean(o.clientName)} - ${clean(o.vehicle)} - ${clean(o.plate).toUpperCase()}.pdf`;
}

/* ---------- Mensagem do WhatsApp ---------- */

/** Dados da OS que a mensagem pode usar. */
type MessageOrder = Pick<
  ServiceOrder,
  | 'number' | 'clientName' | 'vehicle' | 'plate' | 'color' | 'year' | 'entryDate' | 'exitDate' | 'total'
  | 'discountAmount' | 'paymentMethod' | 'installments' | 'warranty' | 'employee'
> & { items: { description: string }[] };

const money = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const shortDate = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '');

/** Variáveis `{{Nome}}` disponíveis. Para criar uma nova, basta acrescentar aqui. */
export const WHATSAPP_VARIABLES: { name: string; label: string; value: (o: MessageOrder) => string }[] = [
  { name: 'NomeCliente', label: 'Nome do cliente', value: (o) => o.clientName },
  { name: 'PrimeiroNome', label: 'Primeiro nome', value: (o) => o.clientName.trim().split(/\s+/)[0] },
  { name: 'NumeroOS', label: 'Número da OS', value: (o) => String(o.number) },
  { name: 'valorDaOS', label: 'Valor da OS', value: (o) => money(o.total) },
  { name: 'Desconto', label: 'Desconto', value: (o) => money(o.discountAmount) },
  { name: 'Veiculo', label: 'Veículo', value: (o) => o.vehicle },
  { name: 'PlacaVeiculo', label: 'Placa', value: (o) => o.plate },
  { name: 'CorVeiculo', label: 'Cor', value: (o) => o.color ?? '' },
  { name: 'AnoVeiculo', label: 'Ano', value: (o) => o.year ?? '' },
  { name: 'DataEntrada', label: 'Data de entrada', value: (o) => shortDate(o.entryDate) },
  { name: 'DataSaida', label: 'Data de saída', value: (o) => shortDate(o.exitDate) },
  { name: 'Servicos', label: 'Serviços', value: (o) => o.items.map((i) => i.description).join(', ') },
  { name: 'FormaPagamento', label: 'Forma de pagamento', value: (o) => paymentLabel(o) },
  { name: 'Garantia', label: 'Garantia', value: (o) => o.warranty ?? '' },
  { name: 'Funcionario', label: 'Funcionário', value: (o) => o.employee ?? '' },
];

export const DEFAULT_WHATSAPP_MESSAGE =
  'Olá, {{NomeCliente}}! Segue a Ordem de Serviço nº {{NumeroOS}} do veículo {{Veiculo}} ({{PlacaVeiculo}}). Total: {{valorDaOS}}. Friocar';

export const MAX_WHATSAPP_MESSAGE = 1000;

const VARIABLE = /\{\{\s*([^{}]*?)\s*\}\}/g;
const findVariable = (name: string) => WHATSAPP_VARIABLES.find((v) => v.name.toLowerCase() === name.toLowerCase());

/** Troca as variáveis pelos dados da OS (maiúsculas/minúsculas não importam). */
export function renderWhatsappMessage(template: string, order: MessageOrder): string {
  return template.replace(VARIABLE, (match, name: string) => findVariable(name)?.value(order) ?? match);
}

export const whatsappMessageSchema = z.object({
  template: z
    .string()
    .trim()
    .min(1, 'Escreva a mensagem')
    .max(MAX_WHATSAPP_MESSAGE, `Use no máximo ${MAX_WHATSAPP_MESSAGE} caracteres`)
    .superRefine((text, ctx) => {
      const unknown = [...text.matchAll(VARIABLE)].filter((m) => !findVariable(m[1])).map((m) => m[0]);
      if (unknown.length) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Variável desconhecida: ${unknown.join(', ')}` });
      }
    }),
});

export interface WhatsappMessageSetting {
  template: string;
}
