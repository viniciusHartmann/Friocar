import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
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

  @Get('usage')
  listWithUsage() {
    return this.services.listWithUsage();
  }

  @Post()
  create(@Body(new ZodPipe(serviceInputSchema)) body: ServiceInput, @CurrentUser() user: AuthUser) {
    return this.services.findOrCreate(body.name, user.email);
  }

  @Put(':id')
  rename(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(serviceInputSchema)) body: ServiceInput) {
    return this.services.rename(id, body.name);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('replacementId', new ParseUUIDPipe({ optional: true })) replacementId?: string,
  ) {
    return this.services.remove(id, replacementId ?? null);
  }
}
