import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { createUserSchema, CreateUserInput } from '@friocar/shared';
import { AllowPasswordChange, AuthUser, CurrentUser } from '../auth/auth.decorators';
import { ZodPipe } from '../common/zod.pipe';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list() {
    return this.users.list();
  }

  /** Criação é sensível: no máximo 5 por minuto por IP. */
  @Post()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  create(@Body(new ZodPipe(createUserSchema)) body: CreateUserInput) {
    return this.users.create(body.email);
  }

  @Post('me/password-changed')
  @HttpCode(204)
  @AllowPasswordChange()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async passwordChanged(@CurrentUser() user: AuthUser) {
    await this.users.markPasswordChanged(user.uid);
  }

  @Delete(':uid')
  @HttpCode(204)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async remove(@Param('uid') uid: string, @CurrentUser() user: AuthUser) {
    await this.users.remove(uid, user.uid);
  }
}
