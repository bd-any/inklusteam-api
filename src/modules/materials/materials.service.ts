import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { MaterialVisibility } from '../../common/enums/material-visibility.enum';
import { Role } from '../../common/enums/role.enum';
import { AuditService } from '../audit/audit.service';
import { CoursesService } from '../courses/courses.service';
import { GroupsService } from '../groups/groups.service';
import { FilesService } from '../files/files.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { StoredFileDocument } from '../files/schemas/stored-file.schema';
import {
  CourseModuleEntity,
  CourseModuleEntityDocument,
} from '../courses/schemas/course-module.schema';
import { Enrollment, EnrollmentDocument } from '../courses/schemas/enrollment.schema';
import { Lesson, LessonDocument } from '../courses/schemas/lesson.schema';
import { MaterialQueryDto } from './dto/material-query.dto';
import { ReorderMaterialsDto } from './dto/reorder-materials.dto';
import { UpdateMaterialDto } from './dto/update-material.dto';
import { UploadMaterialDto } from './dto/upload-material.dto';
import { Material, MaterialDocument } from './schemas/material.schema';

@Injectable()
export class MaterialsService {
  constructor(
    @InjectModel(Material.name)
    private readonly materialModel: Model<MaterialDocument>,
    @InjectModel(Lesson.name)
    private readonly lessonModel: Model<LessonDocument>,
    @InjectModel(CourseModuleEntity.name)
    private readonly moduleModel: Model<CourseModuleEntityDocument>,
    @InjectModel(Enrollment.name)
    private readonly enrollmentModel: Model<EnrollmentDocument>,
    private readonly coursesService: CoursesService,
    private readonly groupsService: GroupsService,
    private readonly filesService: FilesService,
    private readonly notificationsService: NotificationsService,
    private readonly auditService: AuditService,
  ) {}

  private serializeMaterial(material: MaterialDocument | Material) {
    const raw = 'toObject' in material ? material.toObject() : material;

    return {
      ...raw,
      fileUrl: this.filesService.getResolvedUrl(raw.storagePath, raw.fileUrl),
    };
  }

  private resolveFileType(mimeType: string): string {
    if (mimeType.startsWith('video/')) {
      return 'video';
    }

    if (mimeType.startsWith('audio/')) {
      return 'audio';
    }

    if (mimeType.startsWith('image/')) {
      return 'image';
    }

    if (mimeType.includes('pdf')) {
      return 'pdf';
    }

    if (
      mimeType.includes('word') ||
      mimeType.includes('document') ||
      mimeType.includes('officedocument.wordprocessingml')
    ) {
      return 'document';
    }

    if (
      mimeType.includes('sheet') ||
      mimeType.includes('excel') ||
      mimeType.includes('spreadsheet')
    ) {
      return 'spreadsheet';
    }

    if (
      mimeType.includes('presentation') ||
      mimeType.includes('powerpoint')
    ) {
      return 'presentation';
    }

    if (
      mimeType.includes('zip') ||
      mimeType.includes('compressed') ||
      mimeType.includes('archive')
    ) {
      return 'archive';
    }

    return 'file';
  }

  private inferPreviewable(mimeType: string): boolean {
    return (
      mimeType.startsWith('image/') ||
      mimeType.startsWith('video/') ||
      mimeType.startsWith('audio/') ||
      mimeType.includes('pdf')
    );
  }

  private async resolveRelation(dto: UploadMaterialDto): Promise<{
    lessonId?: Types.ObjectId;
    moduleId?: Types.ObjectId;
    courseId?: string;
  }> {
    if (!dto.lessonId && !dto.moduleId) {
      throw new BadRequestException('lessonId or moduleId is required');
    }

    if (dto.lessonId) {
      const lesson = await this.lessonModel.findById(dto.lessonId);

      if (!lesson) {
        throw new NotFoundException('Lesson not found');
      }

      return {
        lessonId: lesson._id as Types.ObjectId,
        moduleId: dto.moduleId
          ? new Types.ObjectId(dto.moduleId)
          : (lesson.moduleId as Types.ObjectId),
        courseId: lesson.courseId.toString(),
      };
    }

    const moduleEntity = await this.moduleModel.findById(dto.moduleId);

    if (!moduleEntity) {
      throw new NotFoundException('Module not found');
    }

    return {
      moduleId: moduleEntity._id as Types.ObjectId,
      courseId: moduleEntity.courseId.toString(),
    };
  }

  private async resolveCourseIdFromMaterial(material: MaterialDocument | Material): Promise<string | undefined> {
    if (material.lessonId) {
      const lesson = await this.lessonModel.findById(material.lessonId).lean();
      return lesson?.courseId?.toString();
    }

    if (material.moduleId) {
      const moduleEntity = await this.moduleModel.findById(material.moduleId).lean();
      return moduleEntity?.courseId?.toString();
    }

    return undefined;
  }

