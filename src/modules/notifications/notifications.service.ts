import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { buildPaginationMeta } from '../../common/utils/pagination.util';
import { AuditService } from '../audit/audit.service';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { Notification, NotificationDocument } from './schemas/notification.schema';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,
    private readonly auditService: AuditService,
  ) {}

  async createMany(dto: CreateNotificationDto, actorId?: string) {
    const docs = dto.userIds.map((userId) => ({
      userId: new Types.ObjectId(userId),
      type: dto.type,
      title: dto.title,
      message: dto.message,
      data: dto.data,
      createdBy: actorId ? new Types.ObjectId(actorId) : undefined,
      updatedBy: actorId ? new Types.ObjectId(actorId) : undefined,
    }));

    const notifications = await this.notificationModel.insertMany(docs);
    await this.auditService.log({
      actorId,
      action: 'notification.created',
      entity: Notification.name,
      metadata: {
        count: notifications.length,
        type: dto.type,
      },
    });

    return notifications;
  }

  async listForUser(userId: string, query: PaginationQueryDto) {
    const filter = {
      userId: new Types.ObjectId(userId),
      deletedAt: null,
    };

    const [items, total, unreadCount] = await Promise.all([
      this.notificationModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((query.page - 1) * query.limit)
        .limit(query.limit)
        .lean(),
      this.notificationModel.countDocuments(filter),
      this.notificationModel.countDocuments({
        ...filter,
        readAt: null,
      }),
    ]);

    return {
      items,
      unreadCount,
      meta: buildPaginationMeta(total, query),
    };
  }

  async markRead(notificationId: string, userId: string) {
    await this.notificationModel.updateOne(
      {
        _id: notificationId,
        userId: new Types.ObjectId(userId),
        deletedAt: null,
      },
      {
        readAt: new Date(),
      },
    );

    return { success: true };
  }

  async markAllRead(userId: string) {
    await this.notificationModel.updateMany(
      {
        userId: new Types.ObjectId(userId),
        readAt: null,
        deletedAt: null,
      },
      {
        readAt: new Date(),
      },
    );

    return { success: true };
  }
}
