import { ForbiddenException } from '@nestjs/common';
import { Readable } from 'stream';
import { MaterialVisibility } from '../src/common/enums/material-visibility.enum';
import { Role } from '../src/common/enums/role.enum';
import { MaterialsService } from '../src/modules/materials/materials.service';

describe('MaterialsService', () => {
  const teacherId = '507f1f77bcf86cd799439021';
  const studentId = '507f1f77bcf86cd799439022';
  const materialId = '507f1f77bcf86cd799439023';
  const fileId = '507f1f77bcf86cd799439024';
  const lessonId = '507f1f77bcf86cd799439025';
  const moduleId = '507f1f77bcf86cd799439026';
  const courseId = '507f1f77bcf86cd799439027';

  it('uploads material linked to a lesson for a teacher', async () => {
    const material = {
      id: materialId,
      title: 'Dars materiali',
      fileUrl: '/uploads/materials/dars-materiali.pdf',
      storagePath: 'materials/dars-materiali.pdf',
    };
    const materialModel = {
      create: jest.fn().mockResolvedValue(material),
    };
    const lessonModel = {
      findById: jest.fn().mockResolvedValue({
        _id: lessonId,
        moduleId,
        courseId,
      }),
    };
    const enrollmentModel = {
      find: jest.fn().mockResolvedValue([]),
    };
    const filesService = {
      uploadFile: jest.fn().mockResolvedValue({
        _id: fileId,
        url: '/uploads/materials/dars-materiali.pdf',
        storageKey: 'materials/dars-materiali.pdf',
        mimeType: 'application/pdf',
        size: 2048,
      }),
      getResolvedUrl: jest
        .fn()
        .mockReturnValue('https://api.inklusteam.uz/uploads/materials/dars-materiali.pdf'),
    };

    const service = new MaterialsService(
      materialModel as any,
      lessonModel as any,
      {} as any,
      enrollmentModel as any,
      { assertTeacherCourseAccess: jest.fn().mockResolvedValue(undefined) } as any,
      { isCourseAssignedToStudent: jest.fn().mockResolvedValue(true) } as any,
      filesService as any,
      { createMany: jest.fn().mockResolvedValue(undefined) } as any,
      { log: jest.fn().mockResolvedValue(undefined) } as any,
    );

    const result = await service.upload(
      {
        originalname: 'dars-materiali.pdf',
        mimetype: 'application/pdf',
        size: 2048,
        buffer: Buffer.from('pdf'),
      } as Express.Multer.File,
      {
        title: 'Dars materiali',
        lessonId,
      },
      {
        sub: teacherId,
        email: 'teacher@inklusteam.uz',
        roles: [Role.Teacher],
      },
    );

    expect(filesService.uploadFile).toHaveBeenCalled();
    expect(materialModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Dars materiali',
        fileId,
        lessonId,
        moduleId,
        visibility: MaterialVisibility.EnrolledStudents,
        downloadable: true,
        previewable: true,
      }),
    );
    expect(result).toMatchObject({
      id: materialId,
      title: 'Dars materiali',
    });
  });

  it('returns a downloadable stream resource and increments the counter for the owner teacher', async () => {
    const save = jest.fn().mockResolvedValue(undefined);
    const stream = Readable.from(['test']);
    const materialModel = {
      findById: jest.fn().mockResolvedValue({
        id: materialId,
        title: 'Dars fayli',
        fileId,
        lessonId,
        mimeType: 'application/pdf',
        downloadable: true,
        deletedAt: null,
        downloadCount: 0,
        uploadedBy: { toString: () => teacherId },
        save,
      }),
    };
    const lessonModel = {
      findById: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({ courseId }),
      }),
    };
    const filesService = {
      getDownloadResource: jest.fn().mockResolvedValue({
        file: {
          id: fileId,
          originalName: 'dars.pdf',
          extension: '.pdf',
          mimeType: 'application/pdf',
        },
        stream,
      }),
    };

    const service = new MaterialsService(
      materialModel as any,
      lessonModel as any,
      {} as any,
      {} as any,
      { assertTeacherCourseAccess: jest.fn().mockResolvedValue(undefined) } as any,
      { isCourseAssignedToStudent: jest.fn().mockResolvedValue(true) } as any,
      filesService as any,
      {} as any,
      { log: jest.fn() } as any,
    );

    const result = await service.getDownloadResource(materialId, {
      sub: teacherId,
      email: 'teacher@inklusteam.uz',
      roles: [Role.Teacher],
    });

    expect(filesService.getDownloadResource).toHaveBeenCalledWith(fileId);
    expect(result.fileName).toBe('Dars_fayli.pdf');
    expect(result.mimeType).toBe('application/pdf');
    expect(result.stream).toBe(stream);
    expect(save).toHaveBeenCalled();
  });

  it('blocks student download when the material is not accessible to that student', async () => {
    const materialModel = {
      findById: jest.fn().mockResolvedValue({
        id: materialId,
        title: 'Maxfiy material',
        downloadable: true,
        deletedAt: null,
        visibility: MaterialVisibility.EnrolledStudents,
        lessonId,
        uploadedBy: { toString: () => teacherId },
        save: jest.fn(),
      }),
    };
    const lessonModel = {
      findById: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({ courseId }),
      }),
    };

    const service = new MaterialsService(
      materialModel as any,
      lessonModel as any,
      {} as any,
      {} as any,
      {} as any,
      { isCourseAssignedToStudent: jest.fn().mockResolvedValue(false) } as any,
      {} as any,
      {} as any,
      { log: jest.fn() } as any,
    );

    await expect(
      service.getDownloadResource(materialId, {
        sub: studentId,
        email: 'student@inklusteam.uz',
        roles: [Role.Student],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
