import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AdminRealtimeGateway } from './admin-realtime.gateway.js';

/**
 * Global so AdminOrdersService and PaymentsService can push events without
 * each importing this module directly (same pattern as SupabaseModule).
 *
 * No secret is registered here — AdminRealtimeGateway supplies its own
 * (via requireEnv, resolved lazily when Nest constructs the gateway) on
 * every jwt.verify() call. JwtModule.register({}) only needs to exist so
 * JwtService itself is injectable; a secret passed here would be read by
 * requireEnv() at this file's import time, before ConfigModule.forRoot()
 * (in app.module.ts) has loaded .env into process.env — crashing startup
 * with a false "missing env var" even when it's set correctly.
 */
@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [AdminRealtimeGateway],
  exports: [AdminRealtimeGateway],
})
export class AdminRealtimeModule {}
