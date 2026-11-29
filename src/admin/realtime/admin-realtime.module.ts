import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AdminRealtimeGateway } from './admin-realtime.gateway.js';
import { requireEnv } from '../../config/required-env.js';

/**
 * Global so AdminOrdersService and PaymentsService can push events without
 * each importing this module directly (same pattern as SupabaseModule).
 */
@Global()
@Module({
  imports: [
    JwtModule.register({
      secret: requireEnv('JWT_ACCESS_SECRET'),
    }),
  ],
  providers: [AdminRealtimeGateway],
  exports: [AdminRealtimeGateway],
})
export class AdminRealtimeModule {}
