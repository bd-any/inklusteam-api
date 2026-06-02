import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuditModule } from '../audit/audit.module';
import { FilesModule } from '../files/files.module';
import { PortfolioController } from './portfolio.controller';
import { PortfolioService } from './portfolio.service';
import { PortfolioItem, PortfolioItemSchema } from './schemas/portfolio-item.schema';

@Module({
  imports: [
    AuditModule,
    FilesModule,
    MongooseModule.forFeature([{ name: PortfolioItem.name, schema: PortfolioItemSchema }]),
  ],
  controllers: [PortfolioController],
  providers: [PortfolioService],
  exports: [PortfolioService, MongooseModule],
})
export class PortfolioModule {}