  private async assertCanManage(material: MaterialDocument, actor: AuthenticatedUser): Promise<void> {
    if (actor.roles.includes(Role.Admin)) {
      return;
    }

    if (actor.roles.includes(Role.Teacher)) {
      const courseId = await this.resolveCourseIdFromMaterial(material);

      if (!courseId) {
        throw new ForbiddenException('You cannot manage this material');
      }

      await this.coursesService.assertTeacherCourseAccess(courseId, actor);
      return;
    }

    throw new ForbiddenException('You cannot manage this material');
  }

  private async getAccessibleMaterial(
    materialId: string,
    actor: AuthenticatedUser,
  ): Promise<MaterialDocument> {
    const material = await this.materialModel.findById(materialId);

    if (!material || material.deletedAt) {
      throw new NotFoundException('Material not found');
    }

    if (actor.roles.includes(Role.Admin)) {
      return material;
    }

    if (actor.roles.includes(Role.Teacher)) {
      await this.assertCanManage(material, actor);
      return material;
    }

    if (actor.roles.includes(Role.Student)) {
      const allowed = await this.canStudentAccessMaterial(material, actor.sub);
      if (!allowed) {
        throw new ForbiddenException('Access denied');
      }
    }

    return material;
  }

  private async canStudentAccessMaterial(
    material: MaterialDocument | Material,
    studentId: string,
  ): Promise<boolean> {
    if (material.visibility === MaterialVisibility.Public) {
      return true;
    }

    if (material.visibility === MaterialVisibility.Private) {
      return false;
    }

    if (material.visibility === MaterialVisibility.TeachersOnly) {
      return false;
    }

    let courseId: string | undefined;

    if (material.lessonId) {
      const lesson = await this.lessonModel.findById(material.lessonId).lean();
      courseId = lesson?.courseId?.toString();
    } else if (material.moduleId) {
      const moduleEntity = await this.moduleModel.findById(material.moduleId).lean();
      courseId = moduleEntity?.courseId?.toString();
    }

    if (!courseId) {
      return false;
    }

    return this.groupsService.isCourseAssignedToStudent(courseId, studentId);
  }

