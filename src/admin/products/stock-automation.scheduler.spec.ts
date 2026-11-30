import { Test, TestingModule } from '@nestjs/testing';
import { StockAutomationScheduler } from './stock-automation.scheduler.js';
import { AdminProductsService } from './products.service.js';
import { AdminRealtimeGateway } from '../realtime/admin-realtime.gateway.js';

describe('StockAutomationScheduler', () => {
  let scheduler: StockAutomationScheduler;
  const products = { runStockAutomationSweep: vi.fn() };
  const realtime = { notifyStockNeedsReview: vi.fn() };

  beforeEach(async () => {
    vi.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StockAutomationScheduler,
        { provide: AdminProductsService, useValue: products },
        { provide: AdminRealtimeGateway, useValue: realtime },
      ],
    }).compile();
    scheduler = module.get(StockAutomationScheduler);
  });

  it('broadcasts only the transitions that escalated to needs_review', async () => {
    products.runStockAutomationSweep.mockResolvedValue([
      { productId: 'a', categorySlug: 'sweets', from: 'temporary_hold', to: 'needs_review' },
      { productId: 'b', categorySlug: 'sweets', from: 'scheduled_hold', to: 'in_stock' },
    ]);

    await scheduler.handleCron();

    expect(realtime.notifyStockNeedsReview).toHaveBeenCalledTimes(1);
    expect(realtime.notifyStockNeedsReview).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 'a' }),
    );
  });

  it('does not let a slow sweep overlap with the next tick', async () => {
    let resolveSweep: (value: never[]) => void;
    products.runStockAutomationSweep.mockReturnValue(
      new Promise((resolve) => {
        resolveSweep = resolve;
      }),
    );

    const first = scheduler.handleCron();
    await scheduler.handleCron(); // should return immediately, skipped

    expect(products.runStockAutomationSweep).toHaveBeenCalledTimes(1);

    resolveSweep!([]);
    await first;
  });

  it('logs and swallows a failed sweep rather than throwing', async () => {
    products.runStockAutomationSweep.mockRejectedValue(new Error('db down'));

    await expect(scheduler.handleCron()).resolves.toBeUndefined();
  });
});
