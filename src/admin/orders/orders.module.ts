import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { AdminOrdersController } from './orders.controller.js';
import { AdminOrdersService } from './orders.service.js';
import { JwtStrategy } from '../../common/strategies/jwt.strategy.js';

// JwtStrategy's registration here is what makes @UseGuards(JwtAuthGuard) work
// (passport-jwt strategies register globally) — this module never signs or
// verifies a token directly, so it needs no JwtModule/secret of its own.
@Module({
  imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
  controllers: [AdminOrdersController],
  providers: [AdminOrdersService, JwtStrategy],
  exports: [AdminOrdersService],
})
export class AdminOrdersModule {}
