import { ForbiddenException } from '@nestjs/common';
import { AuthService } from '../src/modules/auth/auth.service';
import { Role } from '../src/common/enums/role.enum';

describe('AuthService', () => {
  const accessToken = 'access-token';
  const refreshToken = 'refresh-token';
  const userId = '507f1f77bcf86cd799439011';

  const createConfigService = () => ({
    get: jest.fn((key: string, fallback?: string) => {
      const values: Record<string, string> = {
        'auth.accessSecret': 'access-secret',
        'auth.accessExpiresIn': '15m',
        'auth.refreshSecret': 'refresh-secret',
        'auth.refreshExpiresIn': '30d',
        'auth.adminEmail': 'admin@inklusteam.uz',
      };
      return values[key] ?? fallback;
    }),
  });

  const createBaseDeps = () => ({
    refreshTokenModel: {
      create: jest.fn().mockResolvedValue(undefined),
      updateOne: jest.fn().mockResolvedValue(undefined),
      findOne: jest.fn(),
    },
    usersService: {
      sanitizeUser: jest.fn((user) => ({ id: user.id, email: user.email, roles: user.roles })),
      createUser: jest.fn().mockResolvedValue({
        id: userId,
        email: 'student@inklusteam.uz',
        roles: [Role.Student],
      }),
      findByEmail: jest.fn(),
      comparePassword: jest.fn(),
      setLastLogin: jest.fn().mockResolvedValue(undefined),
      findByIdOrThrow: jest.fn(),
    },
    jwtService: {
      signAsync: jest
        .fn()
        .mockResolvedValueOnce(accessToken)
        .mockResolvedValueOnce(refreshToken),
      verifyAsync: jest.fn(),
    },
    configService: createConfigService(),
    auditService: {
      log: jest.fn().mockResolvedValue(undefined),
    },
  });

  it('allows student self-registration with a shared login session', async () => {
    const deps = createBaseDeps();
    const service = new AuthService(
      deps.refreshTokenModel as any,
      deps.usersService as any,
      deps.jwtService as any,
      deps.configService as any,
      deps.auditService as any,
    );

    const result = await service.register(
      {
        firstName: 'Student',
        lastName: 'User',
        email: 'student@inklusteam.uz',
        password: 'inklusteam123!',
        role: Role.Student,
      },
      { ipAddress: '127.0.0.1', userAgent: 'jest' },
    );

    expect(deps.usersService.createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'student@inklusteam.uz',
        roles: [Role.Student],
      }),
    );
    expect(result.user.roles).toEqual([Role.Student]);
    expect(result.tokens.refreshToken).toBe(refreshToken);
  });

  it('still blocks teacher self-registration', async () => {
    const deps = createBaseDeps();
    const service = new AuthService(
      deps.refreshTokenModel as any,
      deps.usersService as any,
      deps.jwtService as any,
      deps.configService as any,
      deps.auditService as any,
    );

    await expect(
      service.register(
        {
          firstName: 'Teacher',
          lastName: 'User',
          email: 'teacher@inklusteam.uz',
          password: 'inklusteam123!',
          role: Role.Teacher,
        },
        { ipAddress: '127.0.0.1', userAgent: 'jest' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows env-defined admin login through the shared login endpoint', async () => {
    const deps = createBaseDeps();
    deps.usersService.findByEmail.mockResolvedValue({
      id: userId,
      email: 'admin@inklusteam.uz',
      roles: [Role.Admin],
      isActive: true,
      passwordHash: 'hash',
    });
    deps.usersService.comparePassword.mockResolvedValue(true);

    const service = new AuthService(
      deps.refreshTokenModel as any,
      deps.usersService as any,
      deps.jwtService as any,
      deps.configService as any,
      deps.auditService as any,
    );

    const result = await service.login(
      {
        email: 'admin@inklusteam.uz',
        password: 'ChangeMeAdmin123!',
      },
      { ipAddress: '127.0.0.1', userAgent: 'jest' },
    );

    expect(result.user.email).toBe('admin@inklusteam.uz');
    expect(result.user.roles).toEqual([Role.Admin]);
    expect(result.tokens.refreshToken).toBe(refreshToken);
  });

  it('blocks login for secondary admin accounts', async () => {
    const deps = createBaseDeps();
    deps.usersService.findByEmail.mockResolvedValue({
      id: userId,
      email: 'other-admin@inklusteam.uz',
      roles: [Role.Admin],
      isActive: true,
      passwordHash: 'hash',
    });

    const service = new AuthService(
      deps.refreshTokenModel as any,
      deps.usersService as any,
      deps.jwtService as any,
      deps.configService as any,
      deps.auditService as any,
    );

    await expect(
      service.login(
        {
          email: 'other-admin@inklusteam.uz',
          password: 'Whatever123!',
        },
        { ipAddress: '127.0.0.1', userAgent: 'jest' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns contact-admin guidance for forgot password', async () => {
    const deps = createBaseDeps();
    const service = new AuthService(
      deps.refreshTokenModel as any,
      deps.usersService as any,
      deps.jwtService as any,
      deps.configService as any,
      deps.auditService as any,
    );

    const result = await service.forgotPassword({
      email: 'student@inklusteam.uz',
    });

    expect(result).toEqual({
      message: 'Parolni tiklash uchun administrator bilan bog‘laning.',
    });
  });
});
