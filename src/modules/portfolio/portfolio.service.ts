import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuditService } from '../audit/audit.service';
import { FilesService } from '../files/files.service';
import { PortfolioFeedbackDto } from './dto/portfolio-feedback.dto';
import { UploadPortfolioItemDto } from './dto/upload-portfolio-item.dto';
import { PortfolioItem, PortfolioItemDocument } from './schemas/portfolio-item.schema';

const splitTags = (value?: string): string[] =>
  (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

@Injectable()
export class PortfolioService {
  constructor(
    @InjectModel(PortfolioItem.name)
    private readonly portfolioItemModel: Model<PortfolioItemDocument>,
    private readonly filesService: FilesService,
    private readonly auditService: AuditService,
  ) {}

  async upload(dto: UploadPortfolioItemDto, actor: AuthenticatedUser, file?: Express.Multer.File) {
    const item = await this.portfolioItemModel.create({
      studentId: new Types.ObjectId(actor.sub),
      courseId: dto.courseId ? new Types.ObjectId(dto.courseId) : undefined,
      title: dto.title,
      itemType: dto.itemType,
      description: dto.description,
      tags: splitTags(dto.tags),
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    if (file) {
      const storedFile = await this.filesService.uploadFile(file, {
        folder: 'portfolio',
        uploadedBy: actor.sub,
        relatedType: 'portfolio_item',
        relatedId: item.id,
      });
      item.fileId = storedFile._id as Types.ObjectId;
      item.fileUrl = this.filesService.getResolvedUrl(storedFile.storageKey, storedFile.url);
      await item.save();
    }

    await this.auditService.log({
      actorId: actor.sub,
      action: 'portfolio_item.created',
      entity: PortfolioItem.name,
      entityId: item.id,
      metadata: { itemType: item.itemType },
    });

    return item;
  }

  listMine(studentId: string) {
    return this.portfolioItemModel
      .find({ studentId: new Types.ObjectId(studentId), deletedAt: null })
      .sort({ createdAt: -1 })
      .lean();
  }

  listAll(courseId?: string) {
    const filter: Record<string, unknown> = { deletedAt: null };
    if (courseId) {
      filter.courseId = new Types.ObjectId(courseId);
    }
    return this.portfolioItemModel.find(filter).sort({ createdAt: -1 }).lean();
  }

  async feedback(itemId: string, dto: PortfolioFeedbackDto, actor: AuthenticatedUser) {
    const item = await this.portfolioItemModel.findById(itemId);
    if (!item || item.deletedAt) {
      throw new NotFoundException('Portfolio item not found');
    }

    item.teacherFeedback = dto.teacherFeedback;
    item.feedbackBy = new Types.ObjectId(actor.sub);
    item.feedbackAt = new Date();
    item.updatedBy = new Types.ObjectId(actor.sub);
    await item.save();

    await this.auditService.log({
      actorId: actor.sub,
      action: 'portfolio_item.feedback',
      entity: PortfolioItem.name,
      entityId: item.id,
    });

    return item;
  }

  exportPlaceholder(studentId: string) {
    return {
      studentId,
      exportReady: false,
      message: 'PDF eksport navbatdagi integratsiya bosqichi uchun tayyorlangan.',
    };
  }
}
