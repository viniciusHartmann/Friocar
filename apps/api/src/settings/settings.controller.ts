import { Body, Controller, Get, InternalServerErrorException, Logger, Put } from '@nestjs/common';
import { DEFAULT_WHATSAPP_MESSAGE, whatsappMessageSchema, WhatsappMessageSetting } from '@friocar/shared';
import { AuthUser, CurrentUser } from '../auth/auth.decorators';
import { ZodPipe } from '../common/zod.pipe';
import { SupabaseService } from '../supabase/supabase.service';

const KEY = 'whatsapp_message';

@Controller('settings')
export class SettingsController {
  private readonly logger = new Logger(SettingsController.name);

  constructor(private readonly supabase: SupabaseService) {}

  @Get('whatsapp-message')
  async getWhatsappMessage(): Promise<WhatsappMessageSetting> {
    const { data, error } = await this.supabase.client.from('app_settings').select('value').eq('key', KEY).maybeSingle();
    // Sem a tabela (migration 0006) ou com o banco instável, o envio segue com a mensagem padrão.
    if (error) this.logger.warn(`Mensagem do WhatsApp indisponível: ${error.code ?? ''} ${error.message}`);
    return { template: (data?.value as string | undefined) ?? DEFAULT_WHATSAPP_MESSAGE };
  }

  @Put('whatsapp-message')
  async saveWhatsappMessage(
    @Body(new ZodPipe(whatsappMessageSchema)) body: WhatsappMessageSetting,
    @CurrentUser() user: AuthUser,
  ): Promise<WhatsappMessageSetting> {
    const { error } = await this.supabase.client
      .from('app_settings')
      .upsert({ key: KEY, value: body.template, updated_by: user.email, updated_at: new Date().toISOString() });
    if (error) {
      this.logger.error(`Falha ao salvar a mensagem do WhatsApp: ${error.code ?? ''} ${error.message}`);
      throw new InternalServerErrorException('Não foi possível salvar a mensagem no banco de dados');
    }
    return { template: body.template };
  }
}
