import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { CreateModerationItemDto } from './dto/create-moderation-item.dto';
import { ReviewModerationItemDto } from './dto/review-moderation-item.dto';
import { ModerationService } from './moderation.service';
import { ModerationStatus } from './schemas/moderation-item.schema';

@ApiTags('Moderation')
@ApiBearerAuth()
@Controller('moderation')
export class ModerationController {
  constructor(private readonly moderationService: ModerationService) {}

  @Roles(Role.Moderator, Role.Admin)
  @Get('queue')
  @ApiOperation({ summary: 'Comments/content moderation queue' })
  queue() {
    return this.moderationService.queue();
  }

  @Roles(Role.Moderator, Role.Admin)
  @Post('queue')
  @ApiOperation({ summary: 'Create moderation queue item' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateModerationItemDto) {
    return this.moderationService.create(dto, user.sub);
  }

  @Roles(Role.Moderator, Role.Admin)
  @Post(':id/approve')
  @ApiOperation({ summary: 'Approve moderated content' })
  approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: ReviewModerationItemDto,
  ) {
    return this.moderationService.review(id, ModerationStatus.Approved, dto, user.sub);
  }

  @Roles(Role.Moderator, Role.Admin)
  @Post(':id/reject')
  @ApiOperation({ summary: 'Reject moderated content' })
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: ReviewModerationItemDto,
  ) {
    return this.moderationService.review(id, ModerationStatus.Rejected, dto, user.sub);
  }
}
