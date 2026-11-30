import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import type { AuthError, Session, SupabaseClient } from '@supabase/supabase-js';
import {
  SUPABASE_ADMIN_CLIENT,
  SUPABASE_CLIENT_FACTORY,
  requireAdmin,
  type SupabaseClientFactory,
} from '../../supabase/supabase.module.js';

/** Optional consent captured on the OTP-verify screen. See verifyOtp(). */
export interface OtpConsent {
  marketingConsent?: boolean;
  consentVersion?: string;
}

/** What the customer keeps after logging in. */
export interface CustomerSession {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at?: number;
  token_type: string;
  user: { id: string; phone?: string };
}

/**
 * Customer phone-OTP login via Supabase Auth.
 * SMS delivery is configured in Supabase (Auth → Providers → Phone, e.g.
 * Twilio); this service only talks to Supabase Auth.
 *
 * Every call uses a fresh client, so sessions are returned to the caller
 * and never stored on a client shared with other requests.
 */
@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);

  constructor(
    @Inject(SUPABASE_CLIENT_FACTORY)
    private readonly clients: SupabaseClientFactory,
    @Inject(SUPABASE_ADMIN_CLIENT)
    private readonly admin: SupabaseClient | null,
  ) {}

  async requestOtp(phone: string) {
    const { error } = await this.clients
      .createAnonymous()
      .auth.signInWithOtp({ phone, options: { shouldCreateUser: true } });

    if (error) {
      throw this.toHttpError(error, 'Could not send OTP');
    }
    return { message: 'OTP sent.' };
  }

  async verifyOtp(
    phone: string,
    token: string,
    consent?: OtpConsent,
  ): Promise<CustomerSession> {
    const { data, error } = await this.clients
      .createAnonymous()
      .auth.verifyOtp({ phone, token, type: 'sms' });

    if (error || !data.session) {
      throw new UnauthorizedException('Invalid or expired OTP.');
    }
    const { session } = data;

    // Best-effort: the login itself has already succeeded at this point
    // (Supabase issued a real session), so a hiccup recording consent
    // should never turn into a failed login — it's logged and retried
    // naturally on the customer's next verify instead.
    if (consent?.marketingConsent !== undefined || consent?.consentVersion !== undefined) {
      await this.recordConsent(session.user.id, consent).catch((err) => {
        this.logger.warn(
          `Could not record consent for user ${session.user.id}: ${err instanceof Error ? err.message : err}`,
        );
      });
    }

    return this.toCustomerSession(session);
  }

  /**
   * Stores consent in auth.users.user_metadata — not a separate profiles
   * table (none exists in this schema), but the same durable, service-role-
   * only location, so it never round-trips through a client-writable row.
   */
  private async recordConsent(userId: string, consent: OtpConsent) {
    const admin = requireAdmin(this.admin);
    const { error } = await admin.auth.admin.updateUserById(userId, {
      user_metadata: {
        marketing_consent: consent.marketingConsent ?? false,
        consent_given_at: new Date().toISOString(),
        consent_version: consent.consentVersion ?? null,
      },
    });
    if (error) {
      throw new Error(error.message);
    }
  }

  async refresh(refreshToken: string): Promise<CustomerSession> {
    const { data, error } = await this.clients
      .createAnonymous()
      .auth.refreshSession({ refresh_token: refreshToken });

    if (error || !data.session) {
      throw new UnauthorizedException(
        'Session expired. Please log in again.',
      );
    }
    return this.toCustomerSession(data.session);
  }

  /**
   * Ends only this customer's current session. `auth.admin.*` requires the
   * service-role client — the anonymous (publishable-key) client used
   * elsewhere in this service has no admin rights and would reject this call.
   */
  async logout(accessToken: string) {
    const { error } = await requireAdmin(this.admin).auth.admin.signOut(
      accessToken,
      'local',
    );

    if (error) {
      throw this.toHttpError(error, 'Could not log out');
    }
    return { message: 'Logged out.' };
  }

  /**
   * Permanently deletes the customer's Supabase Auth identity. Their past
   * orders are kept (business/tax records), not deleted — `orders.customer_id`
   * is `ON DELETE SET NULL`, so this just detaches them from the account
   * rather than erasing order history.
   */
  async deleteAccount(userId: string): Promise<{ message: string }> {
    const { error } = await requireAdmin(this.admin).auth.admin.deleteUser(userId);
    if (error) {
      throw this.toHttpError(error, 'Could not delete account');
    }
    return { message: 'Account deleted.' };
  }

  private toCustomerSession(session: Session): CustomerSession {
    return {
      access_token: session.access_token,
      refresh_token: session.refresh_token,
      expires_in: session.expires_in,
      expires_at: session.expires_at,
      token_type: session.token_type,
      user: { id: session.user.id, phone: session.user.phone },
    };
  }

  private toHttpError(error: AuthError, context: string) {
    if (error.status === HttpStatus.TOO_MANY_REQUESTS) {
      return new HttpException(
        'Too many attempts. Please wait and try again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return new BadRequestException(`${context}: ${error.message}`);
  }
}
