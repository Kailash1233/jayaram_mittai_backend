import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service.js';
import { UserRole } from '../users/entities/user.entity.js';

describe('AuthService', () => {
  let service: AuthService;
  const jwt = { signAsync: vi.fn().mockResolvedValue('signed-token') };
  const users = {
    findByEmail: vi.fn(),
    updateRefreshToken: vi.fn().mockResolvedValue(undefined),
  };

  const ORIGINAL_ENV = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...ORIGINAL_ENV };
    service = new AuthService(users as any, jwt as any);
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  describe('token expiry parsing', () => {
    const user = {
      id: 'u1',
      email: 'admin@example.com',
      role: UserRole.ADMIN,
      hashedPassword: '',
    };

    beforeEach(async () => {
      user.hashedPassword = await bcrypt.hash('Correct@Pass1', 12);
      users.findByEmail.mockResolvedValue(user);
    });

    it('treats a plain numeric string as seconds, not truncating it', async () => {
      process.env.JWT_ACCESS_EXPIRY = '900';
      process.env.JWT_REFRESH_EXPIRY = '604800';

      await service.login({ email: user.email, password: 'Correct@Pass1' });

      const accessCall = jwt.signAsync.mock.calls[0][1];
      const refreshCall = jwt.signAsync.mock.calls[1][1];
      expect(accessCall.expiresIn).toBe(900);
      expect(refreshCall.expiresIn).toBe(604_800);
    });

    // The actual bug this guards against: parseInt('7d', 10) === 7, which
    // silently turned a 7-day token into a 7-SECOND one. jsonwebtoken (via
    // the `ms` package) understands '7d' natively if we just pass it
    // through as a string instead of truncating it with parseInt first.
    it('passes a duration string through untouched instead of truncating it to its leading digits', async () => {
      process.env.JWT_ACCESS_EXPIRY = '15m';
      process.env.JWT_REFRESH_EXPIRY = '7d';

      await service.login({ email: user.email, password: 'Correct@Pass1' });

      const accessCall = jwt.signAsync.mock.calls[0][1];
      const refreshCall = jwt.signAsync.mock.calls[1][1];
      expect(accessCall.expiresIn).toBe('15m');
      expect(refreshCall.expiresIn).toBe('7d');
    });

    it('falls back to sane defaults when the env vars are unset', async () => {
      delete process.env.JWT_ACCESS_EXPIRY;
      delete process.env.JWT_REFRESH_EXPIRY;

      await service.login({ email: user.email, password: 'Correct@Pass1' });

      const accessCall = jwt.signAsync.mock.calls[0][1];
      const refreshCall = jwt.signAsync.mock.calls[1][1];
      expect(accessCall.expiresIn).toBe(900);
      expect(refreshCall.expiresIn).toBe(604_800);
    });
  });
});
