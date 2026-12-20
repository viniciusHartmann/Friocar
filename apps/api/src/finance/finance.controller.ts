import { Controller, Get, Query } from '@nestjs/common';
import { financeQuerySchema, FinanceQuery } from '@friocar/shared';
import { ZodPipe } from '../common/zod.pipe';
import { FinanceService } from './finance.service';

@Controller('finance')
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  /** GET /finance?from=YYYY-MM-DD&to=YYYY-MM-DD (to opcional) */
  @Get()
  report(@Query(new ZodPipe(financeQuerySchema)) query: FinanceQuery) {
    return this.finance.report(query);
  }
}
