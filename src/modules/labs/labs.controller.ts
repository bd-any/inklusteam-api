import { Body, Controller, Get, Param, Patch, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { createUploadInterceptorOptions } from '../../common/utils/multer.util';
import { LinkLabTestDto } from './dto/link-lab-test.dto';
import { ReviewLabSubmissionDto } from './dto/review-lab-submission.dto';
import { ReviewLabReportDto } from './dto/review-lab-report.dto';
import { SubmitLabReportDto } from './dto/submit-lab-report.dto';
import { SubmitVirtualLabDto } from './dto/submit-virtual-lab.dto';
import { UpdateVirtualLabDto } from './dto/update-virtual-lab.dto';
import { LabsService } from './labs.service';

@ApiTags('Labs')
@ApiBearerAuth()
@Controller('labs')
export class LabsController {
  constructor(private readonly labsService: LabsService) {}

  @Roles(Role.Student, Role.Teacher, Role.Admin)
  @Get()
  @ApiOperation({ summary: 'List virtual labs' })
  listVirtualLabs(@CurrentUser() user: AuthenticatedUser) {
    return this.labsService.listVirtualLabs(user);
  }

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

  @Roles(Role.Student)
  @Get('my/submissions')
  @ApiOperation({ summary: 'List current student virtual lab submissions' })
  myVirtualSubmissions(@CurrentUser() user: AuthenticatedUser) {
    return this.labsService.listOwnVirtualSubmissions(user.sub);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Get('submissions')
  @ApiOperation({ summary: 'List lab submissions for teacher review' })
  submissions(@Query('courseId') courseId?: string) {
    return this.labsService.listSubmissions(courseId);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Patch('submissions/:id/review')
  @ApiOperation({ summary: 'Teacher review for virtual lab submission' })
  reviewVirtualSubmission(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: ReviewLabSubmissionDto,
  ) {
    return this.labsService.reviewVirtualSubmission(id, dto, user);
  }

  @Roles(Role.Student)
  @Post(':slugOrId/submissions')
  @ApiOperation({ summary: 'Save or submit a virtual lab result' })
  submitVirtualLab(
    @CurrentUser() user: AuthenticatedUser,
    @Param('slugOrId') slugOrId: string,
    @Body() dto: SubmitVirtualLabDto,
  ) {
    return this.labsService.submitVirtualLab(slugOrId, dto, user);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Get(':slugOrId/submissions')
  @ApiOperation({ summary: 'List virtual lab submissions by lab' })
  virtualLabSubmissions(@Param('slugOrId') slugOrId: string) {
    return this.labsService.listVirtualLabSubmissions(slugOrId);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Patch(':slugOrId/link-test')
  @ApiOperation({ summary: 'Link virtual lab to an existing test' })
  linkTest(
    @CurrentUser() user: AuthenticatedUser,
    @Param('slugOrId') slugOrId: string,
    @Body() dto: LinkLabTestDto,
  ) {
    return this.labsService.linkTest(slugOrId, dto, user);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Patch(':slugOrId')
  @ApiOperation({ summary: 'Update virtual lab metadata' })
  updateVirtualLab(
    @CurrentUser() user: AuthenticatedUser,
    @Param('slugOrId') slugOrId: string,
    @Body() dto: UpdateVirtualLabDto,
  ) {
    return this.labsService.updateVirtualLab(slugOrId, dto, user);
  }

  @Roles(Role.Student, Role.Teacher, Role.Admin)
  @Get(':slugOrId')
  @ApiOperation({ summary: 'Get one virtual lab' })
  getVirtualLab(@CurrentUser() user: AuthenticatedUser, @Param('slugOrId') slugOrId: string) {
    return this.labsService.getVirtualLab(slugOrId, user);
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
