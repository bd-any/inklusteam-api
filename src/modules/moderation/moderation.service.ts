import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditService } from '../audit/audit.service';
import { CreateModerationItemDto } from './dto/create-moderation-item.dto';
import { ReviewModerationItemDto } from './dto/review-moderation-item.dto';
import {
  ModerationItem,
  ModerationItemDocument,
  ModerationStatus,
} from './schemas/moderation-item.schema';

@Injectable()
export class ModerationService {
  constructor(
    @InjectModel(ModerationItem.name)
    private readonly moderationItemModel: Model<ModerationItemDocument>,
    private readonly auditService: AuditService,
  ) {}

  create(dto: CreateModerationItemDto, actorId: string) {
    return this.moderationItemModel.create({
      ...dto,
      status: ModerationStatus.Pending,
      createdBy: new Types.ObjectId(actorId),
      updatedBy: new Types.ObjectId(actorId),
    });
  }

  queue() {
    return this.moderationItemModel
      .find({ status: ModerationStatus.Pending, deletedAt: null })
      .sort({ createdAt: -1 })
      .lean();
  }

  async review(
    itemId: string,
    status: ModerationStatus.Approved | ModerationStatus.Rejected,
    dto: ReviewModerationItemDto,
    actorId: string,
  ) {
    const item = await this.moderationItemModel.findById(itemId);
    if (!item || item.deletedAt) {
      throw new NotFoundException('Moderation item not found');
    }

    item.status = status;
    item.moderatorNote = dto.moderatorNote;
    item.reviewedBy = new Types.ObjectId(actorId);
    item.reviewedAt = new Date();
    item.updatedBy = new Types.ObjectId(actorId);
    await item.save();

    await this.auditService.log({
      actorId,
      action: `moderation.${status}`,
      entity: ModerationItem.name,
      entityId: item.id,
      metadata: { contentType: item.contentType, contentId: item.contentId },
    });

    return item;
  }
}
