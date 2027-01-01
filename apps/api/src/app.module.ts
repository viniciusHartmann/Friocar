import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { FirebaseAuthGuard } from './auth/auth.guard';
import { ClientsController } from './clients/clients.controller';
import { ClientsService } from './clients/clients.service';
import { Env, validateEnv } from './config/env';
import { FirebaseService } from './firebase/firebase.service';
import { FinanceController } from './finance/finance.controller';
import { FinanceService } from './finance/finance.service';
import { HealthController } from './health/health.controller';
import { OrdersController } from './orders/orders.controller';
import { OrdersService } from './orders/orders.service';
import { ServicesController } from './services/services.controller';
import { ServicesService } from './services/services.service';
import { SettingsController } from './settings/settings.controller';
import { SignatureController } from './signature/signature.controller';
import { SupabaseService } from './supabase/supabase.service';
import { UsersController } from './users/users.controller';
import { UsersService } from './users/users.service';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    // Limite geral por IP (em memória: suficiente para 1 instância).
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => [
        { ttl: 60_000, limit: config.get('RATE_LIMIT_PER_MINUTE', { infer: true }) },
      ],
    }),
  ],
  controllers: [HealthController, OrdersController, FinanceController, ServicesController, ClientsController, SignatureController, SettingsController, UsersController],
  providers: [
    FirebaseService,
    SupabaseService,
    OrdersService,
    FinanceService,
    UsersService,
    ServicesService,
    ClientsService,
    // Ordem importa: primeiro rate limit, depois autenticação.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: FirebaseAuthGuard },
  ],
})
export class AppModule {}
