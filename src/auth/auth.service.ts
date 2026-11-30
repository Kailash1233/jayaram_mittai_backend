import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service.js';
import { UserRole } from '../users/entities/user.entity.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends TokenPair {
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  // ── Register ─────────────────────────────────────────────────────────────

  /**
   * Create a new admin account.
   * Only callable by an existing admin (enforced in controller).
   */
  async register(dto: RegisterDto): Promise<AuthResponse> {
    const hashedPassword = await bcrypt.hash(dto.password, 12);
    const user = await this.usersService.create(
      dto.email,
      hashedPassword,
      UserRole.ADMIN, // Auth system is admin-only
    );

    const tokens = await this.generateAndStoreTokens(
      user.id,
      user.email,
      user.role,
    );

    return {
      ...tokens,
      user: { id: user.id, email: user.email, role: user.role },
    };
  }

  // ── Login ─────────────────────────────────────────────────────────────────

  /**
   * Validate credentials and return token pair.
   * Uses a generic error message to prevent user enumeration.
   */
  async login(dto: LoginDto): Promise<AuthResponse> {
    const user = await this.usersService.findByEmail(dto.email);

    // Generic error — don't reveal whether email exists
    const invalidCredentials = new UnauthorizedException(
      'Invalid email or password.',
    );

    if (!user) throw invalidCredentials;

    const passwordValid = await bcrypt.compare(
      dto.password,
      user.hashedPassword,
    );
    if (!passwordValid) throw invalidCredentials;

    const tokens = await this.generateAndStoreTokens(
      user.id,
      user.email,
      user.role,
    );

    return {
      ...tokens,
      user: { id: user.id, email: user.email, role: user.role },
    };
  }

  // ── Refresh ───────────────────────────────────────────────────────────────

  /**
   * Verify the provided refresh token against the DB hash,
   * then rotate it: invalidate old, issue a new pair.
   */
  async refresh(userId: string, refreshToken: string): Promise<TokenPair> {
    const user = await this.usersService.findById(userId);

    if (!user.hashedRefreshToken) {
      throw new ForbiddenException(
        'Refresh token has been revoked. Please log in again.',
      );
    }

    const tokenMatches = await bcrypt.compare(
      refreshToken,
      user.hashedRefreshToken,
    );
    if (!tokenMatches) {
      // Possible token reuse attack — invalidate all tokens
      await this.usersService.updateRefreshToken(userId, null);
      throw new ForbiddenException(
        'Refresh token is invalid or has already been used.',
      );
    }

    // Rotate: generate new pair and store the new hashed refresh token
    return this.generateAndStoreTokens(user.id, user.email, user.role);
  }

  // ── Logout ────────────────────────────────────────────────────────────────

  /**
   * Invalidate the user's refresh token — next refresh attempt will fail.
   */
  async logout(userId: string): Promise<{ message: string }> {
    await this.usersService.updateRefreshToken(userId, null);
    return { message: 'Logged out successfully.' };
  }

  // ── Change Password ──────────────────────────────────────────────────────

  /**
   * Self-service password change — there's no "forgot password" email flow
   * (admin accounts are hand-seeded, not self-registered), so this is the
   * only way an admin can change their password without someone running
   * SQL directly against the database.
   */
  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    const user = await this.usersService.findById(userId);

    const currentValid = await bcrypt.compare(
      dto.currentPassword,
      user.hashedPassword,
    );
    if (!currentValid) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    const hashedPassword = await bcrypt.hash(dto.newPassword, 12);
    await this.usersService.updatePassword(userId, hashedPassword);

    // Changing your password should log out every other session.
    await this.usersService.updateRefreshToken(userId, null);

    return { message: 'Password changed successfully. Please log in again.' };
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  /**
   * JWT_*_EXPIRY is meant to hold either a plain number of seconds ("900")
   * or a human-friendly duration string jsonwebtoken understands natively
   * ("15m", "7d", "1h"). The old code ran everything through parseInt(),
   * which silently truncated a duration string at its first letter —
   * "7d" became just 7, i.e. a token that expires in 7 *seconds*, not 7
   * days. Only convert to a number when the value is purely digits;
   * otherwise pass the string straight through.
   */
  private parseExpiry(
    value: string | undefined,
    fallbackSeconds: number,
  ): number | import('ms').StringValue {
    if (!value) return fallbackSeconds;
    return (/^\d+$/.test(value) ? Number(value) : value) as number | import('ms').StringValue;
  }

  /**
   * Sign both tokens, hash the refresh token, persist the hash, return the pair.
   */
  private async generateAndStoreTokens(
    userId: string,
    email: string,
    role: UserRole,
  ): Promise<TokenPair> {
    const payload = { sub: userId, email, role };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: process.env.JWT_ACCESS_SECRET,
        expiresIn: this.parseExpiry(process.env.JWT_ACCESS_EXPIRY, 900),
      }),
      this.jwtService.signAsync(payload, {
        secret: process.env.JWT_REFRESH_SECRET,
        expiresIn: this.parseExpiry(process.env.JWT_REFRESH_EXPIRY, 604_800),
      }),
    ]);

    const hashedRefreshToken = await bcrypt.hash(refreshToken, 12);
    await this.usersService.updateRefreshToken(userId, hashedRefreshToken);

    return { accessToken, refreshToken };
  }
}
