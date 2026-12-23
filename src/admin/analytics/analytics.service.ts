import {
  Injectable,
  Inject,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  SUPABASE_ADMIN_CLIENT,
  requireAdmin,
} from '../../supabase/supabase.module.js';
import { isPurchasable, resolveStock } from '../../catalog/stock-state.js';

/** Shape of a single order item stored in the orders.items JSONB array. */
interface OrderItem {
  name: string;
  price: number;
  unit: string;
  quantity: number;
  line_total: number;
}

/** Shape of delivery_address stored in orders. */
interface DeliveryAddress {
  line1: string;
  city: string;
  pincode: string;
  zoneName: string;
}

interface OrderCustomer {
  fullName: string;
  phone: string;
}

/** Raw order row returned from Supabase. */
interface OrderRow {
  id: string;
  order_number: string;
  subtotal: number;
  delivery_charge: number;
  total: number;
  status: string;
  payment_method: string;
  payment_status: string;
  items: OrderItem[];
  customer: OrderCustomer;
  delivery_address: DeliveryAddress;
  created_at: string;
}

// ─── helpers ────────────────────────────────────────────────────────────────

/** Fetches all orders within an optional [from, to] date range. */
async function fetchOrders(
  supabase: SupabaseClient,
  from?: string,
  to?: string,
): Promise<OrderRow[]> {
  let query = supabase
    .from('orders')
    .select(
      'id, order_number, subtotal, delivery_charge, total, status, payment_method, payment_status, items, delivery_address, created_at',
    )
    .order('created_at', { ascending: true });

  if (from) query = query.gte('created_at', from);
  if (to) query = query.lte('created_at', to);

  const { data, error } = await query;

  if (error) {
    throw new InternalServerErrorException(
      `Failed to fetch orders for analytics: ${error.message}`,
    );
  }

  return (data ?? []) as OrderRow[];
}

/** Groups an array of strings and counts occurrences. */
function countBy(values: string[]): Record<string, number> {
  return values.reduce<Record<string, number>>((acc, v) => {
    acc[v] = (acc[v] ?? 0) + 1;
    return acc;
  }, {});
}

function istDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: 'year' | 'month' | 'day') =>
    parts.find((item) => item.type === type)?.value ?? '';

  return {
    year: Number(get('year')),
    month: Number(get('month')),
    day: Number(get('day')),
  };
}

