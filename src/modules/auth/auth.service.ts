import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { Model, Types } from 'mongoose';
import { StringValue } from 'ms';
import { normalizeActiveRoles, Role } from '../../common/enums/role.enum';
import { parseDurationToMilliseconds } from '../../common/utils/duration.util';
import { AuditService } from '../audit/audit.service';
import { UsersService } from '../users/users.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshToken, RefreshTokenDocument } from './schemas/refresh-token.schema';

interface AuthContext {
  ipAddress?: string;
  userAgent?: string | string[];
}

interface TokenPayload {
  sub: string;
  email: string;
  roles: Role[];
}

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(RefreshToken.name)
    private readonly refreshTokenModel: Model<RefreshTokenDocument>,
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  private getAdminEmail(): string {
    return this.configService.get<string>('auth.adminEmail', '').toLowerCase();
  }

  private isAdminEmail(email: string): boolean {
    return email.toLowerCase() === this.getAdminEmail();
  }

  private buildTokenPayload(user: { id: string; email: string; roles: Role[] }): TokenPayload {
    return {
      sub: user.id,
      email: user.email,
      roles: user.roles,
    };
  }

  private getActiveRolesOrThrow(roles: string[]): Role[] {
    const activeRoles = normalizeActiveRoles(roles);

    if (activeRoles.length === 0) {
      throw new ForbiddenException('Bu rol tizimda faol emas');
    }

    return activeRoles;
  }

  private async createAccessToken(payload: TokenPayload): Promise<string> {
    return this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>('auth.accessSecret', 'change_me_access_secret'),
      expiresIn: this.configService.get<string>('auth.accessExpiresIn', '15m') as StringValue,
    });
  }

  private async createRefreshToken(payload: TokenPayload, tokenId: string): Promise<string> {
    return this.jwtService.signAsync(
      {
        ...payload,
        tokenId,
      },
      {
        secret: this.configService.get<string>('auth.refreshSecret', 'change_me_refresh_secret'),
        expiresIn: this.configService.get<string>('auth.refreshExpiresIn', '30d') as StringValue,
      },
    );
  }

  private async persistRefreshToken(
    userId: string,
    refreshToken: string,
    tokenId: string,
    context: AuthContext,
  ): Promise<void> {
    const refreshTtl = this.configService.get<string>('auth.refreshExpiresIn', '30d');
    const tokenHash = await bcrypt.hash(refreshToken, 10);

    await this.refreshTokenModel.create({
      userId: new Types.ObjectId(userId),
      tokenId,
      tokenHash,
      expiresAt: new Date(Date.now() + parseDurationToMilliseconds(refreshTtl)),
      userAgent: Array.isArray(context.userAgent)
        ? context.userAgent.join('; ')
        : context.userAgent,
      ipAddress: context.ipAddress,
      createdBy: new Types.ObjectId(userId),
      updatedBy: new Types.ObjectId(userId),
    });
  }

  private async issueTokens(
    user: { id: string; email: string; roles: Role[] },
    context: AuthContext,
  ) {
    const payload = this.buildTokenPayload(user);
    const accessToken = await this.createAccessToken(payload);
    const tokenId = randomUUID();
    const refreshToken = await this.createRefreshToken(payload, tokenId);

    await this.persistRefreshToken(user.id, refreshToken, tokenId, context);

    return {
      accessToken,
      refreshToken,
      accessTokenExpiresIn: this.configService.get<string>('auth.accessExpiresIn', '15m'),
      refreshTokenExpiresIn: this.configService.get<string>('auth.refreshExpiresIn', '30d'),
    };
  }

  async register(dto: RegisterDto, context: AuthContext) {
    if (dto.role && dto.role !== Role.Student) {
      throw new ForbiddenException('Only student self-registration is available');
    }

    if (this.isAdminEmail(dto.email)) {
      throw new ForbiddenException('This email cannot be used for self-registration');
    }

    const user = await this.usersService.createUser({
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email,
      password: dto.password,
      roles: [Role.Student],
      isActive: true,
    });

    const activeRoles = this.getActiveRolesOrThrow(user.roles);
    const tokens = await this.issueTokens(
      {
        id: user.id,
        email: user.email,
        roles: activeRoles,
      },
      context,
    );

    await this.auditService.log({
      actorId: user.id,
      action: 'auth.register',
      entity: 'AuthSession',
      entityId: user.id,
      metadata: { email: user.email, roles: activeRoles },
      ipAddress: context.ipAddress,
      userAgent: Array.isArray(context.userAgent)
        ? context.userAgent.join('; ')
        : context.userAgent,
    });

    return {
      user: this.usersService.sanitizeUser(user),
      tokens,
    };
  }

  async login(dto: LoginDto, context: AuthContext) {
    const user = await this.usersService.findByEmail(dto.email);

    if (!user) {
      throw new UnauthorizedException("Login yoki Parol noto'g'ri");
    }

    if (!user.isActive) {
      throw new ForbiddenException('Account is inactive');
    }

    const activeRoles = this.getActiveRolesOrThrow(user.roles);

    if (activeRoles.includes(Role.Admin) && !this.isAdminEmail(user.email)) {
      throw new ForbiddenException('Admin login is restricted');
    }

    if (this.isAdminEmail(dto.email) && !activeRoles.includes(Role.Admin)) {
      throw new ForbiddenException('Admin account is not synchronized');
    }

    const isPasswordValid = await this.usersService.comparePassword(
      dto.password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException("Login yoki Parol noto'g'ri");
    }

    await this.usersService.setLastLogin(user.id);
    const tokens = await this.issueTokens(
      {
        id: user.id,
        email: user.email,
        roles: activeRoles,
      },
      context,
    );

    await this.auditService.log({
      actorId: user.id,
      action: 'auth.login',
      entity: 'AuthSession',
      entityId: user.id,
      metadata: { email: user.email, roles: activeRoles },
      ipAddress: context.ipAddress,
      userAgent: Array.isArray(context.userAgent)
        ? context.userAgent.join('; ')
        : context.userAgent,
    });

    return {
      user: this.usersService.sanitizeUser(user),
      tokens,
    };
  }

  async refresh(dto: RefreshTokenDto, context: AuthContext) {
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        email: string;
        roles: Role[];
        tokenId: string;
      }>(dto.refreshToken, {
        secret: this.configService.get<string>('auth.refreshSecret', 'change_me_refresh_secret'),
      });

      const tokenRecord = await this.refreshTokenModel.findOne({
        userId: payload.sub,
        tokenId: payload.tokenId,
        revokedAt: null,
      });

      if (!tokenRecord) {
        throw new UnauthorizedException('Refresh token not found');
      }

      const matches = await bcrypt.compare(dto.refreshToken, tokenRecord.tokenHash);

      if (!matches) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      if (tokenRecord.expiresAt.getTime() < Date.now()) {
        throw new UnauthorizedException('Refresh token expired');
      }

      const user = await this.usersService.findByIdOrThrow(payload.sub);
      const activeRoles = this.getActiveRolesOrThrow(user.roles);
      tokenRecord.revokedAt = new Date();
      tokenRecord.revokedReason = 'rotated';
      await tokenRecord.save();

      const tokens = await this.issueTokens(
        {
          id: user.id,
          email: user.email,
          roles: activeRoles,
        },
        context,
      );

      return {
        user: this.usersService.sanitizeUser(user),
        tokens,
      };
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }

      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  async logout(dto: LogoutDto): Promise<{ message: string }> {
    try {
      const payload = await this.jwtService.verifyAsync<{ sub: string; tokenId: string }>(
        dto.refreshToken,
        {
          secret: this.configService.get<string>('auth.refreshSecret', 'change_me_refresh_secret'),
        },
      );

      await this.refreshTokenModel.updateOne(
        {
          userId: payload.sub,
          tokenId: payload.tokenId,
          revokedAt: null,
        },
        {
          revokedAt: new Date(),
          revokedReason: 'logout',
        },
      );
    } catch (_error) {
      return { message: 'Logged out' };
    }

    return { message: 'Logged out' };
  }

  async forgotPassword(_dto: ForgotPasswordDto) {
    return {
      message: 'Parolni tiklash uchun administrator bilan bog‘laning.',
    };
  }

  async validateUser(userId: string) {
    const user = await this.usersService.findByIdOrThrow(userId);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.usersService.sanitizeUser(user);
  }
}