  async upload(
    file: Express.Multer.File,
    dto: UploadMaterialDto,
    actor: AuthenticatedUser,
  ) {
    const relation = await this.resolveRelation(dto);
    if (relation.courseId) {
      await this.coursesService.assertTeacherCourseAccess(relation.courseId, actor);
    }
    const storedFile = await this.filesService.uploadFile(file, {
      folder: 'materials',
      uploadedBy: actor.sub,
      relatedType: 'material',
      relatedId: relation.lessonId?.toString() ?? relation.moduleId?.toString(),
    });

    const material = await this.materialModel.create({
      title: dto.title,
      description: dto.description,
      fileId: storedFile._id,
      fileUrl: storedFile.url,
      storagePath: storedFile.storageKey,
      fileType: this.resolveFileType(storedFile.mimeType),
      fileSize: storedFile.size,
      mimeType: storedFile.mimeType,
      lessonId: relation.lessonId,
      moduleId: relation.moduleId,
      uploadedBy: new Types.ObjectId(actor.sub),
      visibility: dto.visibility ?? MaterialVisibility.EnrolledStudents,
      downloadable: dto.downloadable ?? true,
      previewable:
        dto.previewable ?? this.inferPreviewable(storedFile.mimeType),
      order: dto.order ?? 1,
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    if (relation.courseId) {
      const enrollments = await this.enrollmentModel.find({
        courseId: relation.courseId,
        deletedAt: null,
      });

      if (enrollments.length > 0) {
        await this.notificationsService.createMany(
          {
            userIds: enrollments.map((item) => item.studentId.toString()),
            type: NotificationType.NewMaterial,
            title: 'Yangi qo‘shimcha material',
            message: `${dto.title} materiali yuklandi`,
            data: {
              materialId: material.id,
              lessonId: dto.lessonId,
              moduleId: dto.moduleId,
            },
          },
          actor.sub,
        );
      }
    }

    await this.auditService.log({
      actorId: actor.sub,
      action: 'material.created',
      entity: Material.name,
      entityId: material.id,
    });

    return material;
  }

  async list(query: MaterialQueryDto, actor: AuthenticatedUser) {
    if (!query.lessonId && !query.moduleId) {
      throw new BadRequestException('lessonId or moduleId query parameter is required');
    }

    const filter: Record<string, unknown> = {
      deletedAt: null,
    };

    if (query.lessonId) {
      filter.lessonId = query.lessonId;
    }

    if (query.moduleId) {
      filter.moduleId = query.moduleId;
    }

    const materials = await this.materialModel.find(filter).sort({ order: 1, createdAt: 1 });

    if (actor.roles.includes(Role.Admin)) {
      return materials.map((material) => this.serializeMaterial(material));
    }

    if (actor.roles.includes(Role.Teacher)) {
      const manageableMaterials: MaterialDocument[] = [];

      for (const material of materials) {
        const courseId = await this.resolveCourseIdFromMaterial(material);
        if (!courseId) {
          continue;
        }

        try {
          await this.coursesService.assertTeacherCourseAccess(courseId, actor);
          manageableMaterials.push(material);
        } catch (_error) {
          continue;
        }
      }

      return manageableMaterials.map((material) => this.serializeMaterial(material));
    }

    const visibleMaterials: MaterialDocument[] = [];

    for (const material of materials) {
      if (await this.canStudentAccessMaterial(material, actor.sub)) {
        visibleMaterials.push(material);
      }
    }

    return visibleMaterials.map((material) => this.serializeMaterial(material));
  }

  async update(materialId: string, dto: UpdateMaterialDto, actor: AuthenticatedUser) {
    const material = await this.materialModel.findById(materialId);

    if (!material || material.deletedAt) {
      throw new NotFoundException('Material not found');
    }

    await this.assertCanManage(material, actor);
    Object.assign(material, dto, {
      updatedBy: new Types.ObjectId(actor.sub),
    });
    await material.save();

    return this.serializeMaterial(material);
  }

  async replace(
    materialId: string,
    file: Express.Multer.File,
    dto: UpdateMaterialDto,
    actor: AuthenticatedUser,
  ) {
    const material = await this.materialModel.findById(materialId);

    if (!material || material.deletedAt) {
      throw new NotFoundException('Material not found');
    }

    await this.assertCanManage(material, actor);

    const oldFileId = material.fileId.toString();
    const storedFile = await this.filesService.uploadFile(file, {
      folder: 'materials',
      uploadedBy: actor.sub,
      relatedType: 'material',
      relatedId: material.id,
    });

    material.title = dto.title ?? material.title;
    material.description = dto.description ?? material.description;
    material.fileId = storedFile._id as Types.ObjectId;
    material.fileUrl = storedFile.url;
    material.storagePath = storedFile.storageKey;
    material.fileType = this.resolveFileType(storedFile.mimeType);
    material.fileSize = storedFile.size;
    material.mimeType = storedFile.mimeType;
    material.visibility = dto.visibility ?? material.visibility;
    material.downloadable = dto.downloadable ?? material.downloadable;
    material.previewable =
      dto.previewable ?? this.inferPreviewable(storedFile.mimeType);
    material.order = dto.order ?? material.order;
    material.updatedBy = new Types.ObjectId(actor.sub);
    await material.save();

    await this.filesService.deleteFile(oldFileId, actor.sub).catch(() => undefined);

    await this.auditService.log({
      actorId: actor.sub,
      action: 'material.replaced',
      entity: Material.name,
      entityId: material.id,
      metadata: {
        previousFileId: oldFileId,
        newFileId: storedFile.id,
      },
    });

    return this.serializeMaterial(material);
  }

  async remove(materialId: string, actor: AuthenticatedUser) {
    const material = await this.materialModel.findById(materialId);

    if (!material || material.deletedAt) {
      throw new NotFoundException('Material not found');
    }

    await this.assertCanManage(material, actor);
    material.deletedAt = new Date();
    material.updatedBy = new Types.ObjectId(actor.sub);
    await material.save();
    await this.filesService.deleteFile(material.fileId.toString(), actor.sub);

    return { success: true };
  }

  async reorder(dto: ReorderMaterialsDto, actor: AuthenticatedUser) {
    const materials = await this.materialModel.find({
      _id: { $in: dto.items.map((item) => item.materialId) },
      deletedAt: null,
    });

    for (const material of materials) {
      await this.assertCanManage(material, actor);
    }

    await Promise.all(
      dto.items.map((item) =>
        this.materialModel.updateOne(
          { _id: item.materialId },
          {
            order: item.order,
            updatedBy: new Types.ObjectId(actor.sub),
          },
        ),
      ),
    );

    return { success: true };
  }

  async getPreview(materialId: string, actor: AuthenticatedUser) {
    const material = await this.getAccessibleMaterial(materialId, actor);
    const storedFile = await this.filesService.findByIdOrThrow(material.fileId.toString());

    if (!material.previewable) {
      throw new BadRequestException('Material preview is disabled');
    }

    material.viewCount += 1;
    await material.save();

    return {
      id: material.id,
      title: material.title,
      description: material.description,
      mimeType: material.mimeType,
      fileType: material.fileType,
      previewUrl: this.filesService.getResolvedUrl(storedFile.storageKey, storedFile.url),
      previewable: material.previewable,
    };
  }

  private buildDownloadFileName(material: MaterialDocument, storedFile: StoredFileDocument): string {
    const safeTitle = material.title
      .normalize('NFKD')
      .replace(/[^\w.\-]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');
    return safeTitle
      ? `${safeTitle}${storedFile.extension}`
      : storedFile.originalName;
  }

  async getDownloadResource(materialId: string, actor: AuthenticatedUser) {
    const material = await this.getAccessibleMaterial(materialId, actor);

    if (!material.downloadable) {
      throw new BadRequestException('Material download is disabled');
    }

    material.downloadCount += 1;
    await material.save();

    const { file, stream } = await this.filesService.getDownloadResource(
      material.fileId.toString(),
    );

    return {
      fileName: this.buildDownloadFileName(material, file),
      mimeType: file.mimeType || material.mimeType,
      stream,
    };
  }
}




