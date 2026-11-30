import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { createObserveModule } from '@nestjs/observe';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { OrdersController } from './orders/orders.controller.js';
import { OrdersService } from './orders/orders.service.js';
import { SupabaseModule } from './supabase/supabase.module.js';
import { ProductsController } from './catalog/products/products.controller.js';
import { ProductsService } from './catalog/products/products.service.js';
import { AdminProductsModule } from './admin/products/products.module.js';
import { AdminOrdersModule } from './admin/orders/orders.module.js';
import { AnalyticsModule } from './admin/analytics/analytics.module.js';
import { AdminDeliveryModule } from './admin/delivery/delivery.module.js';
import { UsersModule } from './users/users.module.js';
import { AuthModule } from './auth/auth.module.js';
import { OtpModule } from './auth/otp/otp.module.js';
import { AddressService } from './address/address.service.js';
import { AddressController } from './address/address.controller.js';
import { DeliveryZonesController } from './delivery_zones/delivery.zones.controller.js';
import { DeliveryZonesService } from './delivery_zones/delivery.zones.service.js';
import { PaymentsModule } from './payments/payments.module.js';
import { AdminRealtimeModule } from './admin/realtime/admin-realtime.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Global Config
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // Drives the out-of-stock state machine's automatic transitions on a
    // schedule (see admin/products/stock-automation.scheduler.ts)
    ScheduleModule.forRoot(),

    // Global request rate limiting (in-memory; fine for a single instance).
    // Sensitive endpoints (OTP, admin login) override this with a tighter
    // limit via @Throttle on the route itself.
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 60 }]),

    // Observe
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY as string,
      appSecret: process.env.OBSERVE_APP_SECRET as string,
      serviceId: 'jayaram_mittai-backend',
    }),

    // Supabase
    SupabaseModule,

    // Live order alerts pushed to the admin dashboard
    AdminRealtimeModule,

    // Customer authentication (phone OTP via Supabase Auth)
    OtpModule,

    // Razorpay payments (also provides RazorpayService to OrdersService)
    PaymentsModule,

    // Admin feature modules
    AdminProductsModule,
    AdminOrdersModule,
    AnalyticsModule,
    AdminDeliveryModule,
    UsersModule,
    AuthModule,
  ],

  controllers: [
    AppController,
    OrdersController,
    ProductsController,
    AddressController,
    DeliveryZonesController,
  ],

  providers: [
    AppService,
    OrdersService,
    ProductsService,
    AddressService,
    DeliveryZonesService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
