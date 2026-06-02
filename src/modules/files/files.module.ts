import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { StorageModule } from '../storage/storage.module';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';
import { StoredFile, StoredFileSchema } from './schemas/stored-file.schema';

@Module({
  imports: [
    ConfigModule,
    StorageModule,
    AuditModule,
    MongooseModule.forFeature([{ name: StoredFile.name, schema: StoredFileSchema }]),
  ],
  controllers: [FilesController],
  providers: [FilesService],
  exports: [FilesService, MongooseModule],
})
export class FilesModule {}
