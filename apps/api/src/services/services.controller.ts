import { Body, Controller, Get, Post } from '@nestjs/common';
import { serviceInputSchema, ServiceInput } from '@friocar/shared';
import { AuthUser, CurrentUser } from '../auth/auth.decorators';
import { ZodPipe } from '../common/zod.pipe';
import { ServicesService } from './services.service';

@Controller('services')
export class ServicesController {
  constructor(private readonly services: ServicesService) {}

  @Get()
  list() {
    return this.services.list();
  }

  @Post()
  create(@Body(new ZodPipe(serviceInputSchema)) body: ServiceInput, @CurrentUser() user: AuthUser) {
    return this.services.findOrCreate(body.name, user.email);
  }
}
