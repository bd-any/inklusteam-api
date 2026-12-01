import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory, Reflector } from '@nestjs/core';
import {
  DocumentBuilder,
  SwaggerDocumentOptions,
  SwaggerModule,
} from '@nestjs/swagger';
import { NestExpressApplication } from '@nestjs/platform-express';
import { json } from 'express';
import { join } from 'path';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  const configService = app.get(ConfigService);
  const reflector = app.get(Reflector);
  const frontendUrl = configService.get<string>('app.frontendUrl', 'http://localhost:5173');
  const corsOrigins = configService.get<string[]>('app.corsOrigins', [frontendUrl]);
  const storageRoot = configService.get<string>('storage.localRoot', 'uploads');

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  app.setGlobalPrefix('api');
  const aiCourseJson = json({ limit: '4mb' });
  app.use('/api/ai/teacher/courses/create', (...args: Parameters<typeof aiCourseJson>) =>
    aiCourseJson(...args),
  );
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new LoggingInterceptor());
  app.useGlobalGuards(new JwtAuthGuard(reflector), new RolesGuard(reflector));
  app.useStaticAssets(join(process.cwd(), storageRoot), {
    prefix: '/uploads/',
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('InkluSteam.uz API')
    .setDescription('Digital education platform backend for InkluSteam.uz')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const swaggerOptions: SwaggerDocumentOptions = {
    operationIdFactory: (controllerKey, methodKey) => `${controllerKey}_${methodKey}`,
  };
  const document = SwaggerModule.createDocument(app, swaggerConfig, swaggerOptions);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  const port = configService.get<number>('app.port', 7000);
  await app.listen(port);
}

void bootstrap();
