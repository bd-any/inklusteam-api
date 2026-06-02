import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FilesModule } from '../files/files.module';
import { GroupsModule } from '../groups/groups.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { User, UserSchema } from '../users/schemas/user.schema';
import { SupportChatController } from './support-chat.controller';
import { SupportChatService } from './support-chat.service';
import {
  SupportConversation,
  SupportConversationSchema,
} from './schemas/support-conversation.schema';
import { SupportMessage, SupportMessageSchema } from './schemas/support-message.schema';

@Module({
  imports: [
    FilesModule,
    GroupsModule,
    NotificationsModule,
    MongooseModule.forFeature([
      { name: SupportConversation.name, schema: SupportConversationSchema },
      { name: SupportMessage.name, schema: SupportMessageSchema },
      { name: User.name, schema: UserSchema },
    ]),
  ],
  controllers: [SupportChatController],
  providers: [SupportChatService],
})
export class SupportChatModule {}
