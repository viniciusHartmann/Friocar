import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Service, ServiceUsage } from '@friocar/shared';
import { SupabaseService } from '../supabase/supabase.service';

const PAGE = 1000; // limite por requisição do PostgREST

@Injectable()
export class ServicesService {
  private readonly logger = new Logger(ServicesService.name);

  constructor(private readonly supabase: SupabaseService) {}

  async list(): Promise<Service[]> {
    const all: Service[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await this.supabase.client
        .from('services')
        .select('id, name')
        .order('name_key')
        .range(from, from + PAGE - 1);
      if (error) this.fail('listar', error);
      all.push(...((data ?? []) as Service[]));
      if (!data || data.length < PAGE) return all;
    }
  }

  /** Cadastra o serviço; se já houver um equivalente (acento/maiúscula), devolve o existente. */
  async findOrCreate(name: string, userEmail: string): Promise<Service> {
    const { data, error } = await this.supabase.client.rpc('find_or_create_service', {
      p_name: name,
      p_user: userEmail,
    });
    if (error) this.fail('cadastrar', error);
    const row = data as Service;
    return { id: row.id, name: row.name };
  }

  async listWithUsage(): Promise<ServiceUsage[]> {
    const all: ServiceUsage[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await this.supabase.client.rpc('list_services_usage').range(from, from + PAGE - 1);
      if (error) this.fail('listar', error);
      const rows = (data ?? []) as { id: string; name: string; order_count: number; item_count: number }[];
      all.push(...rows.map((r) => ({ id: r.id, name: r.name, orderCount: r.order_count, itemCount: r.item_count })));
      if (rows.length < PAGE) return all;
    }
  }

  /** Renomeia e atualiza o nome em todas as OS que usam o serviço. */
  async rename(id: string, name: string): Promise<Service> {
    const { data, error } = await this.supabase.client.rpc('rename_service', { p_id: id, p_name: name });
    if (error) {
      if (error.code === '23505') throw new ConflictException('Já existe um serviço com esse nome');
      this.fail('renomear', error);
    }
    const row = data as Service;
    return { id: row.id, name: row.name };
  }

  /** Exclui; se o serviço estiver em alguma OS, o substituto é obrigatório. */
  async remove(id: string, replacementId: string | null): Promise<void> {
    const { error } = await this.supabase.client.rpc('delete_service', {
      p_id: id,
      p_replacement_id: replacementId,
    });
    if (!error) return;
    if (error.code === 'SV001') {
      throw new ConflictException('Este serviço está em OS lançadas. Escolha outro para substituí-lo.');
    }
    if (error.code === 'SV002') throw new BadRequestException('Serviço substituto inválido. Escolha outro.');
    this.fail('excluir', error);
  }

  private fail(action: string, error: { message: string; code?: string }): never {
    if (error.code === 'P0002') throw new NotFoundException('Serviço não encontrado');
    this.logger.error(`Falha ao ${action} serviço: ${error.code ?? ''} ${error.message}`);
    throw new InternalServerErrorException('Erro ao acessar o banco de dados');
  }
}
