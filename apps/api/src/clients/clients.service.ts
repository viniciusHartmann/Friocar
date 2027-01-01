import { Injectable, InternalServerErrorException, Logger, NotFoundException } from '@nestjs/common';
import {
  Client,
  CLIENT_FIELDS,
  clientDataChanged,
  ClientDecision,
  ClientListResponse,
  ClientParsed,
  ClientPreview,
  ClientSyncPreview,
  ClientData,
  OrderParsed,
  orderClientData,
  ServiceOrder,
  serviceKey,
} from '@friocar/shared';
import { SupabaseService } from '../supabase/supabase.service';
import { ClientPatch, planClientSync } from './clients.sync';

type Row = Record<string, unknown>;

const toSnake = (k: string) => k.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
const toRow = (patch: ClientPatch): Row =>
  Object.fromEntries(Object.entries(patch).map(([k, v]) => [toSnake(k), v ?? null]));
const fromRow = (row: Row): Client =>
  ({
    id: row.id,
    name: row.name,
    updatedAt: row.updated_at,
    ...Object.fromEntries(CLIENT_FIELDS.map((f) => [f, row[toSnake(f)] ?? null])),
  }) as Client;
/** Todos os campos, com null nos vazios (para o que foi apagado ser mesmo apagado). */
const allFields = (data: ClientData): ClientPatch => ({
  name: data.name,
  ...Object.fromEntries(CLIENT_FIELDS.map((f) => [f, data[f] || null])),
});

@Injectable()
export class ClientsService {
  private readonly logger = new Logger(ClientsService.name);

  constructor(private readonly supabase: SupabaseService) {}

  async list(search: string | undefined, page: number, pageSize: number): Promise<ClientListResponse> {
    // Remove caracteres que têm significado na sintaxe de filtros do PostgREST (evita injeção de filtro).
    const s = (search ?? '').replace(/[^\p{L}\p{N}\s-]/gu, '').trim().slice(0, 60);
    // Telefone/CPF/CNPJ digitados com máscara são comparados só pelos dígitos.
    const digits = /^[\d\s().\/-]+$/.test(search ?? '') ? (search ?? '').replace(/\D/g, '').slice(0, 14) : '';

    let query = this.supabase.client.from('clients').select('*', { count: 'exact' });
    if (digits) {
      query = query.or(['phone_digits', 'cpf_digits', 'cnpj_digits'].map((c) => `${c}.ilike.%${digits}%`).join(','));
    } else if (s) {
      // Pontuação vira curinga, para "D'Avila" continuar sendo encontrado.
      query = query.ilike('name_key', `%${serviceKey(search!).slice(0, 60).replace(/[^\p{L}\p{N}\s-]/gu, '%')}%`);
    }
    const from = (page - 1) * pageSize;
    const { data, count, error } = await query.order('name_key').order('id').range(from, from + pageSize - 1);
    if (error) this.fail('listar', error);
    return { data: (data ?? []).map(fromRow), total: count ?? 0, page, pageSize };
  }

  async update(id: string, input: ClientParsed): Promise<Client> {
    return this.patch(id, allFields(input));
  }

  async remove(id: string): Promise<void> {
    const { data, error } = await this.supabase.client.from('clients').delete().eq('id', id).select('id');
    if (error) this.fail('excluir', error);
    if (!data?.length) throw new NotFoundException('Cliente não encontrado');
  }

  async preview({ clientId, ...data }: ClientPreview): Promise<ClientSyncPreview> {
    const plan = planClientSync(data, await this.candidates(data, clientId), clientId);
    if (plan.action !== 'conflict') return { action: plan.action };
    return { action: 'conflict', clientName: plan.client.name, changes: plan.changes, canBeNew: plan.canBeNew };
  }

  /**
   * Alimenta o cadastro a partir da OS recém-salva. A OS já está gravada,
   * então uma falha aqui só vai para o log.
   */
  async syncFromOrder(input: OrderParsed, previous: ServiceOrder | null, userEmail: string): Promise<void> {
    try {
      const data = orderClientData(input);
      // Editar uma OS antiga sem mexer no cliente não pode sobrescrever o cadastro atual.
      if (previous && !clientDataChanged(data, orderClientData(previous))) return;
      await this.apply(data, input.clientId, input.clientDecision, userEmail);
    } catch (e) {
      this.logger.error(`OS salva, mas o cadastro do cliente falhou: ${(e as Error).message}`);
    }
  }

  private async apply(
    data: ClientData,
    clientId: string | null | undefined,
    decision: ClientDecision | undefined,
    userEmail: string,
  ) {
    const plan = planClientSync(data, await this.candidates(data, clientId), clientId);
    if (plan.action === 'none') return;
    if (plan.action === 'create' || (plan.action === 'conflict' && decision === 'new' && plan.canBeNew)) {
      const { error } = await this.supabase.client
        .from('clients')
        .insert({ ...toRow(allFields(data)), created_by: userEmail });
      if (error) this.fail('cadastrar', error);
      return;
    }
    // Sem decisão do usuário, nada do que já está cadastrado é sobrescrito.
    const patch = plan.action === 'conflict' && decision === 'update' ? { ...plan.fills, ...plan.updates } : plan.fills;
    if (Object.keys(patch).length) await this.patch(plan.client.id, patch);
  }

  /** Cadastros que podem ser o cliente da OS. */
  private async candidates(data: ClientData, clientId?: string | null): Promise<Client[]> {
    const table = () => this.supabase.client.from('clients').select('*').limit(50);
    const queries = [table().eq('name_key', serviceKey(data.name)).order('updated_at', { ascending: false })];
    if (clientId) queries.push(table().eq('id', clientId));
    for (const f of ['cpf', 'cnpj'] as const) {
      const digits = (data[f] ?? '').replace(/\D/g, '');
      if (digits) queries.push(table().eq(`${f}_digits`, digits).order('updated_at', { ascending: false }));
    }
    const results = await Promise.all(queries);
    const byId = new Map<string, Client>();
    for (const { data: rows, error } of results) {
      if (error) this.fail('buscar', error);
      for (const row of rows ?? []) byId.set(row.id, fromRow(row));
    }
    return [...byId.values()];
  }

  private async patch(id: string, patch: ClientPatch): Promise<Client> {
    const { data, error } = await this.supabase.client
      .from('clients')
      .update({ ...toRow(patch), updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) this.fail('alterar', error);
    if (!data) throw new NotFoundException('Cliente não encontrado');
    return fromRow(data);
  }

  private fail(action: string, error: { message: string; code?: string }): never {
    this.logger.error(`Falha ao ${action} cliente: ${error.code ?? ''} ${error.message}`);
    throw new InternalServerErrorException('Erro ao acessar o banco de dados');
  }
}
