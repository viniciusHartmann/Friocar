import { CREDIT_CARD, OrderParsed, ServiceOrder, ServiceOrderItem, ServiceOrderSummary } from '@friocar/shared';

const toSnake = (k: string) => k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
const toCamel = (k: string) => k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

/** Converte o corpo validado (camelCase) no JSON esperado pela função SQL (snake_case). */
export function toDbPayload(input: OrderParsed) {
  // clientId e clientDecision só servem ao cadastro de clientes.
  const { items, clientId, clientDecision, ...fields } = input;
  const order: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) order[toSnake(k)] = v ?? null;
  // Parcelas só existem para cartão de crédito.
  if (input.paymentMethod !== CREDIT_CARD) order.installments = null;
  // Desconto vazio ou zero = sem desconto.
  if (!input.discountType || !input.discountValue) order.discount_type = order.discount_value = null;
  return {
    order,
    items: items.map((i) => ({
      quantity: i.quantity,
      description: i.description,
      unit_price: i.unitPrice,
      service_id: i.serviceId ?? null,
    })),
  };
}

type Row = Record<string, unknown>;

export function fromDbRow(row: Row): ServiceOrderSummary {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === 'items' || k === 'created_by') continue;
    out[toCamel(k)] = v;
  }
  out.total = Number(row.total);
  out.number = Number(row.number);
  out.discountValue = row.discount_value == null ? null : Number(row.discount_value);
  out.discountAmount = Number(row.discount_amount ?? 0);
  return out as unknown as ServiceOrderSummary;
}

export function fromDbOrder(row: Row): ServiceOrder {
  const items = ((row.items as Row[]) ?? [])
    .slice()
    .sort((a, b) => Number(a.position) - Number(b.position))
    .map(
      (i): ServiceOrderItem => ({
        id: String(i.id),
        serviceId: (i.service_id as string | null) ?? null,
        quantity: Number(i.quantity),
        description: String(i.description),
        unitPrice: Number(i.unit_price),
      }),
    );
  return { ...fromDbRow(row), items };
}
