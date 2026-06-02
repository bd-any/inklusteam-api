import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Role } from '../../common/enums/role.enum';
import { User, UserDocument } from '../users/schemas/user.schema';
import { UsersService } from '../users/users.service';

@Injectable()
export class AuthBootstrapService implements OnModuleInit {
  private readonly logger = new Logger(AuthBootstrapService.name);

  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.ensureUsersCollectionExists();
    await this.ensureUserEmailIndex();
    await this.migrateLegacyUserLocaleField();

    const adminEmail = this.configService.get<string>('auth.adminEmail', '').toLowerCase();
    const adminPassword = this.configService.get<string>('auth.adminPassword', '');

    if (!adminEmail || !adminPassword) {
      this.logger.warn('Admin sync skipped because ADMIN_EMAIL or ADMIN_PASSWORD is missing');
      return;
    }

    await this.syncEnvAdmin(adminEmail, adminPassword);
  }

  private isNamespaceNotFoundError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      ('code' in error || 'codeName' in error) &&
      ((error as { code?: number }).code === 26 ||
        (error as { codeName?: string }).codeName === 'NamespaceNotFound')
    );
  }

  private async ensureUsersCollectionExists(): Promise<void> {
    const db = this.userModel.db.db;
    const collectionName = this.userModel.collection.collectionName;

    if (!db) {
      await this.userModel.createCollection();
      return;
    }

    const exists = await db
      .listCollections({ name: collectionName }, { nameOnly: true })
      .hasNext();

    if (!exists) {
      await this.userModel.createCollection();
      this.logger.log(`Created missing MongoDB collection: ${collectionName}`);
    }
  }

  private async ensureUserEmailIndex(): Promise<void> {
    let indexes: Awaited<ReturnType<typeof this.userModel.collection.indexes>>;

    try {
      indexes = await this.userModel.collection.indexes();
    } catch (error) {
      if (!this.isNamespaceNotFoundError(error)) {
        throw error;
      }

      await this.ensureUsersCollectionExists();
      indexes = [];
    }

    const hasActiveEmailIndex = indexes.some(
      (index) =>
        index.key?.email === 1 &&
        index.unique === true &&
        index.partialFilterExpression?.deletedAt === null,
    );

    const legacyEmailIndexes = indexes.filter(
      (index) =>
        index.name !== '_id_' &&
        index.key?.email === 1 &&
        index.unique === true &&
        !index.partialFilterExpression,
    );

    for (const index of legacyEmailIndexes) {
      if (!index.name) {
        continue;
      }

      await this.userModel.collection.dropIndex(index.name);
      this.logger.warn(`Dropped legacy user email index: ${index.name}`);
    }

    if (!hasActiveEmailIndex) {
      await this.userModel.collection.createIndex(
        { email: 1 },
        {
          name: 'email_active_unique',
          unique: true,
          partialFilterExpression: {
            deletedAt: null,
          },
        },
      );
      this.logger.log('Created partial unique email index for active users');
    }
  }

  private async migrateLegacyUserLocaleField(): Promise<void> {
    const copiedResult = await this.userModel.collection.updateMany(
      {
        language: { $exists: true },
        locale: { $exists: false },
      },
      [{ $set: { locale: '$language' } }],
    );

    const defaultedResult = await this.userModel.collection.updateMany(
      {
        locale: { $exists: false },
      },
      {
        $set: { locale: 'uz' },
      },
    );

    const unsetResult = await this.userModel.collection.updateMany(
      {
        language: { $exists: true },
      },
      {
        $unset: { language: '' },
      },
    );

    const changedCount =
      copiedResult.modifiedCount + defaultedResult.modifiedCount + unsetResult.modifiedCount;

    if (changedCount > 0) {
      this.logger.warn(
        `Migrated legacy user language field to locale. copied=${copiedResult.modifiedCount} defaulted=${defaultedResult.modifiedCount} removedLegacy=${unsetResult.modifiedCount}`,
      );
    }
  }

  private async syncEnvAdmin(adminEmail: string, adminPassword: string): Promise<void> {
    const passwordHash = await this.usersService.hashPassword(adminPassword);
    const envAdmin = await this.userModel.findOne({
      email: adminEmail,
      deletedAt: null,
    });

    if (!envAdmin) {
      await this.userModel.create({
        firstName: 'System',
        lastName: 'Admin',
        email: adminEmail,
        passwordHash,
        roles: [Role.Admin],
        locale: 'uz',
        isActive: true,
        isSystemAdmin: true,
      });
      this.logger.log(`Environment admin account created for ${adminEmail}`);
    } else {
      envAdmin.passwordHash = passwordHash;
      envAdmin.roles = [Role.Admin];
      envAdmin.isActive = true;
      envAdmin.isSystemAdmin = true;
      await envAdmin.save();
      this.logger.log(`Environment admin account synced for ${adminEmail}`);
    }

    const secondaryAdmins = await this.userModel.find({
      email: { $ne: adminEmail },
      roles: Role.Admin,
      deletedAt: null,
    });

    for (const user of secondaryAdmins) {
      user.roles = user.roles.filter((role) => role !== Role.Admin);
      if (user.roles.length === 0) {
        user.roles = [Role.Teacher];
      }
      user.isSystemAdmin = false;
      await user.save();
      this.logger.warn(`Removed admin role from non-env user ${user.email}`);
    }
  }
}
