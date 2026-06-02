import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { createReadStream } from 'fs';
import { rm } from 'fs/promises';
import { lookup as lookupMimeType } from 'mime-types';
import { Model, Types } from 'mongoose';
import { Readable } from 'stream';
import {
  buildSafeStorageKey,
  getFileExtension,
  sanitizeFileName,
} from '../../common/utils/file.util';
import { AuditService } from '../audit/audit.service';
import { StorageService } from '../storage/storage.service';
import { StoredFile, StoredFileDocument } from './schemas/stored-file.schema';

export interface UploadOptions {
  folder: string;
  uploadedBy: string;
  relatedType?: string;
  relatedId?: string;
  allowedExtensions?: string[];
}

@Injectable()
export class FilesService {
  constructor(
    @InjectModel(StoredFile.name)
    private readonly storedFileModel: Model<StoredFileDocument>,
    private readonly storageService: StorageService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  private getPublicBaseUrl(): string {
    return this.configService
      .get<string>(
        'storage.publicBaseUrl',
        this.configService.get<string>('app.baseUrl', 'http://localhost:7000'),
      )
      .replace(/\/+$/, '');
  }

  private buildPublicUploadsUrl(pathname: string): string {
    const normalizedPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
    return `${this.getPublicBaseUrl()}${normalizedPath}`;
  }

  resolveStoredUrl(url?: string | null): string | undefined {
    if (!url) {
      return undefined;
    }

    const trimmed = url.trim();

    if (!trimmed) {
      return undefined;
    }

    if (trimmed.startsWith('/uploads/')) {
      return this.buildPublicUploadsUrl(trimmed);
    }

    if (trimmed.startsWith('uploads/')) {
      return this.buildPublicUploadsUrl(`/${trimmed}`);
    }

    try {
      const parsed = new URL(trimmed);

      if (parsed.pathname.startsWith('/uploads/')) {
        return this.buildPublicUploadsUrl(
          `${parsed.pathname}${parsed.search}${parsed.hash}`,
        );
      }

      return trimmed;
    } catch {
      return trimmed;
    }
  }

  private validateFile(file: Express.Multer.File, allowedExtensions?: string[]): void {
    if (!file) {
      throw new BadRequestException('File is required');
    }

    const maxSizeMb = this.configService.get<number>('upload.maxSizeMb', 500);
    const maxSizeBytes = maxSizeMb * 1024 * 1024;

    if (file.size > maxSizeBytes) {
      throw new BadRequestException(`File exceeds ${maxSizeMb} MB limit`);
    }

    const extension = getFileExtension(file.originalname);
    const configuredExtensions =
      allowedExtensions && allowedExtensions.length > 0
        ? allowedExtensions
        : this.configService.get<string[]>('upload.allowedExtensions', []);

    if (!configuredExtensions.includes(extension)) {
      throw new BadRequestException(`File type ${extension} is not allowed`);
    }
  }

  async uploadFile(file: Express.Multer.File, options: UploadOptions) {
    this.validateFile(file, options.allowedExtensions);

    const extension = getFileExtension(file.originalname);
    const safeName = sanitizeFileName(file.originalname);
    const contentType =
      file.mimetype || (lookupMimeType(extension) as string) || 'application/octet-stream';
    const storageKey = buildSafeStorageKey(options.folder, safeName);
    const uploadBody =
      file.buffer && file.buffer.length > 0
        ? file.buffer
        : file.path
          ? createReadStream(file.path)
          : null;

    if (!uploadBody) {
      throw new BadRequestException('Uploaded file body is empty');
    }

    try {
      const uploadResult = await this.storageService.upload({
        key: storageKey,
        body: uploadBody,
        contentType,
      });

      const storedFile = await this.storedFileModel.create({
        originalName: file.originalname,
        safeFileName: safeName,
        extension,
        mimeType: contentType,
        size: file.size,
        storageKey: uploadResult.key,
        url: uploadResult.url,
        storageDriver: this.configService.get<string>('storage.driver', 'local'),
        uploadedBy: new Types.ObjectId(options.uploadedBy),
        relatedType: options.relatedType,
        relatedId: options.relatedId,
        createdBy: new Types.ObjectId(options.uploadedBy),
        updatedBy: new Types.ObjectId(options.uploadedBy),
      });

      await this.auditService.log({
        actorId: options.uploadedBy,
        action: 'file.uploaded',
        entity: StoredFile.name,
        entityId: storedFile.id,
        metadata: {
          originalName: storedFile.originalName,
          storageKey: storedFile.storageKey,
        },
      });

      return storedFile;
    } finally {
      if (file.path) {
        await rm(file.path, { force: true }).catch(() => undefined);
      }
    }
  }

  async findByIdOrThrow(fileId: string): Promise<StoredFileDocument> {
    const file = await this.storedFileModel.findById(fileId);

    if (!file || file.deletedAt) {
      throw new NotFoundException('File not found');
    }

    return file;
  }

  async getDownloadResource(fileId: string): Promise<{
    file: StoredFileDocument;
    stream: Readable;
  }> {
    const file = await this.findByIdOrThrow(fileId);
    const exists = await this.storageService.exists(file.storageKey);

    if (!exists) {
      throw new NotFoundException('Stored file is missing');
    }

    return {
      file,
      stream: await this.storageService.getReadStream(file.storageKey),
    };
  }

  getResolvedUrl(storageKey?: string | null, fallbackUrl?: string | null): string {
    if (storageKey) {
      return this.storageService.getUrl(storageKey);
    }

    return this.resolveStoredUrl(fallbackUrl) ?? '';
  }

  async deleteFile(fileId: string, actorId: string): Promise<void> {
    const file = await this.findByIdOrThrow(fileId);
    await this.storageService.delete(file.storageKey);
    file.deletedAt = new Date();
    file.updatedBy = new Types.ObjectId(actorId);
    await file.save();

    await this.auditService.log({
      actorId,
      action: 'file.deleted',
      entity: StoredFile.name,
      entityId: file.id,
      metadata: {
        storageKey: file.storageKey,
      },
    });
  }
}
