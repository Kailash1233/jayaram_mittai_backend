import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { AnalyticsController } from './analytics.controller.js';
import { AnalyticsService } from './analytics.service.js';
import { JwtStrategy } from '../../common/strategies/jwt.strategy.js';

// JwtStrategy's registration here is what makes @UseGuards(JwtAuthGuard) work
// (passport-jwt strategies register globally) — this module never signs or
// verifies a token directly, so it needs no JwtModule/secret of its own.
@Module({
  imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
  controllers: [AnalyticsController],
  providers: [AnalyticsService, JwtStrategy],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
