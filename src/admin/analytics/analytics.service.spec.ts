import { Test, TestingModule } from '@nestjs/testing';
import { InternalServerErrorException } from '@nestjs/common';
import { SUPABASE_ADMIN_CLIENT } from '../../supabase/supabase.module.js';
import { AnalyticsService } from './analytics.service.js';
import {
  createQueryBuilder,
  createSupabaseMock,
} from '../../../test/utils/supabase-mock.js';

describe('AnalyticsService', () => {
  let service: AnalyticsService;
  const supabase = createSupabaseMock();

  beforeEach(async () => {
    vi.clearAllMocks();
    supabase.from.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        { provide: SUPABASE_ADMIN_CLIENT, useValue: supabase },
      ],
    }).compile();
    service = module.get(AnalyticsService);
  });

  it('returns today order count and revenue in IST', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-19T10:00:00Z')); // 15:30 IST

    const query = createQueryBuilder({
      data: [
        { total: 250, created_at: '2026-09-19T08:00:00.000Z' },
        { total: '175.50', created_at: '2026-09-19T10:30:00.000Z' },
        { total: 999, created_at: '2026-09-18T18:29:59.000Z' },
        { total: 999, created_at: '2026-09-19T18:30:00.000Z' },
      ],
    });
    supabase.from.mockReturnValue(query);

    await expect(service.getTodayAnalytics()).resolves.toEqual({
      totalOrders: 2,
      totalRevenue: 425.5,
    });

    expect(query.gte).toHaveBeenCalledWith(
      'created_at',
      '2026-09-18T18:30:00.000Z',
    );
    expect(query.lte).toHaveBeenCalledWith(
      'created_at',
      '2026-09-19T18:30:00.000Z',
    );

    vi.useRealTimers();
  });

  it('returns current period and date-wise revenue', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-19T10:00:00Z')); // Saturday, 15:30 IST

    supabase.from.mockReturnValue(createQueryBuilder({
      data: [
        { total: 100, created_at: '2026-09-19T08:00:00.000Z' },
        { total: '50.25', created_at: '2026-09-18T08:00:00.000Z' },
        { total: 200, created_at: '2026-09-13T08:00:00.000Z' },
        { total: 300, created_at: '2026-08-31T08:00:00.000Z' },
        { total: 999, created_at: '2026-09-20T08:00:00.000Z' },
      ],
    }));

    await expect(service.getRevenueAnalytics()).resolves.toEqual({
      dailyRevenue: 100,
      weeklyRevenue: 150.25,
      monthlyRevenue: 350.25,
      dateWiseRevenue: [
        { date: '2026-08-31', revenue: 300 },
        { date: '2026-09-13', revenue: 200 },
        { date: '2026-09-18', revenue: 50.25 },
        { date: '2026-09-19', revenue: 100 },
      ],
    });

    vi.useRealTimers();
  });

  it('returns the overall count of delivered orders', async () => {
    const query = createQueryBuilder({
      data: [{ id: 'ord_1' }, { id: 'ord_2' }, { id: 'ord_3' }],
    });
    supabase.from.mockReturnValue(query);

    await expect(service.getTotalCompletedOrders()).resolves.toEqual({
      totalCompletedOrders: 3,
    });
    expect(query.select).toHaveBeenCalledWith('id');
    expect(query.eq).toHaveBeenCalledWith('status', 'delivered');
  });

  it("returns today's order summaries newest first", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-19T10:00:00Z'));

    const query = createQueryBuilder({
      data: [
        {
          id: 'ord_2',
          order_number: 'JM-2026/09/19-2',
          customer: { fullName: 'Ramesh', phone: '9840012345' },
          total: '175.50',
          delivery_charge: '12.50',
          status: 'preparing',
          created_at: '2026-09-19T09:00:00.000Z',
        },
      ],
    });
    supabase.from.mockReturnValue(query);

    await expect(service.getTodayOrders()).resolves.toEqual([
      {
        id: 'ord_2',
        order_number: 'JM-2026/09/19-2',
        customer: { fullName: 'Ramesh', phone: '9840012345' },
        amount: 175.5,
        deliveryCharge: 12.5,
        status: 'preparing',
        order_date_time: '2026-09-19T09:00:00.000Z',
      },
    ]);
    expect(query.gte).toHaveBeenCalledWith(
      'created_at',
      '2026-09-18T18:30:00.000Z',
    );
    expect(query.lt).toHaveBeenCalledWith(
      'created_at',
      '2026-09-19T18:30:00.000Z',
    );
    expect(query.order).toHaveBeenCalledWith('created_at', { ascending: false });

    vi.useRealTimers();
  });

  it('returns daily date-wise order counts', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-09-19T10:00:00Z'));

    const query = createQueryBuilder({
      data: [
        { id: 'ord_1', created_at: '2026-09-19T08:00:00.000Z' },
        { id: 'ord_2', created_at: '2026-09-19T09:00:00.000Z' },
      ],
    });
    supabase.from.mockReturnValue(query);

    await expect(service.getOrdersChart('daily')).resolves.toEqual([
      { date: '2026-09-19', orderCount: 2 },
    ]);
    expect(query.gte).toHaveBeenCalledWith(
      'created_at',
      '2026-09-18T18:30:00.000Z',
    );

    vi.useRealTimers();
  });

  it('rejects an invalid chart period', async () => {
    await expect(service.getOrdersChart('yearly')).rejects.toMatchObject({
      status: 400,
    });
  });

  describe('getSalesAnalytics', () => {
    it('aggregates order, payment, date, and product sales', async () => {
      supabase.from.mockReturnValue(
        createQueryBuilder({
          data: [
            {
              total: '12.35',
              delivery_charge: '2.35',
              status: 'delivered',
              payment_method: 'card',
              created_at: '2026-09-19T08:00:00.000Z',
              items: [
                { name: 'Mysore Pak', quantity: 2, line_total: '10.00' },
                { name: 'Laddu', quantity: 1, line_total: 2.35 },
              ],
            },
            {
              total: 20,
              delivery_charge: 5,
              status: 'preparing',
              payment_method: 'cash',
              created_at: '2026-09-19T10:00:00.000Z',
              items: [{ name: 'Mysore Pak', quantity: 3, line_total: 15 }],
            },
          ],
        }),
      );

      await expect(
        service.getSalesAnalytics('2026-09-01', '2026-09-30'),
      ).resolves.toEqual({
        summary: {
          totalOrders: 2,
          totalRevenue: 32.35,
          totalDeliveryFees: 7.35,
        },
        byStatus: { delivered: 1, preparing: 1 },
        byPayment: { card: 1, cash: 1 },
        byDate: [
          { date: '2026-09-19', orders: 2, revenue: 32.35 },
        ],
        topProducts: [
          { name: 'Mysore Pak', unitsSold: 5, revenue: 25 },
          { name: 'Laddu', unitsSold: 1, revenue: 2.35 },
        ],
      });

      const query = supabase.from.mock.results[0].value;
      expect(query.gte).toHaveBeenCalledWith('created_at', '2026-09-01');
      expect(query.lte).toHaveBeenCalledWith('created_at', '2026-09-30');
    });

    it('returns zero totals when there are no orders', async () => {
      supabase.from.mockReturnValue(createQueryBuilder({ data: [] }));

      await expect(service.getSalesAnalytics()).resolves.toMatchObject({
        summary: {
          totalOrders: 0,
          totalRevenue: 0,
          totalDeliveryFees: 0,
        },
        byDate: [],
        topProducts: [],
      });
    });

    it('surfaces database errors', async () => {
      supabase.from.mockReturnValue(
        createQueryBuilder({ error: { message: 'orders unavailable' } }),
      );

      await expect(service.getSalesAnalytics()).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });
  });

  describe('getStockOuts', () => {
    it('separates unavailable and low-stock products and applies threshold', async () => {
      supabase.from.mockReturnValue(
        createQueryBuilder({
          data: [
            {
              category_slug: 'sweets',
              category_name: 'Sweets',
              products: [
                {
                  product_id: 'p1',
                  name: 'Unavailable',
                  stock_state: 'permanent_out_of_stock',
                  stock: 0,
                },
                {
                  product_id: 'p2',
                  name: 'Low stock',
                  stock_state: 'in_stock',
                  stock: 5,
                },
                {
                  product_id: 'p3',
                  name: 'Healthy stock',
                  stock_state: 'in_stock',
                  stock: 11,
                },
                {
                  product_id: 'p4',
                  name: 'Untracked stock',
                  stock_state: 'in_stock',
                  stock: null,
                },
              ],
            },
            { category_slug: 'drinks', products: null },
          ],
        }),
      );

      await expect(service.getStockOuts(10)).resolves.toEqual({
        threshold: 10,
        summary: { outOfStockCount: 1, lowStockCount: 1, totalAtRisk: 2 },
        outOfStock: [
          {
            productId: 'p1',
            name: 'Unavailable',
            categorySlug: 'sweets',
            categoryName: 'Sweets',
            stock: 0,
            stockState: 'permanent_out_of_stock',
          },
        ],
        lowStock: [
          {
            productId: 'p2',
            name: 'Low stock',
            categorySlug: 'sweets',
            categoryName: 'Sweets',
            stock: 5,
            stockState: 'in_stock',
          },
        ],
      });
    });

    it('surfaces database errors', async () => {
      supabase.from.mockReturnValue(
        createQueryBuilder({ error: { message: 'products unavailable' } }),
      );

      await expect(service.getStockOuts()).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });
  });

  describe('getZoneAnalytics', () => {
    it('groups revenue and statuses by zone, including unknown zones', async () => {
      supabase.from.mockReturnValue(
        createQueryBuilder({
          data: [
            {
              total: '20',
              delivery_charge: '5',
              status: 'delivered',
              delivery_address: { zoneName: 'Chromepet' },
            },
            {
              total: 30,
              delivery_charge: 5,
              status: 'preparing',
              delivery_address: { zoneName: 'Chromepet' },
            },
            {
              total: 12.5,
              delivery_charge: 2.5,
              status: 'confirmed',
              delivery_address: null,
            },
          ],
        }),
      );

      await expect(
        service.getZoneAnalytics('2026-09-01', '2026-09-30'),
      ).resolves.toEqual({
        totalZones: 2,
        zones: [
          {
            zoneName: 'Chromepet',
            orderCount: 2,
            totalRevenue: 50,
            totalDeliveryFees: 10,
            statusBreakdown: { delivered: 1, preparing: 1 },
          },
          {
            zoneName: 'Unknown',
            orderCount: 1,
            totalRevenue: 12.5,
            totalDeliveryFees: 2.5,
            statusBreakdown: { confirmed: 1 },
          },
        ],
      });

      const query = supabase.from.mock.results[0].value;
      expect(query.gte).toHaveBeenCalledWith('created_at', '2026-09-01');
      expect(query.lte).toHaveBeenCalledWith('created_at', '2026-09-30');
    });

    it('returns no zones when there are no orders', async () => {
      supabase.from.mockReturnValue(createQueryBuilder({ data: [] }));

      await expect(service.getZoneAnalytics()).resolves.toEqual({
        totalZones: 0,
        zones: [],
      });
    });

    it('surfaces database errors', async () => {
      supabase.from.mockReturnValue(
        createQueryBuilder({ error: { message: 'orders unavailable' } }),
      );

      await expect(service.getZoneAnalytics()).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });
  });
});
