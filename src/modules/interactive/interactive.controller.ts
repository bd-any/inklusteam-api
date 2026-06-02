import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { createUploadInterceptorOptions } from '../../common/utils/multer.util';
import { CompleteAttemptDto } from './dto/complete-attempt.dto';
import { LogInteractionDto } from './dto/log-interaction.dto';
import { UploadPackageDto } from './dto/upload-package.dto';
import { InteractiveService } from './interactive.service';

@ApiTags('Interactive Packages')
@ApiBearerAuth()
@Controller('interactive')
export class InteractiveController {
  constructor(private readonly interactiveService: InteractiveService) {}

  @Roles(Role.Admin, Role.Teacher)
  @Post('packages/upload')
  @UseInterceptors(FileInterceptor('file', createUploadInterceptorOptions()))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload H5P/SCORM/generic package record' })
  uploadPackage(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadPackageDto,
  ) {
    return this.interactiveService.uploadPackage(file, dto, user);
  }

  @Get('packages')
  @ApiOperation({ summary: 'List interactive packages by lesson or module' })
  listPackages(@Query('lessonId') lessonId?: string, @Query('moduleId') moduleId?: string) {
    return this.interactiveService.listPackages(lessonId, moduleId);
  }

  @Roles(Role.Student)
  @Post('packages/:packageId/attempts/start')
  @ApiOperation({ summary: 'Start interactive attempt' })
  startAttempt(
    @CurrentUser() user: AuthenticatedUser,
    @Param('packageId', MongooseObjectIdPipe) packageId: string,
  ) {
    return this.interactiveService.startAttempt(packageId, user);
  }

  @Roles(Role.Student)
  @Post('attempts/:attemptId/log')
  @ApiOperation({ summary: 'Append interaction log entry' })
  logInteraction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('attemptId', MongooseObjectIdPipe) attemptId: string,
    @Body() dto: LogInteractionDto,
  ) {
    return this.interactiveService.logInteraction(attemptId, dto, user);
  }

  @Roles(Role.Student)
  @Post('attempts/:attemptId/complete')
  @ApiOperation({ summary: 'Complete interactive attempt and save result' })
  completeAttempt(
    @CurrentUser() user: AuthenticatedUser,
    @Param('attemptId', MongooseObjectIdPipe) attemptId: string,
    @Body() dto: CompleteAttemptDto,
  ) {
    return this.interactiveService.completeAttempt(attemptId, dto, user);
  }
}
