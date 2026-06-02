import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { AssignmentsService } from './assignments.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { ReviewSubmissionDto } from './dto/review-submission.dto';
import { SubmitAssignmentDto } from './dto/submit-assignment.dto';

@ApiTags('Assignments')
@ApiBearerAuth()
@Controller('assignments')
export class AssignmentsController {
  constructor(private readonly assignmentsService: AssignmentsService) {}

  @Roles(Role.Admin, Role.Teacher)
  @Post()
  @ApiOperation({ summary: 'Create assignment or project task' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateAssignmentDto) {
    return this.assignmentsService.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'List assignments for current role' })
  list(@CurrentUser() user: AuthenticatedUser, @Query('courseId') courseId?: string) {
    return this.assignmentsService.list(user, courseId);
  }

  @Roles(Role.Student)
  @Post(':assignmentId/submissions')
  @ApiOperation({ summary: 'Create or update student submission' })
  submit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assignmentId', MongooseObjectIdPipe) assignmentId: string,
    @Body() dto: SubmitAssignmentDto,
  ) {
    return this.assignmentsService.submit(assignmentId, dto, user);
  }

  @Get(':assignmentId/submissions')
  @ApiOperation({ summary: 'List submissions for assignment' })
  listSubmissions(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assignmentId', MongooseObjectIdPipe) assignmentId: string,
  ) {
    return this.assignmentsService.listSubmissions(assignmentId, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post('submissions/:submissionId/review')
  @ApiOperation({ summary: 'Review or return submission' })
  review(
    @CurrentUser() user: AuthenticatedUser,
    @Param('submissionId', MongooseObjectIdPipe) submissionId: string,
    @Body() dto: ReviewSubmissionDto,
  ) {
    return this.assignmentsService.review(submissionId, dto, user);
  }
}
