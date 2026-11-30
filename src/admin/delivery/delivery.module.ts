import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { AdminDeliveryService } from './delivery.service.js';
import { ZonesController } from './zones.controller.js';
import { HoursController } from './hours.controller.js';
import { JwtStrategy } from '../../common/strategies/jwt.strategy.js';

// JwtStrategy's registration here is what makes @UseGuards(JwtAuthGuard) work
// (passport-jwt strategies register globally) — this module never signs or
// verifies a token directly, so it needs no JwtModule/secret of its own.
@Module({
  imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
  controllers: [ZonesController, HoursController],
  providers: [AdminDeliveryService, JwtStrategy],
  exports: [AdminDeliveryService],
})
export class AdminDeliveryModule {}
