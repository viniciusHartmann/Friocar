import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/auth.decorators';
import { SupabaseService } from '../supabase/supabase.service';

/**
 * Usado pelo Render (health check) e pelo ping externo (cron-job.org).
 * A consulta leve ao Supabase evita a pausa do banco por inatividade.
 */
@Controller('health')
export class HealthController {
  constructor(private readonly supabase: SupabaseService) {}

  @Get()
  @Public()
  @SkipThrottle()
  async check() {
    const { error } = await this.supabase.client
      .from('service_orders')
      .select('id', { head: true, count: 'exact' })
      .limit(1);
    if (error) throw new ServiceUnavailableException('database_unavailable');
    return { status: 'ok' };
  }
}
