import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { GroupsService } from '../groups/groups.service';
import { FilesService } from '../files/files.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { User, UserDocument } from '../users/schemas/user.schema';
import { OpenConversationDto } from './dto/open-conversation.dto';
import { SendSupportMessageDto } from './dto/send-support-message.dto';
import {
  SupportConversation,
  SupportConversationDocument,
} from './schemas/support-conversation.schema';
import { SupportMessage, SupportMessageDocument } from './schemas/support-message.schema';

@Injectable()
export class SupportChatService {
  constructor(
    @InjectModel(SupportConversation.name)
    private readonly conversationModel: Model<SupportConversationDocument>,
    @InjectModel(SupportMessage.name)
    private readonly messageModel: Model<SupportMessageDocument>,
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly filesService: FilesService,
    private readonly groupsService: GroupsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  private getPrimaryRole(user: Pick<User, 'roles'> | Pick<AuthenticatedUser, 'roles'>): Role {
    if (user.roles.includes(Role.Admin)) {
      return Role.Admin;
    }

    if (user.roles.includes(Role.Teacher)) {
      return Role.Teacher;
    }

    return Role.Student;
  }

  private normalizePreviewable(mimeType: string): boolean {
    return (
      mimeType.startsWith('image/') ||
      mimeType.startsWith('video/') ||
      mimeType.startsWith('audio/') ||
      mimeType.includes('pdf')
    );
  }

  private async getActiveUserOrThrow(userId: string): Promise<UserDocument> {
    const user = await this.userModel.findOne({
      _id: new Types.ObjectId(userId),
      deletedAt: null,
      isActive: true,
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  private async assertPairAllowed(
    actorUser: UserDocument,
    counterpartUser: UserDocument,
  ): Promise<void> {
    const actorRole = this.getPrimaryRole(actorUser);
    const counterpartRole = this.getPrimaryRole(counterpartUser);

    if (actorUser.id === counterpartUser.id) {
      throw new BadRequestException('O‘zingiz bilan suhbat ochib bo‘lmaydi');
    }

    if (actorRole === Role.Admin || counterpartRole === Role.Admin) {
      return;
    }

    const teacherId =
      actorRole === Role.Teacher ? actorUser.id : counterpartRole === Role.Teacher ? counterpartUser.id : null;
    const studentId =
      actorRole === Role.Student ? actorUser.id : counterpartRole === Role.Student ? counterpartUser.id : null;

    if (!teacherId || !studentId) {
      throw new ForbiddenException('Chat faqat admin yoki bog‘langan o‘qituvchi-talaba o‘rtasida ishlaydi');
    }

    const linked = await this.groupsService.teacherAndStudentAreLinked(teacherId, studentId);

    if (!linked) {
      throw new ForbiddenException('Chat only available for linked users');
    }
  }

  private resolveConversationSlots(actorUser: UserDocument, counterpartUser: UserDocument) {
    const actorRole = this.getPrimaryRole(actorUser);
    const counterpartRole = this.getPrimaryRole(counterpartUser);

    if (actorRole === Role.Teacher && counterpartRole === Role.Student) {
      return {
        teacherId: new Types.ObjectId(actorUser.id),
        teacherRole: actorRole,
        studentId: new Types.ObjectId(counterpartUser.id),
        studentRole: counterpartRole,
      };
    }

    if (actorRole === Role.Student && counterpartRole === Role.Teacher) {
      return {
        teacherId: new Types.ObjectId(counterpartUser.id),
        teacherRole: counterpartRole,
        studentId: new Types.ObjectId(actorUser.id),
        studentRole: actorRole,
      };
    }

    const ordered = [
      { id: actorUser.id, role: actorRole },
      { id: counterpartUser.id, role: counterpartRole },
    ].sort((left, right) => left.id.localeCompare(right.id));

    return {
      teacherId: new Types.ObjectId(ordered[0].id),
      teacherRole: ordered[0].role,
      studentId: new Types.ObjectId(ordered[1].id),
      studentRole: ordered[1].role,
    };
  }

  private async serializeConversation(
    conversation: SupportConversationDocument | SupportConversation,
    actorId: string,
  ) {
    const raw = 'toObject' in conversation ? conversation.toObject() : conversation;
    const counterpartId =
      raw.teacherId.toString() === actorId ? raw.studentId.toString() : raw.teacherId.toString();
    const counterpart = await this.userModel
      .findOne({
        _id: new Types.ObjectId(counterpartId),
        deletedAt: null,
        isActive: true,
      })
      .lean();

    return {
      ...raw,
      counterpart: counterpart
        ? {
            id: counterpart._id,
            firstName: counterpart.firstName,
            lastName: counterpart.lastName,
            email: counterpart.email,
            roles: counterpart.roles,
            avatarUrl: counterpart.avatarUrl,
          }
        : undefined,
    };
  }

  private async getConversationOrThrow(conversationId: string): Promise<SupportConversationDocument> {
    const conversation = await this.conversationModel.findById(conversationId);

    if (!conversation || conversation.deletedAt) {
      throw new NotFoundException('Conversation not found');
    }

    return conversation;
  }

  private async assertConversationAccess(
    conversationId: string,
    actor: AuthenticatedUser,
  ): Promise<SupportConversationDocument> {
    const conversation = await this.getConversationOrThrow(conversationId);

    if (
      conversation.teacherId.toString() !== actor.sub &&
      conversation.studentId.toString() !== actor.sub
    ) {
      throw new ForbiddenException('Conversation access denied');
    }

    return conversation;
  }

  async listContacts(actor: AuthenticatedUser) {
    let counterpartIds: string[] = [];

    if (actor.roles.includes(Role.Admin)) {
      const users = await this.userModel
        .find({
          _id: { $ne: new Types.ObjectId(actor.sub) },
          deletedAt: null,
          isActive: true,
          roles: { $in: [Role.Teacher, Role.Student] },
        })
        .lean();

      return users.map((user) => ({
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        roles: user.roles,
        avatarUrl: user.avatarUrl,
      }));
    }

    const adminIds = (
      await this.userModel
        .find({
          roles: Role.Admin,
          _id: { $ne: new Types.ObjectId(actor.sub) },
          deletedAt: null,
          isActive: true,
        })
        .select({ _id: 1 })
        .lean()
    ).map((user) => user._id.toString());

    counterpartIds = actor.roles.includes(Role.Teacher)
      ? await this.groupsService.getTeacherStudentIds(actor.sub)
      : await this.groupsService.getLinkedTeacherIdsForStudent(actor.sub);
    counterpartIds = Array.from(new Set([...counterpartIds, ...adminIds]));

    const users = await this.userModel
      .find({
        _id: { $in: counterpartIds.map((id) => new Types.ObjectId(id)) },
        deletedAt: null,
        isActive: true,
      })
      .lean();

    return users.map((user) => ({
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      roles: user.roles,
      avatarUrl: user.avatarUrl,
    }));
  }

  async listConversations(actor: AuthenticatedUser): Promise<Array<Record<string, unknown>>> {
    const filter = {
      deletedAt: null,
      $or: [
        { teacherId: new Types.ObjectId(actor.sub) },
        { studentId: new Types.ObjectId(actor.sub) },
      ],
    };

    const conversations = await this.conversationModel.find(filter).sort({ lastMessageAt: -1 }).lean();
    const actorId = new Types.ObjectId(actor.sub);
    const unreadCounts = await Promise.all(
      conversations.map((conversation) =>
        this.messageModel.countDocuments({
          conversationId: conversation._id,
          senderId: { $ne: actorId },
          readAt: null,
          deletedAt: null,
        }),
      ),
    );

    return Promise.all(
      conversations.map(async (conversation, index) => ({
        ...(await this.serializeConversation(conversation, actor.sub)),
        unreadCount: unreadCounts[index] ?? 0,
      })),
    );
  }

  async openConversation(actor: AuthenticatedUser, dto: OpenConversationDto) {
    const actorUser = await this.getActiveUserOrThrow(actor.sub);
    const counterpartUser = await this.getActiveUserOrThrow(dto.counterpartId);

    await this.assertPairAllowed(actorUser, counterpartUser);
    const slots = this.resolveConversationSlots(actorUser, counterpartUser);

    let conversation = await this.conversationModel.findOne({
      deletedAt: null,
      $or: [
        {
          teacherId: slots.teacherId,
          studentId: slots.studentId,
        },
        {
          teacherId: slots.studentId,
          studentId: slots.teacherId,
        },
      ],
    });

    if (!conversation) {
      conversation = await this.conversationModel.create({
        teacherId: slots.teacherId,
        teacherRole: slots.teacherRole,
        studentId: slots.studentId,
        studentRole: slots.studentRole,
        createdBy: new Types.ObjectId(actor.sub),
        updatedBy: new Types.ObjectId(actor.sub),
        lastMessageAt: new Date(),
      });
    } else {
      conversation.teacherRole = conversation.teacherRole ?? slots.teacherRole;
      conversation.studentRole = conversation.studentRole ?? slots.studentRole;
      conversation.updatedBy = new Types.ObjectId(actor.sub);
      await conversation.save();
    }

    return this.serializeConversation(conversation, actor.sub);
  }

  async getMessages(conversationId: string, actor: AuthenticatedUser) {
    await this.assertConversationAccess(conversationId, actor);

    await this.messageModel.updateMany(
      {
        conversationId: new Types.ObjectId(conversationId),
        senderId: { $ne: new Types.ObjectId(actor.sub) },
        readAt: null,
        deletedAt: null,
      },
      {
        readAt: new Date(),
      },
    );

    return this.messageModel
      .find({
        conversationId: new Types.ObjectId(conversationId),
        deletedAt: null,
      })
      .sort({ createdAt: 1 })
      .lean();
  }

  async sendMessage(
    conversationId: string,
    actor: AuthenticatedUser,
    dto: SendSupportMessageDto,
    file?: Express.Multer.File,
  ) {
    const conversation = await this.assertConversationAccess(conversationId, actor);
    const sender = await this.getActiveUserOrThrow(actor.sub);
    const recipientId =
      conversation.teacherId.toString() === actor.sub
        ? conversation.studentId.toString()
        : conversation.teacherId.toString();
    const recipient = await this.getActiveUserOrThrow(recipientId);

    await this.assertPairAllowed(sender, recipient);

    const content = dto.content?.trim() ?? '';
    if (!content && !file) {
      throw new BadRequestException('Xabar yoki fayl yuborilishi kerak');
    }

    let attachment:
      | {
          attachmentFileId: Types.ObjectId;
          attachmentUrl: string;
          attachmentName: string;
          attachmentMimeType: string;
          attachmentSize: number;
          attachmentPreviewable: boolean;
        }
      | undefined;

    if (file) {
      const storedFile = await this.filesService.uploadFile(file, {
        folder: 'support-chat',
        uploadedBy: actor.sub,
        relatedType: 'support-chat',
        relatedId: conversation.id,
      });

      attachment = {
        attachmentFileId: storedFile._id as Types.ObjectId,
        attachmentUrl: storedFile.url,
        attachmentName: storedFile.originalName,
        attachmentMimeType: storedFile.mimeType,
        attachmentSize: storedFile.size,
        attachmentPreviewable: this.normalizePreviewable(storedFile.mimeType),
      };
    }

    const message = await this.messageModel.create({
      conversationId: conversation._id,
      senderId: new Types.ObjectId(actor.sub),
      senderRole: this.getPrimaryRole(actor),
      content,
      ...attachment,
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    conversation.lastMessageAt = new Date();
    conversation.lastMessagePreview = content
      ? content.slice(0, 200)
      : `Biriktirma: ${attachment?.attachmentName ?? 'fayl'}`;
    conversation.teacherRole = conversation.teacherRole ?? this.getPrimaryRole(sender);
    conversation.studentRole = conversation.studentRole ?? this.getPrimaryRole(recipient);
    conversation.updatedBy = new Types.ObjectId(actor.sub);
    await conversation.save();
    const senderName =
      sender && (sender.firstName || sender.lastName)
        ? `${sender.firstName ?? ''} ${sender.lastName ?? ''}`.trim()
        : this.getPrimaryRole(actor) === Role.Admin
          ? 'Admin'
          : this.getPrimaryRole(actor) === Role.Teacher
            ? "O'qituvchi"
            : 'Talaba';

    await this.notificationsService.createMany(
      {
        userIds: [recipientId],
        type: NotificationType.SupportMessage,
        title: `${senderName} sizga xabar yubordi`,
        message: content ? content.slice(0, 200) : `${attachment?.attachmentName ?? 'Fayl'} yuborildi`,
        data: {
          conversationId: conversation.id,
          senderId: actor.sub,
          senderRole: this.getPrimaryRole(actor),
        },
      },
      actor.sub,
    );

    return message;
  }
}
