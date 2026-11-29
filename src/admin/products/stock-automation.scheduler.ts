import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AdminProductsService } from './products.service.js';
import { AdminRealtimeGateway } from '../realtime/admin-realtime.gateway.js';

/**
 * Drives the out-of-stock state machine's automatic transitions
 * (temporary_hold -> in_stock | needs_review, scheduled_hold -> in_stock)
 * on a schedule, so they happen even when nobody opens an admin-authenticated
 * read in the meantime. See `AdminProductsService.runStockAutomationSweep()`.
 */
@Injectable()
export class StockAutomationScheduler {
  private readonly logger = new Logger(StockAutomationScheduler.name);
  private running = false;

  constructor(
    private readonly products: AdminProductsService,
    private readonly realtime: AdminRealtimeGateway,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleCron() {
    // A sweep that takes longer than 5 minutes should finish, not overlap.
    if (this.running) return;
    this.running = true;
    try {
      const transitions = await this.products.runStockAutomationSweep();
      for (const t of transitions) {
        this.logger.log(
          `${t.categorySlug}/${t.productId}: ${t.from} -> ${t.to}`,
        );
        if (t.to === 'needs_review') {
          this.realtime.notifyStockNeedsReview(t);
        }
      }
    } catch (err) {
      this.logger.error(
        'Stock automation sweep failed',
        err instanceof Error ? err.stack : String(err),
      );
    } finally {
      this.running = false;
    }
  }
}
