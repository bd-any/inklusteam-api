import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { CoursesService } from './courses.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { CreateCourseModuleDto } from './dto/create-course-module.dto';
import { CreateLessonDto } from './dto/create-lesson.dto';
import { CreateMicroLessonDto } from './dto/create-micro-lesson.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { UpdateCourseModuleDto } from './dto/update-course-module.dto';
import { UpdateLessonDto } from './dto/update-lesson.dto';
import { UpdateProgressDto } from './dto/update-progress.dto';

@ApiTags('Courses')
@ApiBearerAuth()
@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Roles(Role.Student)
  @Get('student/lessons')
  @ApiOperation({ summary: 'List lessons available to the current student through group assignments' })
  studentLessons(@CurrentUser() user: AuthenticatedUser) {
    return this.coursesService.getStudentAssignedLessons(user.sub);
  }

  @Get('lessons/:id')
  @ApiOperation({ summary: 'Lesson details with access checks for the current actor' })
  getLesson(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.coursesService.getLessonById(id, user);
  }

  @Get()
  @ApiOperation({ summary: 'List courses' })
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: PaginationQueryDto) {
    return this.coursesService.listCourses(query, user);
  }

  @Public()
  @Get('catalog')
  @ApiOperation({ summary: 'Public astronomy course catalog' })
  publicCatalog(@Query() query: PaginationQueryDto) {
    return this.coursesService.listPublicCourses(query);
  }

  @Roles(Role.Student)
  @Get('my/enrollments')
  @ApiOperation({ summary: 'Current student enrolled courses' })
  myEnrollments(@CurrentUser() user: AuthenticatedUser): Promise<Array<Record<string, unknown>>> {
    return this.coursesService.getMyEnrolledCourses(user.sub);
  }

  @Public()
  @Get('catalog/:slugOrId')
  @ApiOperation({ summary: 'Public course details by slug or id' })
  publicCourse(@Param('slugOrId') slugOrId: string) {
    return this.coursesService.getPublicCourseBySlugOrId(slugOrId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Course details with hierarchy' })
  getOne(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    return this.coursesService.getCourseById(id, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post()
  @ApiOperation({ summary: 'Create course' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCourseDto) {
    return this.coursesService.createCourse(dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Patch(':id')
  @ApiOperation({ summary: 'Update course' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: UpdateCourseDto,
  ) {
    return this.coursesService.updateCourse(id, dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post(':id/publish')
  @ApiOperation({ summary: 'Publish course' })
  publish(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
  ) {
    return this.coursesService.publishCourse(id, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post(':id/archive')
  @ApiOperation({ summary: 'Archive course' })
  archive(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
  ) {
    return this.coursesService.archiveCourse(id, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete course (soft delete)' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
  ) {
    return this.coursesService.archiveCourse(id, user);
  }

  @Roles(Role.Student)
  @Post(':id/enroll')
  @ApiOperation({ summary: 'Enroll current student in a published astronomy course' })
  enroll(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
  ) {
    return this.coursesService.enrollCourse(id, user.sub);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Get(':courseId/topics')
  @ApiOperation({ summary: 'List course topics' })
  listTopics(
    @Param('courseId', MongooseObjectIdPipe) courseId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.coursesService.listTopics(courseId, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post('topics')
  @ApiOperation({ summary: 'Create topic' })
  createModule(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCourseModuleDto) {
    return this.coursesService.createModule(dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Patch('topics/:id')
  @ApiOperation({ summary: 'Update topic' })
  updateModule(
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: UpdateCourseModuleDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.coursesService.updateModule(id, dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Delete('topics/:id')
  @ApiOperation({ summary: 'Delete topic' })
  removeModule(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.coursesService.removeModule(id, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post('lessons')
  @ApiOperation({ summary: 'Create lesson' })
  createLesson(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateLessonDto) {
    return this.coursesService.createLesson(dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Patch('lessons/:id')
  @ApiOperation({ summary: 'Update lesson' })
  updateLesson(
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: UpdateLessonDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.coursesService.updateLesson(id, dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Delete('lessons/:id')
  @ApiOperation({ summary: 'Delete lesson' })
  removeLesson(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.coursesService.removeLesson(id, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Get('lessons/:id/statistics')
  @ApiOperation({ summary: 'Lesson statistics' })
  lessonStatistics(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.coursesService.getLessonStatistics(id, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post('micro-lessons')
  @ApiOperation({ summary: 'Create micro-lesson' })
  createMicroLesson(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateMicroLessonDto,
  ) {
    return this.coursesService.createMicroLesson(dto, user);
  }

  @Roles(Role.Student)
  @Post('progress')
  @ApiOperation({ summary: 'Update lesson or micro-lesson progress' })
  updateProgress(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProgressDto) {
    return this.coursesService.updateProgress(user.sub, dto);
  }

  @Roles(Role.Student)
  @Get(':courseId/recommended-next')
  @ApiOperation({ summary: 'Recommended next learning item for student' })
  recommendedNext(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', MongooseObjectIdPipe) courseId: string,
  ) {
    return this.coursesService.getRecommendedNext(courseId, user.sub);
  }
}
