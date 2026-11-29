import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { AdminProductsController } from './products.controller.js';
import { AdminProductsService } from './products.service.js';
import { StockAutomationScheduler } from './stock-automation.scheduler.js';
import { JwtStrategy } from '../../common/strategies/jwt.strategy.js';

// JwtStrategy's registration here is what makes @UseGuards(JwtAuthGuard) work
// (passport-jwt strategies register globally) — this module never signs or
// verifies a token directly, so it needs no JwtModule/secret of its own.
@Module({
  imports: [PassportModule.register({ defaultStrategy: 'jwt' })],
  controllers: [AdminProductsController],
  providers: [AdminProductsService, StockAutomationScheduler, JwtStrategy],
  exports: [AdminProductsService],
})
export class AdminProductsModule {}
