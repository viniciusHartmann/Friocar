import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { Service } from '@friocar/shared';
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

  private fail(action: string, error: { message: string; code?: string }): never {
    this.logger.error(`Falha ao ${action} serviço: ${error.code ?? ''} ${error.message}`);
    throw new InternalServerErrorException('Erro ao acessar o banco de dados');
  }
}
