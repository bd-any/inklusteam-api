import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditLog, AuditLogDocument } from './schemas/audit-log.schema';

export interface AuditLogPayload {
  actorId?: string;
  action: string;
  entity: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectModel(AuditLog.name)
    private readonly auditLogModel: Model<AuditLogDocument>,
  ) {}

  async log(payload: AuditLogPayload): Promise<void> {
    try {
      await this.auditLogModel.create({
        actorId: payload.actorId ? new Types.ObjectId(payload.actorId) : undefined,
        action: payload.action,
        entity: payload.entity,
        entityId: payload.entityId,
        metadata: payload.metadata,
        ipAddress: payload.ipAddress,
        userAgent: payload.userAgent,
      });
    } catch (error) {
      this.logger.warn(
        `Audit logging failed for ${payload.entity}:${payload.action} - ${(error as Error).message}`,
      );
    }
  }

  async findRecent(limit = 100): Promise<AuditLog[]> {
    const normalizedLimit = Math.max(1, Math.min(limit, 500));
    return this.auditLogModel
      .find({ deletedAt: null })
      .sort({ createdAt: -1 })
      .limit(normalizedLimit)
      .lean();
  }
}
