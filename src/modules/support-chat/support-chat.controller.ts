import { Body, Controller, Get, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { createUploadInterceptorOptions } from '../../common/utils/multer.util';
import { OpenConversationDto } from './dto/open-conversation.dto';
import { SendSupportMessageDto } from './dto/send-support-message.dto';
import { SupportChatService } from './support-chat.service';

@ApiTags('Support Chat')
@ApiBearerAuth()
@Roles(Role.Admin, Role.Teacher, Role.Student)
@Controller('support-chat')
export class SupportChatController {
  constructor(private readonly supportChatService: SupportChatService) {}

  @Get('contacts')
  @ApiOperation({ summary: 'List chat contacts linked through groups' })
  contacts(@CurrentUser() user: AuthenticatedUser) {
    return this.supportChatService.listContacts(user);
  }

  @Get('conversations')
  @ApiOperation({ summary: 'List support chat conversations' })
  conversations(@CurrentUser() user: AuthenticatedUser): Promise<Array<Record<string, unknown>>> {
    return this.supportChatService.listConversations(user);
  }

  @Post('conversations')
  @ApiOperation({ summary: 'Open or create support chat conversation' })
  openConversation(@CurrentUser() user: AuthenticatedUser, @Body() dto: OpenConversationDto) {
    return this.supportChatService.openConversation(user, dto);
  }

  @Get('conversations/:id/messages')
  @ApiOperation({ summary: 'Get support chat messages' })
  messages(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.supportChatService.getMessages(id, user);
  }

  @Post('conversations/:id/messages')
  @UseInterceptors(FileInterceptor('file', createUploadInterceptorOptions()))
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiOperation({ summary: 'Send support chat message' })
  sendMessage(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SendSupportMessageDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.supportChatService.sendMessage(id, user, dto, file);
  }
}
