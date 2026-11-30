import { IsBoolean, IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import { PHONE_E164 } from './request-otp.dto.js';

export class VerifyOtpDto {
  @IsNotEmpty({ message: 'Phone number is required.' })
  @Matches(PHONE_E164, {
    message: 'Phone number must include the country code, e.g. +919840012345.',
  })
  declare phone: string;

  @IsNotEmpty({ message: 'OTP is required.' })
  @Matches(/^\d{4,10}$/, { message: 'OTP must be digits only.' })
  declare token: string;

  /**
   * Optional, genuinely opt-in marketing consent tick from the OTP screen —
   * unrelated to the non-negotiable data-use notice (which isn't a
   * checkbox, since using the service at all requires it). Defaults to
   * false when omitted; never implied true.
   */
  @IsOptional()
  @IsBoolean()
  declare marketingConsent?: boolean;

  /** Which notice text the customer saw, e.g. "jm-consent-v1". */
  @IsOptional()
  @IsString()
  declare consentVersion?: string;
}
