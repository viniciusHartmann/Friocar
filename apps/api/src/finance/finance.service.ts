import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import {
  calcOrderTotals,
  FinanceMethodSummary,
  FinanceOrder,
  FinanceOrderItem,
  FinanceQuery,
  FinanceReport,
  FinanceServiceSummary,
  NO_PAYMENT_METHOD,
  serviceKey,
} from '@friocar/shared';
import { SupabaseService } from '../supabase/supabase.service';

const PAGE = 1000; // limite por requisição do PostgREST
const MAX_PAGES = 20; // trava de segurança (20 mil OS por consulta)

type Row = Record<string, unknown>;

interface ItemRow {
  service_id: string | null;
  description: string;
  quantity: number | string;
  unit_price: number | string;
  service: { name: string } | null;
}

/**
 * Junta os itens de uma OS por serviço (o mesmo serviço pode aparecer em mais de uma linha).
 * O valor é o líquido: o desconto da OS é rateado entre os itens.
 */
function groupItems(items: ItemRow[], discountAmount: number): FinanceOrderItem[] {
  const { lines } = calcOrderTotals(
    items.map((i) => ({ quantity: Number(i.quantity), unitPrice: Number(i.unit_price) })),
    'valor',
    discountAmount,
  );
  const acc = new Map<string, { name: string; quantity: number; cents: number }>();
  for (const [idx, i] of items.entries()) {
    const key = i.service_id ?? `texto:${serviceKey(i.description)}`;
    const cur = acc.get(key) ?? {
      name: i.service?.name ?? `${i.description} (sem vínculo)`,
      quantity: 0,
      cents: 0,
    };
    cur.quantity += Number(i.quantity);
    cur.cents += Math.round(lines[idx].net * 100);
    acc.set(key, cur);
  }
  return [...acc.entries()].map(([key, v]) => ({ key, name: v.name, quantity: v.quantity, total: v.cents / 100 }));
}

function summarizeServices(orders: FinanceOrder[]): FinanceServiceSummary[] {
  const acc = new Map<string, { name: string; quantity: number; cents: number; count: number }>();
  for (const item of orders.flatMap((o) => o.items)) {
    const cur = acc.get(item.key) ?? { name: item.name, quantity: 0, cents: 0, count: 0 };
    cur.quantity += item.quantity;
    cur.cents += Math.round(item.total * 100);
    cur.count += 1;
    acc.set(item.key, cur);
  }
  return [...acc.entries()]
    .map(([key, v]) => ({
      key,
      name: v.name,
      total: v.cents / 100,
      quantity: Math.round(v.quantity * 100) / 100,
      count: v.count,
    }))
    .sort((a, b) => b.total - a.total);
}
@Injectable()
export class FinanceService {
  private readonly logger = new Logger(FinanceService.name);

  constructor(private readonly supabase: SupabaseService) {}

  /**
   * Regra de negócio: "pagamento recebido" = OS FINALIZADA cuja data de SAÍDA está no período.
   * Sem `to`, considera apenas o dia de `from`.
   */
  async report(q: FinanceQuery): Promise<FinanceReport> {
    const from = q.from;
    const to = q.to ?? q.from;

    const rows: Row[] = [];
    for (let page = 0; page < MAX_PAGES; page++) {
      const { data, error } = await this.supabase.client
        .from('service_orders')
        .select(
          'id, number, client_name, vehicle, plate, total, discount_amount, payment_method, installments, entry_date, exit_date, ' +
            'items:service_order_items(service_id, description, quantity, unit_price, service:services(name))',
        )
        .eq('status', 'finalizada')
        .gte('exit_date', from)
        .lte('exit_date', to)
        .order('exit_date', { ascending: false })
        .order('number', { ascending: false })
        .range(page * PAGE, page * PAGE + PAGE - 1);
      if (error) {
        this.logger.error(`Falha ao gerar financeiro: ${error.code ?? ''} ${error.message}`);
        throw new InternalServerErrorException('Erro ao acessar o banco de dados');
      }
      rows.push(...((data as unknown as Row[]) ?? []));
      if (!data || data.length < PAGE) break;
    }

    const orders: FinanceOrder[] = rows.map((r) => ({
      id: String(r.id),
      number: Number(r.number),
      clientName: String(r.client_name),
      vehicle: String(r.vehicle),
      plate: String(r.plate),
      total: Number(r.total),
      method: (r.payment_method as string | null) || NO_PAYMENT_METHOD,
      installments: r.installments == null ? null : Number(r.installments),
      entryDate: (r.entry_date as string | null) ?? null,
      exitDate: (r.exit_date as string | null) ?? null,
      items: groupItems((r.items as ItemRow[]) ?? [], Number(r.discount_amount ?? 0)),
    }));

    // Somas em centavos para não acumular erro de ponto flutuante.
    const acc = new Map<string, { cents: number; count: number }>();
    let totalCents = 0;
    for (const o of orders) {
      const cents = Math.round(o.total * 100);
      totalCents += cents;
      const cur = acc.get(o.method) ?? { cents: 0, count: 0 };
      cur.cents += cents;
      cur.count += 1;
      acc.set(o.method, cur);
    }
    const byMethod: FinanceMethodSummary[] = [...acc.entries()]
      .map(([method, v]) => ({ method, total: v.cents / 100, count: v.count }))
      .sort((a, b) => b.total - a.total);

const byService = summarizeServices(orders);

    return { from, to, total: totalCents / 100, count: orders.length, byMethod, byService, orders };
  }
}
