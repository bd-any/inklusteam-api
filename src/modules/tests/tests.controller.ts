import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { CreateCourseTestDto } from './dto/create-course-test.dto';
import { SaveTestAnswerDto } from './dto/save-test-answer.dto';
import { SubmitDiagnosticDto } from './dto/submit-diagnostic.dto';
import { TestQuestionDto } from './dto/test-question.dto';
import { UpdateCourseTestDto } from './dto/update-course-test.dto';
import { TestsService } from './tests.service';

@ApiTags('Tests')
@ApiBearerAuth()
@Controller('tests')
export class TestsController {
  constructor(private readonly testsService: TestsService) {}

  @Get()
  @ApiOperation({ summary: 'List tests visible to current user' })
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('courseId') courseId?: string,
    @Query('moduleId') moduleId?: string,
    @Query('labId') labId?: string,
  ) {
    return this.testsService.list(user, courseId, moduleId, labId);
  }

  @Roles(Role.Student)
  @Post(':id/start')
  @ApiOperation({ summary: 'Start test attempt' })
  startAttempt(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.testsService.startAttempt(id, user);
  }

  @Roles(Role.Student)
  @Post('attempts/:attemptId/answer')
  @ApiOperation({ summary: 'Save answer in active test attempt' })
  saveAnswer(
    @Param('attemptId', MongooseObjectIdPipe) attemptId: string,
    @Body() dto: SaveTestAnswerDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.testsService.saveAnswer(attemptId, dto, user);
  }

  @Roles(Role.Student)
  @Post('attempts/:attemptId/finish')
  @ApiOperation({ summary: 'Finish test attempt and calculate result' })
  finishAttempt(
    @Param('attemptId', MongooseObjectIdPipe) attemptId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.testsService.finishAttempt(attemptId, user);
  }

  @Roles(Role.Student)
  @Get('attempts/:attemptId')
  @ApiOperation({ summary: 'Get current student test attempt result' })
  getAttempt(
    @Param('attemptId', MongooseObjectIdPipe) attemptId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.testsService.getAttempt(attemptId, user);
  }

  @Roles(Role.Student)
  @Get('diagnostics/entry')
  @ApiOperation({ summary: 'Entry physics diagnostic test' })
  entryDiagnostic() {
    return this.testsService.getEntryDiagnostic();
  }

  @Roles(Role.Student)
  @Post('diagnostics/entry')
  @ApiOperation({ summary: 'Submit entry physics diagnostic test and return weak topics' })
  submitEntryDiagnostic(
    @Body() dto: SubmitDiagnosticDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.testsService.submitEntryDiagnostic(dto, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get test details' })
  getOne(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.testsService.getOne(id, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post()
  @ApiOperation({ summary: 'Create test' })
  create(@Body() dto: CreateCourseTestDto, @CurrentUser() user: AuthenticatedUser) {
    return this.testsService.create(dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Patch(':id')
  @ApiOperation({ summary: 'Update test' })
  update(
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: UpdateCourseTestDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.testsService.update(id, dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete test' })
  remove(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.testsService.remove(id, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post(':id/questions')
  @ApiOperation({ summary: 'Add question to test' })
  addQuestion(
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: TestQuestionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.testsService.addQuestion(id, dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Patch(':id/questions/:questionId')
  @ApiOperation({ summary: 'Update test question' })
  updateQuestion(
    @Param('id', MongooseObjectIdPipe) id: string,
    @Param('questionId', MongooseObjectIdPipe) questionId: string,
    @Body() dto: TestQuestionDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.testsService.updateQuestion(id, questionId, dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Delete(':id/questions/:questionId')
  @ApiOperation({ summary: 'Delete test question' })
  removeQuestion(
    @Param('id', MongooseObjectIdPipe) id: string,
    @Param('questionId', MongooseObjectIdPipe) questionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.testsService.removeQuestion(id, questionId, user);
  }
}
