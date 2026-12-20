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

export const orderItemSchema = z.object({
  quantity: z.coerce.number().positive('Quantidade deve ser maior que zero').max(9999),
  description: z.string().trim().min(1, 'Descreva o serviço').max(200),
  unitPrice: z.coerce.number().min(0, 'Valor inválido').max(9_999_999),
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
    entryDate: optDate,
    exitDate: optDate,
    hours: optText(20),
    diagnosis: optText(2000),
    warranty: optText(60),
    paymentMethod: optText(40),
    status: z.enum(ORDER_STATUS).default('aberta'),
    items: z.array(orderItemSchema).max(100).default([]),
  })
  .superRefine((v, ctx) => {
    if (v.entryDate && v.exitDate && v.exitDate < v.entryDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['exitDate'],
        message: 'A data de saída não pode ser anterior à data de entrada',
      });
    }
    if (v.status === 'finalizada' && v.items.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['items'],
        message: 'Adicione ao menos um serviço para finalizar a OS',
      });
    }
  });

/** Tipo do formulário (antes da validação) e do que a API recebe já validado. */
export type OrderInput = z.input<typeof orderInputSchema>;
export type OrderParsed = z.output<typeof orderInputSchema>;

export interface ServiceOrderItem {
  id: string;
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
  status: OrderStatus;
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
