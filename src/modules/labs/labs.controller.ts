import { Body, Controller, Get, Param, Patch, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { createUploadInterceptorOptions } from '../../common/utils/multer.util';
import { ReviewLabReportDto } from './dto/review-lab-report.dto';
import { SubmitLabReportDto } from './dto/submit-lab-report.dto';
import { LabsService } from './labs.service';

@ApiTags('Labs')
@ApiBearerAuth()
@Controller('labs')
export class LabsController {
  constructor(private readonly labsService: LabsService) {}

  @Roles(Role.Student)
  @Post('reports')
  @UseInterceptors(FileInterceptor('file', createUploadInterceptorOptions()))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Submit virtual physics lab report' })
  submit(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SubmitLabReportDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.labsService.submit(dto, user, file);
  }

  @Roles(Role.Student)
  @Get('my')
  @ApiOperation({ summary: 'List current student lab reports' })
  mine(@CurrentUser() user: AuthenticatedUser) {
    return this.labsService.listMine(user.sub);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Get('submissions')
  @ApiOperation({ summary: 'List lab submissions for teacher review' })
  submissions(@Query('courseId') courseId?: string) {
    return this.labsService.listSubmissions(courseId);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Patch('reports/:id/review')
  @ApiOperation({ summary: 'Teacher review for lab report' })
  review(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: ReviewLabReportDto,
  ) {
    return this.labsService.review(id, dto, user);
  }

  @Roles(Role.Student, Role.Teacher, Role.Admin)
  @Post('reports/:id/ai-precheck')
  @ApiOperation({ summary: 'Rule-based lab report precheck placeholder' })
  precheck(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
  ) {
    return this.labsService.precheck(id, user);
  }
}
