import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { OrderListResponse, OrderParsed, ServiceOrder, serviceKey } from '@friocar/shared';
import { ClientsService } from '../clients/clients.service';
import { SupabaseService } from '../supabase/supabase.service';
import { fromDbOrder, fromDbRow, toDbPayload } from './orders.mapper';

export interface ListQuery {
  search?: string;
  status?: string;
  page: number;
  pageSize: number;
}

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly clients: ClientsService,
  ) {}

  async list(q: ListQuery): Promise<OrderListResponse> {
    const from = (q.page - 1) * q.pageSize;
    const status = q.status === 'aberta' || q.status === 'finalizada' ? q.status : null;
    // Remove caracteres que têm significado na sintaxe de filtros do PostgREST (evita injeção de filtro).
    const s = (q.search ?? '').replace(/[^\p{L}\p{N}\s-]/gu, '').trim().slice(0, 60);
    const parts = s ? [`client_name.ilike.%${s}%`, `plate.ilike.%${s}%`, `vehicle.ilike.%${s}%`] : [];
    if (/^\d{1,9}$/.test(s)) parts.push(`number.eq.${s}`);

    // A listagem e a soma precisam aplicar exatamente os mesmos filtros.
    const filtered = (columns: '*' | 'total', count?: 'exact') => {
      let query = this.supabase.client.from('service_orders').select(columns, { count });
      if (status) query = query.eq('status', status);
      if (parts.length) query = query.or(parts.join(','));
      return query;
    };

    const [{ data, count, error }, filteredAmount] = await Promise.all([
      filtered('*', 'exact')
        .order('number', { ascending: false })
        .range(from, from + q.pageSize - 1),
      status || s
        ? this.sumTotals((start, end) =>
            filtered('total')
              .order('number')
              .range(start, end),
          )
        : undefined,
    ]);
    if (error) this.fail('listar', error);
    return {
      data: (data ?? []).map(fromDbRow),
      total: count ?? 0,
      page: q.page,
      pageSize: q.pageSize,
      filteredAmount,
    };
  }

  /** Soma o `total` de todas as linhas, lendo em lotes (o Supabase limita as linhas por consulta). */
  private async sumTotals(
    fetch: (start: number, end: number) => PromiseLike<{
      data: { total: unknown }[] | null;
      error: { message: string; code?: string } | null;
    }>,
  ): Promise<number> {
    let cents = 0;
    for (let start = 0; ; ) {
      const { data, error } = await fetch(start, start + 999);
      if (error) this.fail('somar', error);
      if (!data?.length) return cents / 100;
      for (const row of data) cents += Math.round(Number(row.total) * 100);
      start += data.length;
    }
  }

  async get(id: string): Promise<ServiceOrder> {
    const { data, error } = await this.supabase.client
      .from('service_orders')
      .select('*, items:service_order_items(*)')
      .eq('id', id)
      .maybeSingle();
    if (error) this.fail('buscar', error);
    if (!data) throw new NotFoundException('OS não encontrada');
    return fromDbOrder(data);
  }

  async save(id: string | null, input: OrderParsed, userEmail: string): Promise<ServiceOrder> {
    const current = id ? await this.get(id) : null;
    // OS finalizada é somente leitura: só pode ser reaberta (status 'aberta').
    if (current?.status === 'finalizada' && input.status === 'finalizada') {
      throw new ConflictException('OS finalizada não pode ser alterada. Reabra a OS para editar.');
    }
    this.assertServicesFromCatalog(input, current);
    const { order, items } = toDbPayload(input);
    const { data, error } = await this.supabase.client.rpc('save_service_order', {
      p_id: id,
      p_order: order,
      p_items: items,
      p_user: userEmail,
    });
    if (error) {
      if (error.code === 'P0002') throw new NotFoundException('OS não encontrada');
      // Formulário aberto com um serviço que foi excluído nesse meio tempo (FK de service_id).
      if (error.code === '23503') {
        throw new BadRequestException('Um serviço desta OS foi excluído. Selecione o serviço novamente.');
      }
      this.fail('salvar', error);
    }
    await this.clients.syncFromOrder(input, current, userEmail);
    return this.get(data as string);
  }

  /**
   * Todo item precisa ser um serviço do catálogo. Exceção: texto livre antigo que já estava
   * sem vínculo nesta OS (permite reabrir/salvar como aberta sem perder o item).
   */
  private assertServicesFromCatalog(input: OrderParsed, current: ServiceOrder | null) {
    const legacy = new Set(
      (current?.items ?? []).filter((i) => !i.serviceId).map((i) => serviceKey(i.description)),
    );
    const invalid = input.items.findIndex((i) => !i.serviceId && !legacy.has(serviceKey(i.description)));
    if (invalid >= 0) {
      const message = 'Selecione um serviço da lista';
      throw new BadRequestException({ message, issues: [{ path: `items.${invalid}.description`, message }] });
    }
  }

  private fail(action: string, error: { message: string; code?: string }): never {
    this.logger.error(`Falha ao ${action} OS: ${error.code ?? ''} ${error.message}`);
    throw new InternalServerErrorException('Erro ao acessar o banco de dados');
  }
}