function istDate(date: Date): string {
  const { year, month, day } = istDateParts(date);
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function istMidnight(year: number, month: number, day: number): Date {
  return new Date(
    `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T00:00:00+05:30`,
  );
}

// ─── service ────────────────────────────────────────────────────────────────

/** Uses the secret-key client so analytics covers every customer's orders. */
@Injectable()
export class AnalyticsService {
  constructor(
    @Inject(SUPABASE_ADMIN_CLIENT) private readonly client: SupabaseClient | null,
  ) {}

  private get supabase(): SupabaseClient {
    return requireAdmin(this.client);
  }

  // ── GET /admin/analytics/orders/chart ────────────────────────────────

  /**
   * Date-wise order counts for today, the current IST week, or the current
   * IST month. The chart buckets are always individual dates.
   */
  async getOrdersChart(period = 'daily') {
    const selectedPeriod = period.toLowerCase();
    if (!['daily', 'weekly', 'monthly'].includes(selectedPeriod)) {
      throw new BadRequestException(
        'Invalid period. Use daily, weekly, or monthly.',
      );
    }

    const now = new Date();
    const today = istDateParts(now);
    const dayStart = istMidnight(today.year, today.month, today.day);

    let rangeStart = dayStart;
    if (selectedPeriod === 'weekly') {
      const todayIso = istDate(now);
      const [year, month, day] = todayIso.split('-').map(Number);
      const todayUtc = new Date(Date.UTC(year, month - 1, day));
      const mondayOffset = (todayUtc.getUTCDay() + 6) % 7;
      const weekStartUtc = new Date(todayUtc);
      weekStartUtc.setUTCDate(weekStartUtc.getUTCDate() - mondayOffset);
      rangeStart = istMidnight(
        weekStartUtc.getUTCFullYear(),
        weekStartUtc.getUTCMonth() + 1,
        weekStartUtc.getUTCDate(),
      );
    } else if (selectedPeriod === 'monthly') {
      rangeStart = istMidnight(today.year, today.month, 1);
    }

    const { data, error } = await this.supabase
      .from('orders')
      .select('id, created_at')
      .gte('created_at', rangeStart.toISOString())
      .lte('created_at', now.toISOString())
      .order('created_at', { ascending: true });

    if (error) {
      throw new InternalServerErrorException(
        `Failed to fetch order chart data: ${error.message}`,
      );
    }

    const counts: Record<string, number> = {};
    for (const order of data ?? []) {
      const date = istDate(new Date(order.created_at));
      counts[date] = (counts[date] ?? 0) + 1;
    }

    return Object.entries(counts)
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .map(([date, orderCount]) => ({ date, orderCount }));
  }

  // ── GET /admin/analytics/orders/today ────────────────────────────────

  /**
   * Returns today's orders, newest first, limited to fields needed for
   * customer/order summaries.
   */
  async getTodayOrders() {
    const now = new Date();
    const today = istDateParts(now);
    const start = istMidnight(today.year, today.month, today.day);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);

    const { data, error } = await this.supabase
      .from('orders')
      .select(
        'id, order_number, total, delivery_charge, status, customer, created_at',
      )
      .gte('created_at', start.toISOString())
      .lt('created_at', end.toISOString())
      .lte('created_at', now.toISOString())
      .order('created_at', { ascending: false });

    if (error) {
      throw new InternalServerErrorException(
        `Failed to fetch today's orders: ${error.message}`,
      );
    }

    return (data ?? []).map((order) => ({
      id: order.id,
      order_number: order.order_number,
      customer: order.customer,
      amount: Number(order.total),
      deliveryCharge: Number(order.delivery_charge),
      status: order.status,
      order_date_time: order.created_at,
    }));
  }

  // ── GET /admin/analytics/total-orders ────────────────────────────────

  /**
   * Counts every order whose status is delivered.
   */
  async getTotalCompletedOrders() {
    const { data, error } = await this.supabase
      .from('orders')
      .select('id')
      .eq('status', 'delivered');

    if (error) {
      throw new InternalServerErrorException(
        `Failed to fetch completed orders: ${error.message}`,
      );
    }

    return {
      totalCompletedOrders: data?.length ?? 0,
    };
  }

  // ── GET /admin/analytics/revenue ─────────────────────────────────────

  /**
   * Revenue totals for today, the current IST week and the current IST month,
   * with date-wise buckets for charting.
   */
  async getRevenueAnalytics(from?: string, to?: string) {
    const now = new Date();
    const today = istDateParts(now);
    const dayStart = istMidnight(today.year, today.month, today.day);

    const todayIso = istDate(now);
    const [year, month, day] = todayIso.split('-').map(Number);
    const todayUtc = new Date(Date.UTC(year, month - 1, day));
    const mondayOffset = (todayUtc.getUTCDay() + 6) % 7;
    const weekStartUtc = new Date(todayUtc);
    weekStartUtc.setUTCDate(weekStartUtc.getUTCDate() - mondayOffset);
    const weekStart = istMidnight(
      weekStartUtc.getUTCFullYear(),
      weekStartUtc.getUTCMonth() + 1,
      weekStartUtc.getUTCDate(),
    );
    const monthStart = istMidnight(today.year, today.month, 1);

    const allOrders = await fetchOrders(this.supabase);
    const chartOrders = allOrders.filter((order) => {
      const createdAt = new Date(order.created_at);
      if (createdAt > now) return false;

      if (!from && !to) return true;
      const date = istDate(createdAt);
      return (!from || date >= from) && (!to || date <= to);
    });

    const dailyRevenue = allOrders
      .filter((order) => {
        const createdAt = new Date(order.created_at);
        return createdAt >= dayStart && createdAt <= now;
      })
      .reduce((sum, order) => sum + Number(order.total), 0);

    const weeklyRevenue = allOrders
      .filter((order) => {
        const createdAt = new Date(order.created_at);
        return createdAt >= weekStart && createdAt <= now;
      })
      .reduce((sum, order) => sum + Number(order.total), 0);

    const monthlyRevenue = allOrders
      .filter((order) => {
        const createdAt = new Date(order.created_at);
        return createdAt >= monthStart && createdAt <= now;
      })
      .reduce((sum, order) => sum + Number(order.total), 0);

    const dateMap: Record<string, number> = {};
    for (const order of chartOrders) {
      const date = istDate(new Date(order.created_at));
      dateMap[date] = (dateMap[date] ?? 0) + Number(order.total);
    }

    const dateWiseRevenue = Object.entries(dateMap)
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .map(([date, revenue]) => ({
        date,
        revenue: Math.round(revenue * 100) / 100,
      }));

    return {
      dailyRevenue: Math.round(dailyRevenue * 100) / 100,
      weeklyRevenue: Math.round(weeklyRevenue * 100) / 100,
      monthlyRevenue: Math.round(monthlyRevenue * 100) / 100,
      dateWiseRevenue,
    };
  }

  // ── GET /admin/analytics/today ───────────────────────────────────────

  /**
   * Today's order count and revenue, measured from midnight to midnight IST.
   */
  async getTodayAnalytics() {
    const now = new Date();
    const istParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const part = (type: 'year' | 'month' | 'day') =>
      istParts.find((item) => item.type === type)?.value;

    const today = `${part('year')}-${part('month')}-${part('day')}`;
    const start = new Date(`${today}T00:00:00+05:30`);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 1);

    const orders = await fetchOrders(
      this.supabase,
      start.toISOString(),
      end.toISOString(),
    );

    const todaysOrders = orders.filter((order) => {
      const createdAt = new Date(order.created_at);
      return createdAt >= start && createdAt < end;
    });

    const totalRevenue = todaysOrders.reduce(
      (sum, order) => sum + Number(order.total),
      0,
    );

    return {
      totalOrders: todaysOrders.length,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
    };
  }

  // ── GET /admin/analytics/sales ───────────────────────────────────────────

  /**
   * Sales analytics computed from the orders table.
   *
   * Returns:
   *  - summary  : total orders, revenue, total delivery fees
   *  - byStatus : order count grouped by status
   *  - byPayment: order count grouped by payment_method
   *  - byDate   : daily revenue & order count (YYYY-MM-DD buckets)
   *  - topProducts: top 10 products by quantity sold
   *
   * @param from - ISO date string lower bound (inclusive), e.g. "2026-01-01"
   * @param to   - ISO date string upper bound (inclusive), e.g. "2026-12-31"
   */
  async getSalesAnalytics(from?: string, to?: string) {
    const orders = await fetchOrders(this.supabase, from, to);

    const totalOrders = orders.length;
    const totalRevenue = orders.reduce((s, o) => s + Number(o.total), 0);
    const totalDeliveryFees = orders.reduce(
      (s, o) => s + Number(o.delivery_charge),
      0,
    );
    // Orders by status
    const byStatus = countBy(orders.map((o) => o.status));

    // Orders by payment method
    const byPayment = countBy(orders.map((o) => o.payment_method));

    // Daily revenue buckets
    const dailyMap: Record<string, { date: string; orders: number; revenue: number }> = {};
    for (const o of orders) {
      const day = o.created_at.slice(0, 10); // "YYYY-MM-DD"
      if (!dailyMap[day]) dailyMap[day] = { date: day, orders: 0, revenue: 0 };
      dailyMap[day].orders += 1;
      dailyMap[day].revenue += Number(o.total);
    }
    const byDate = Object.values(dailyMap);

    // Top products by total quantity sold
    const productMap: Record<string, { name: string; unitsSold: number; revenue: number }> = {};
    for (const o of orders) {
      for (const item of o.items ?? []) {
        if (!productMap[item.name]) {
          productMap[item.name] = { name: item.name, unitsSold: 0, revenue: 0 };
        }
        productMap[item.name].unitsSold += item.quantity;
        productMap[item.name].revenue += Number(item.line_total);
      }
    }
    const topProducts = Object.values(productMap)
      .sort((a, b) => b.unitsSold - a.unitsSold)
      .slice(0, 10);

    return {
      summary: {
        totalOrders,
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        totalDeliveryFees: Math.round(totalDeliveryFees * 100) / 100,
      },
      byStatus,
      byPayment,
      byDate,
      topProducts,
    };
  }

  // ── GET /admin/analytics/stock-outs ─────────────────────────────────────

  /**
   * Returns products that are out of stock (on any hold state, or
   * discontinued) or below a low-stock threshold.
   *
   * The `products` table groups items by category: one row per category,
   * each holding a `products` jsonb array, so this scans every row's
   * array rather than querying flat columns.
   *
   * @param threshold - stock quantity at or below which a product is "low stock"
   *                    defaults to 10
   */
  async getStockOuts(threshold = 10) {
    const { data, error } = await this.supabase.from('products').select('*');

    if (error) {
      throw new InternalServerErrorException(
        `Failed to fetch stock data: ${error.message}`,
      );
    }

    type CategoryRow = {
      category_slug: string;
      category_name?: string | null;
      products: Record<string, unknown>[] | null;
    };

    const outOfStock: Record<string, unknown>[] = [];
    const lowStock: Record<string, unknown>[] = [];

    for (const row of (data ?? []) as CategoryRow[]) {
      for (const product of row.products ?? []) {
        const resolved = resolveStock(product);
        const entry = {
          productId: product.product_id,
          name: product.name,
          categorySlug: row.category_slug,
          categoryName: row.category_name ?? null,
          stock: resolved.stock,
          stockState: resolved.stockState,
        };

        if (!isPurchasable(resolved.stockState)) {
          outOfStock.push(entry);
        } else if (resolved.stock != null && resolved.stock <= threshold) {
          lowStock.push(entry);
        }
      }
    }

    return {
      threshold,
      summary: {
        outOfStockCount: outOfStock.length,
        lowStockCount: lowStock.length,
        totalAtRisk: outOfStock.length + lowStock.length,
      },
      outOfStock,
      lowStock,
    };
  }

  // ── GET /admin/analytics/zones ───────────────────────────────────────────

  /**
   * Delivery zone analytics aggregated from orders.
   *
   * Returns per-zone breakdown of:
   *  - orderCount, totalRevenue, totalDeliveryFees
   *  - statusBreakdown (count per status within the zone)
   *
   * @param from - ISO date string lower bound (inclusive)
   * @param to   - ISO date string upper bound (inclusive)
   */
  async getZoneAnalytics(from?: string, to?: string) {
    const orders = await fetchOrders(this.supabase, from, to);

    const zoneMap: Record<
      string,
      {
        zoneName: string;
        orderCount: number;
        totalRevenue: number;
        totalDeliveryFees: number;
        statusBreakdown: Record<string, number>;
      }
    > = {};

    for (const o of orders) {
      const zoneName = o.delivery_address?.zoneName ?? 'Unknown';

      if (!zoneMap[zoneName]) {
        zoneMap[zoneName] = {
          zoneName,
          orderCount: 0,
          totalRevenue: 0,
          totalDeliveryFees: 0,
          statusBreakdown: {},
        };
      }

      const zone = zoneMap[zoneName];
      zone.orderCount += 1;
      zone.totalRevenue += Number(o.total);
      zone.totalDeliveryFees += Number(o.delivery_charge);
      zone.statusBreakdown[o.status] =
        (zone.statusBreakdown[o.status] ?? 0) + 1;
    }

    const zones = Object.values(zoneMap).map((z) => ({
      ...z,
      totalRevenue: Math.round(z.totalRevenue * 100) / 100,
      totalDeliveryFees: Math.round(z.totalDeliveryFees * 100) / 100,
    }));

    // Sort by order count descending
    zones.sort((a, b) => b.orderCount - a.orderCount);

    return {
      totalZones: zones.length,
      zones,
    };
  }
}
