import { NotificationsService } from '../src/modules/notifications/notifications.service';
import { NotificationType } from '../src/modules/notifications/schemas/notification.schema';

describe('NotificationsService', () => {
  it('creates in-app notifications and writes an audit event', async () => {
    const notificationModel = {
      insertMany: jest.fn().mockResolvedValue([
        {
          userId: { toString: () => '507f1f77bcf86cd799439011' },
          title: 'Yangi material',
          message: 'Yangi qo‘shimcha material yuklandi',
          type: NotificationType.NewMaterial,
          data: { materialId: 'mat-1' },
        },
      ]),
    };
    const auditService = {
      log: jest.fn().mockResolvedValue(undefined),
    };

    const service = new NotificationsService(
      notificationModel as any,
      auditService as any,
    );

    const result = await service.createMany({
      userIds: ['507f1f77bcf86cd799439011'],
      type: NotificationType.NewMaterial,
      title: 'Yangi material',
      message: 'Yangi qo‘shimcha material yuklandi',
      data: { materialId: 'mat-1' },
    });

    expect(notificationModel.insertMany).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          title: 'Yangi material',
          message: 'Yangi qo‘shimcha material yuklandi',
          type: NotificationType.NewMaterial,
        }),
      ]),
    );
    expect(auditService.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'notification.created',
        entity: 'Notification',
      }),
    );
    expect(result).toHaveLength(1);
  });
});
