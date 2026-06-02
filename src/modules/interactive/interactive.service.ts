import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { AuditService } from '../audit/audit.service';
import { FilesService } from '../files/files.service';
import { CompleteAttemptDto } from './dto/complete-attempt.dto';
import { LogInteractionDto } from './dto/log-interaction.dto';
import { UploadPackageDto } from './dto/upload-package.dto';
import {
  InteractiveAttempt,
  InteractiveAttemptDocument,
} from './schemas/interactive-attempt.schema';
import {
  InteractivePackage,
  InteractivePackageDocument,
} from './schemas/interactive-package.schema';
import {
  InteractiveResult,
  InteractiveResultDocument,
} from './schemas/interactive-result.schema';

@Injectable()
export class InteractiveService {
  constructor(
    @InjectModel(InteractivePackage.name)
    private readonly packageModel: Model<InteractivePackageDocument>,
    @InjectModel(InteractiveAttempt.name)
    private readonly attemptModel: Model<InteractiveAttemptDocument>,
    @InjectModel(InteractiveResult.name)
    private readonly resultModel: Model<InteractiveResultDocument>,
    private readonly filesService: FilesService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  private serializePackage(
    packageRecord: InteractivePackageDocument | InteractivePackage,
  ) {
    const raw = 'toObject' in packageRecord ? packageRecord.toObject() : packageRecord;

    return {
      ...raw,
      fileUrl: this.filesService.getResolvedUrl(raw.storagePath, raw.fileUrl),
    };
  }

  async uploadPackage(
    file: Express.Multer.File,
    dto: UploadPackageDto,
    actor: AuthenticatedUser,
  ) {
    const storedFile = await this.filesService.uploadFile(file, {
      folder: 'packages',
      uploadedBy: actor.sub,
      relatedType: 'interactive_package',
      relatedId: dto.lessonId ?? dto.moduleId,
      allowedExtensions: this.configService.get<string[]>(
        'upload.interactivePackageAllowedExtensions',
        ['.zip', '.h5p', '.json'],
      ),
    });

    const packageRecord = await this.packageModel.create({
      title: dto.title,
      description: dto.description,
      packageType: dto.packageType,
      fileId: storedFile._id,
      fileUrl: storedFile.url,
      storagePath: storedFile.storageKey,
      version: dto.version,
      metadata: dto.metadata ?? {},
      lessonId: dto.lessonId ? new Types.ObjectId(dto.lessonId) : undefined,
      moduleId: dto.moduleId ? new Types.ObjectId(dto.moduleId) : undefined,
      uploadedBy: new Types.ObjectId(actor.sub),
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    return this.serializePackage(packageRecord);
  }

  async listPackages(lessonId?: string, moduleId?: string) {
    const packages = await this.packageModel
      .find({
        deletedAt: null,
        ...(lessonId ? { lessonId } : {}),
        ...(moduleId ? { moduleId } : {}),
      })
      .sort({ createdAt: -1 })
      .lean();

    return packages.map((item) => this.serializePackage(item));
  }

  async startAttempt(packageId: string, actor: AuthenticatedUser) {
    const packageRecord = await this.packageModel.findById(packageId);

    if (!packageRecord) {
      throw new NotFoundException('Interactive package not found');
    }

    const attempt = await this.attemptModel.create({
      packageId: new Types.ObjectId(packageId),
      studentId: new Types.ObjectId(actor.sub),
      lessonId: packageRecord.lessonId,
      status: 'in_progress',
      startedAt: new Date(),
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    return attempt;
  }

  async logInteraction(attemptId: string, dto: LogInteractionDto, actor: AuthenticatedUser) {
    const attempt = await this.attemptModel.findById(attemptId);

    if (!attempt) {
      throw new NotFoundException('Attempt not found');
    }

    attempt.interactionLogs.push({
      eventType: dto.eventType,
      itemId: dto.itemId,
      payload: dto.payload ?? {},
      createdAt: new Date(),
    } as never);
    attempt.updatedBy = new Types.ObjectId(actor.sub);
    await attempt.save();

    return { success: true };
  }

  async completeAttempt(attemptId: string, dto: CompleteAttemptDto, actor: AuthenticatedUser) {
    const attempt = await this.attemptModel.findById(attemptId);

    if (!attempt) {
      throw new NotFoundException('Attempt not found');
    }

    attempt.status = dto.completed === false ? 'in_progress' : 'completed';
    attempt.completedAt = dto.completed === false ? undefined : new Date();
    attempt.updatedBy = new Types.ObjectId(actor.sub);
    await attempt.save();

    const result = await this.resultModel.findOneAndUpdate(
      {
        attemptId,
      },
      {
        attemptId: new Types.ObjectId(attemptId),
        packageId: attempt.packageId,
        studentId: attempt.studentId,
        score: dto.score ?? 0,
        maxScore: dto.maxScore ?? 100,
        completed: dto.completed ?? true,
        timeSpentSeconds: dto.timeSpentSeconds ?? 0,
        rawData: dto.rawData ?? {},
        updatedBy: new Types.ObjectId(actor.sub),
        createdBy: new Types.ObjectId(actor.sub),
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
      },
    );

    await this.auditService.log({
      actorId: actor.sub,
      action: 'interactive.completed',
      entity: InteractiveResult.name,
      entityId: result.id,
    });

    return result;
  }
}
