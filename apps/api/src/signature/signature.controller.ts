import { Controller, Get, Logger, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';

// Bucket PRIVADO do Supabase Storage: a imagem não vai para o git nem para o site público.
const BUCKET = 'private';
const FILE = 'assinatura.png';

/** Assinatura do responsável usada no PDF. Só para usuários da equipe (guard global). */
@Controller('signature')
export class SignatureController {
  private readonly logger = new Logger(SignatureController.name);

  constructor(private readonly supabase: SupabaseService) {}

  @Get()
  async get() {
    const { data, error } = await this.supabase.client.storage.from(BUCKET).download(FILE);
    if (error || !data) {
      this.logger.warn(`Assinatura indisponível em ${BUCKET}/${FILE}: ${error?.message ?? 'vazio'}`);
      throw new NotFoundException('Assinatura não cadastrada');
    }
    const base64 = Buffer.from(await data.arrayBuffer()).toString('base64');
    return { dataUrl: `data:image/png;base64,${base64}` };
  }
}
