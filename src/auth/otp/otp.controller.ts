import { Body, Controller, Delete, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { OtpService } from './otp.service.js';
import { RequestOtpDto } from './dto/request-otp.dto.js';
import { VerifyOtpDto } from './dto/verify-otp.dto.js';
import { RefreshSessionDto } from './dto/refresh-session.dto.js';
import {
  SupabaseAuthGuard,
  type AuthenticatedCustomer,
} from '../../common/guards/supabase-auth.guard.js';
import { CurrentCustomer } from '../../common/decorators/current-customer.decorator.js';

/**
 * Customer Auth Controller (phone OTP)
 *
 * POST /api/auth/otp/request  — send an OTP to { phone }
 * POST /api/auth/otp/verify   — { phone, token } → session (access + refresh token)
 * POST /api/auth/otp/refresh  — { refresh_token } → new session
 * POST /api/auth/logout       — end the session (Bearer access token)
 *
 * Use the access token as `Authorization: Bearer <token>` on customer
 * routes such as /api/orders.
 */
@Controller('api/auth')
export class OtpController {
  constructor(private readonly otpService: OtpService) {}

  // A phone number is cheap to retry with, so this is the most abuse-prone
  // route in the app (SMS-bombing a victim's number, or brute-forcing the
  // 6-digit code) — keep it far tighter than the global default.
  @Post('otp/request')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.otpService.requestOtp(dto.phone);
  }

  @Post('otp/verify')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.otpService.verifyOtp(dto.phone, dto.token, {
      marketingConsent: dto.marketingConsent,
      consentVersion: dto.consentVersion,
    });
  }

  @Post('otp/refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshSessionDto) {
    return this.otpService.refresh(dto.refresh_token);
  }

  @Post('logout')
  @UseGuards(SupabaseAuthGuard)
  @HttpCode(HttpStatus.OK)
  logout(@CurrentCustomer() customer: AuthenticatedCustomer) {
    return this.otpService.logout(customer.accessToken);
  }

  /**
   * DELETE /api/auth/account
   * Permanently deletes the signed-in customer's own account. Past orders
   * are kept for business records; only the auth identity is removed.
   */
  @Delete('account')
  @UseGuards(SupabaseAuthGuard)
  @HttpCode(HttpStatus.OK)
  deleteAccount(@CurrentCustomer() customer: AuthenticatedCustomer) {
    return this.otpService.deleteAccount(customer.id);
  }
}
