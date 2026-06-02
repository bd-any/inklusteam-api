import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerModule } from '@nestjs/throttler';
import configuration from './config/configuration';
import { envValidationSchema } from './config/env.validation';
import { buildMongoConnectionErrorMessage, resolveMongoUri } from './config/mongo.config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { ThrottlerBehindProxyGuard } from './common/guards/throttler-behind-proxy.guard';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { StorageModule } from './modules/storage/storage.module';
import { FilesModule } from './modules/files/files.module';
import { CoursesModule } from './modules/courses/courses.module';
import { MaterialsModule } from './modules/materials/materials.module';
import { AiModule } from './modules/ai/ai.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { AssignmentsModule } from './modules/assignments/assignments.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AdminModule } from './modules/admin/admin.module';
import { GroupsModule } from './modules/groups/groups.module';
import { TestsModule } from './modules/tests/tests.module';
import { SupportChatModule } from './modules/support-chat/support-chat.module';
import { LabsModule } from './modules/labs/labs.module';
import { PortfolioModule } from './modules/portfolio/portfolio.module';
import { CertificatesModule } from './modules/certificates/certificates.module';
import { MonitoringModule } from './modules/monitoring/monitoring.module';
import { ModerationModule } from './modules/moderation/moderation.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { PlatformModule } from './modules/platform/platform.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validationSchema: envValidationSchema,
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => [
        {
          name: 'default',
          ttl: 60_000,
          limit: 100,
        },
        {
          name: 'auth',
          ttl: configService.get<number>('throttling.auth.ttl', 60) * 1000,
          limit: configService.get<number>('throttling.auth.limit', 10),
        },
        {
          name: 'ai',
          ttl: configService.get<number>('throttling.ai.ttl', 60) * 1000,
          limit: configService.get<number>('throttling.ai.limit', 20),
        },
      ],
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => {
        const logger = new Logger('MongoDB');
        const resolved = await resolveMongoUri(configService, logger);

        return {
          uri: resolved.uri,
          retryAttempts: 5,
          retryDelay: 3_000,
          verboseRetryLog: true,
          serverSelectionTimeoutMS: 10_000,
          family: 4,
          connectionFactory: (connection) => {
            logger.log(`MongoDB connected using ${resolved.source} URI: ${resolved.sanitizedUri}`);
            return connection;
          },
          connectionErrorFactory: (error) => {
            logger.error(buildMongoConnectionErrorMessage(error, resolved));
            return error;
          },
        };
      },
    }),
    AuditModule,
    UsersModule,
    AuthModule,
    StorageModule,
    FilesModule,
    CoursesModule,
    MaterialsModule,
    GroupsModule,
    TestsModule,
    SupportChatModule,
    LabsModule,
    PortfolioModule,
    CertificatesModule,
    MonitoringModule,
    ModerationModule,
    AnalyticsModule,
    PlatformModule,
    AiModule,
    DashboardModule,
    AssignmentsModule,
    NotificationsModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerBehindProxyGuard,
    },
  ],
})
export class AppModule {}

