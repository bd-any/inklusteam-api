import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { FilterQuery, Model, Types } from 'mongoose';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { normalizeActiveRoles, Role } from '../../common/enums/role.enum';
import { buildPaginationMeta } from '../../common/utils/pagination.util';
import { AuditService } from '../audit/audit.service';
import { Course, CourseDocument } from '../courses/schemas/course.schema';
import { Group, GroupDocument } from '../groups/schemas/group.schema';
import { AdminCreateUserDto } from './dto/admin-create-user.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ResetUserPasswordDto } from './dto/reset-user-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { User, UserDocument } from './schemas/user.schema';

export interface CreateUserInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  roles: Role[];
  phone?: string;
  locale?: string;
  isActive?: boolean;
  createdBy?: string;
  isSystemAdmin?: boolean;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    @InjectModel(Course.name)
    private readonly courseModel: Model<CourseDocument>,
    @InjectModel(Group.name)
    private readonly groupModel: Model<GroupDocument>,
    private readonly auditService: AuditService,
  ) {}

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, 12);
  }

  async comparePassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  sanitizeUser(user: UserDocument | User): Record<string, unknown> {
    const raw = 'toObject' in user ? user.toObject() : user;
    const { passwordHash, roles, ...safeUser } = raw as User & { passwordHash?: string };
    return {
      ...safeUser,
      roles: normalizeActiveRoles(roles),
      inactiveRole: normalizeActiveRoles(roles).length === 0,
    };
  }

  async createUser(input: CreateUserInput): Promise<UserDocument> {
    const activeRoles = normalizeActiveRoles(input.roles);

    if (activeRoles.length !== input.roles.length || activeRoles.length === 0) {
      throw new BadRequestException('Only admin, teacher and student roles are active');
    }

    if (input.roles.includes(Role.Admin) && !input.createdBy && !input.isSystemAdmin) {
      throw new BadRequestException('Admin accounts cannot self-register');
    }

    const existingUser = await this.userModel.findOne({ email: input.email.toLowerCase() });

    if (existingUser && !existingUser.deletedAt) {
      throw new ConflictException('User with this email already exists');
    }

    const passwordHash = await this.hashPassword(input.password);
    const user = await this.userModel.create({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email.toLowerCase(),
      passwordHash,
      roles: activeRoles,
      phone: input.phone,
      locale: input.locale ?? 'uz',
      isActive: input.isActive ?? true,
      isSystemAdmin: input.isSystemAdmin ?? false,
      createdBy: input.createdBy,
      updatedBy: input.createdBy,
    });

    await this.auditService.log({
      actorId: input.createdBy,
      action: 'user.created',
      entity: User.name,
      entityId: user.id,
      metadata: {
        roles: user.roles,
        email: user.email,
      },
    });

    return user;
  }

  async createByAdmin(dto: AdminCreateUserDto, actorId: string, defaultPassword: string) {
    if (dto.roles.includes(Role.Admin)) {
      throw new BadRequestException('Additional admin accounts cannot be created');
    }

    return this.createUser({
      ...dto,
      password: dto.password ?? defaultPassword,
      roles: normalizeActiveRoles(dto.roles),
      createdBy: actorId,
    });
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({
      email: email.toLowerCase(),
      deletedAt: null,
    });
  }

  async findByIdOrThrow(userId: string): Promise<UserDocument> {
    const user = await this.userModel.findOne({ _id: userId, deletedAt: null });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async getProfile(userId: string): Promise<Record<string, unknown>> {
    const user = await this.findByIdOrThrow(userId);
    return this.sanitizeUser(user);
  }

  async listUsers(query: PaginationQueryDto, role?: Role) {
    const filter: FilterQuery<UserDocument> = { deletedAt: null };

    if (query.search) {
      filter.$or = [
        { firstName: { $regex: query.search, $options: 'i' } },
        { lastName: { $regex: query.search, $options: 'i' } },
        { email: { $regex: query.search, $options: 'i' } },
      ];
    }

    if (role) {
      filter.roles = role;
    }

    const [items, total] = await Promise.all([
      this.userModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean(),
      this.userModel.countDocuments(filter),
    ]);

    return {
      items: items.map((item) => {
        const { passwordHash, roles, ...safeUser } = item as User & { passwordHash?: string };
        const activeRoles = normalizeActiveRoles(roles);
        return {
          ...safeUser,
          roles: activeRoles,
          inactiveRole: activeRoles.length === 0,
        };
      }),
      meta: buildPaginationMeta(total, query),
    };
  }

  async listDirectoryUsers(role: Role) {
    const items = await this.userModel
      .find({
        roles: role,
        deletedAt: null,
        isActive: true,
      })
      .sort({ firstName: 1, lastName: 1 })
      .lean();

    return items.map((item) => {
      const { passwordHash, roles, ...safeUser } = item as User & { passwordHash?: string };
      return {
        ...safeUser,
        roles: normalizeActiveRoles(roles),
      };
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const user = await this.userModel.findByIdAndUpdate(
      userId,
      {
        ...dto,
        updatedBy: userId,
      },
      { new: true },
    );

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.sanitizeUser(user);
  }

  async changeOwnPassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.findByIdOrThrow(userId);
    const isValid = await this.comparePassword(dto.currentPassword, user.passwordHash);

    if (!isValid) {
      throw new ForbiddenException('Current password is incorrect');
    }

    user.passwordHash = await this.hashPassword(dto.newPassword);
    user.updatedBy = new Types.ObjectId(userId);
    await user.save();

    return { success: true };
  }

  async updateUserByAdmin(userId: string, dto: UpdateUserDto, actorId: string) {
    const user = await this.findByIdOrThrow(userId);

    if (user.isSystemAdmin || user.roles.includes(Role.Admin)) {
      throw new BadRequestException('Admin account cannot be modified from this endpoint');
    }

    if (dto.roles?.includes(Role.Admin)) {
      throw new BadRequestException('Additional admin accounts are not allowed');
    }

    if (dto.roles !== undefined) {
      const activeRoles = normalizeActiveRoles(dto.roles);

      if (activeRoles.length !== dto.roles.length || activeRoles.length === 0) {
        throw new BadRequestException('Only admin, teacher and student roles are active');
      }
    }

    const updatePayload: Record<string, unknown> = { updatedBy: actorId };

    if (dto.firstName !== undefined) {
      updatePayload.firstName = dto.firstName;
    }

    if (dto.lastName !== undefined) {
      updatePayload.lastName = dto.lastName;
    }

    if (dto.email !== undefined) {
      updatePayload.email = dto.email.toLowerCase();
    }

    if (dto.roles !== undefined) {
      updatePayload.roles = normalizeActiveRoles(dto.roles);
    }

    if (dto.phone !== undefined) {
      updatePayload.phone = dto.phone;
    }

    if (dto.isActive !== undefined) {
      updatePayload.isActive = dto.isActive;
    }

    if (dto.avatarUrl !== undefined) {
      updatePayload.avatarUrl = dto.avatarUrl;
    }

    if (dto.password) {
      updatePayload.passwordHash = await this.hashPassword(dto.password);
    }

    const updatedUser = await this.userModel.findByIdAndUpdate(userId, updatePayload, { new: true });

    if (!updatedUser) {
      throw new NotFoundException('User not found');
    }

    await this.auditService.log({
      actorId,
      action: 'user.updated',
      entity: User.name,
      entityId: updatedUser.id,
      metadata: {
        updatedFields: Object.keys(dto),
      },
    });

    return this.sanitizeUser(updatedUser);
  }

  async setUserActiveState(userId: string, isActive: boolean, actorId: string) {
    const user = await this.findByIdOrThrow(userId);

    if (user.isSystemAdmin || user.roles.includes(Role.Admin)) {
      throw new BadRequestException('Admin account cannot be blocked or unblocked here');
    }

    user.isActive = isActive;
    user.updatedBy = new Types.ObjectId(actorId);
    await user.save();

    return this.sanitizeUser(user);
  }

  async resetPasswordByAdmin(userId: string, dto: ResetUserPasswordDto, actorId: string) {
    const user = await this.findByIdOrThrow(userId);

    if (user.isSystemAdmin || user.roles.includes(Role.Admin)) {
      throw new BadRequestException('Admin account password must be managed by the admin directly');
    }

    user.passwordHash = await this.hashPassword(dto.newPassword);
    user.updatedBy = new Types.ObjectId(actorId);
    await user.save();

    await this.auditService.log({
      actorId,
      action: 'user.password.reset',
      entity: User.name,
      entityId: user.id,
    });

    return { success: true };
  }

  async deleteUserByAdmin(userId: string, actorId: string) {
    const user = await this.findByIdOrThrow(userId);

    if (user.isSystemAdmin || user.roles.includes(Role.Admin)) {
      throw new BadRequestException('Admin account cannot be deleted');
    }

    if (user.roles.includes(Role.Teacher)) {
      const [ownedCourses, ownedGroups] = await Promise.all([
        this.courseModel.countDocuments({ teacherId: user._id, deletedAt: null }),
        this.groupModel.countDocuments({ teacherId: user._id, deletedAt: null }),
      ]);

      if (ownedCourses > 0 || ownedGroups > 0) {
        throw new BadRequestException('Teacher still has active courses or groups. Reassign them first.');
      }
    }

    if (user.roles.includes(Role.Student)) {
      await this.groupModel.updateMany(
        { studentIds: user._id, deletedAt: null },
        { $pull: { studentIds: user._id } },
      );
    }

    user.deletedAt = new Date();
    user.isActive = false;
    user.updatedBy = new Types.ObjectId(actorId);
    await user.save();

    await this.auditService.log({
      actorId,
      action: 'user.deleted',
      entity: User.name,
      entityId: user.id,
    });

    return { success: true };
  }

  async updatePassword(userId: string, password: string): Promise<void> {
    const passwordHash = await this.hashPassword(password);
    await this.userModel.findByIdAndUpdate(userId, {
      passwordHash,
      updatedBy: userId,
    });
  }

  async setLastLogin(userId: string): Promise<void> {
    await this.userModel.findByIdAndUpdate(userId, {
      lastLoginAt: new Date(),
    });
  }
}
