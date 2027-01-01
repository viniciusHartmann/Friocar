import {
  Body,
  Controller,
  DefaultValuePipe,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { clientInputSchema, ClientParsed, ClientPreview, clientPreviewSchema } from '@friocar/shared';
import { ZodPipe } from '../common/zod.pipe';
import { ClientsService } from './clients.service';

@Controller('clients')
export class ClientsController {
  constructor(private readonly clients: ClientsService) {}

  @Get()
  list(
    @Query('search') search?: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page = 1,
    @Query('pageSize', new DefaultValuePipe(20), ParseIntPipe) pageSize = 20,
  ) {
    return this.clients.list(search, Math.max(1, page), Math.min(100, Math.max(1, pageSize)));
  }

  @Post('preview')
  @HttpCode(200)
  preview(@Body(new ZodPipe(clientPreviewSchema)) body: ClientPreview) {
    return this.clients.preview(body);
  }

  @Put(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(clientInputSchema)) body: ClientParsed) {
    return this.clients.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.clients.remove(id);
  }
}
