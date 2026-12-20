import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import {
  FinanceMethodSummary,
  FinanceOrder,
  FinanceQuery,
  FinanceReport,
  NO_PAYMENT_METHOD,
} from '@friocar/shared';
import { SupabaseService } from '../supabase/supabase.service';

const PAGE = 1000; // limite por requisição do PostgREST
const MAX_PAGES = 20; // trava de segurança (20 mil OS por consulta)

type Row = Record<string, unknown>;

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
        .select('id, number, client_name, vehicle, plate, total, payment_method, installments, entry_date, exit_date')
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
      rows.push(...((data as Row[]) ?? []));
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

    return { from, to, total: totalCents / 100, count: orders.length, byMethod, orders };
  }
}
