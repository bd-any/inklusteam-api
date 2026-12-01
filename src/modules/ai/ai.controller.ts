import { Body, Controller, Get, Param, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { AiService } from './ai.service';
import { CreateAiCourseDto } from './dto/create-ai-course.dto';
import { CreateChatDto } from './dto/create-chat.dto';
import { GenerateAiTestDto } from './dto/generate-ai-test.dto';
import { GenerateCoursePlanDto } from './dto/generate-course-plan.dto';
import { GenerateCourseTopicContentDto } from './dto/generate-course-topic-content.dto';
import { SendChatMessageDto } from './dto/send-chat-message.dto';
import { StudentChatDto } from './dto/student-chat.dto';
import { TeacherQuizDto } from './dto/teacher-quiz.dto';
import { TeacherSummaryDto } from './dto/teacher-summary.dto';
import { TeacherContentDto } from './dto/teacher-content.dto';
import { AiSettingsTestDto } from './dto/ai-settings-test.dto';
import { TeacherGenerateDto } from './dto/teacher-generate.dto';

function clientSignal(response: Response) {
  const abort = new AbortController();
  response.once('close', () => abort.abort());
  return abort.signal;
}

@ApiTags('AI')
@ApiBearerAuth()
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Roles(Role.Teacher, Role.Admin)
  @Get('settings')
  @ApiOperation({ summary: 'View current AI provider configuration' })
  settings() {
    return this.aiService.getSettingsOverview();
  }

  @Roles(Role.Teacher, Role.Admin)
  @Get('health')
  @ApiOperation({ summary: 'Safe AI provider health summary' })
  health() {
    return this.aiService.getHealth();
  }

  @Roles(Role.Admin)
  @Post('settings/test')
  @Throttle({ ai: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Test current AI provider connection' })
  testSettings(@Body() dto: AiSettingsTestDto) {
    return this.aiService.testSettings(dto.prompt);
  }

  @Roles(Role.Teacher, Role.Admin, Role.Student)
  @Post('chat')
  @Throttle({ ai: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Teacher/admin AI helper chat' })
  chat(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: StudentChatDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.aiService.chat(user, dto, clientSignal(response));
  }

  @Roles(Role.Teacher, Role.Admin, Role.Student)
  @Post('chats')
  @Throttle({ ai: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Create AI helper chat session' })
  createChat(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateChatDto) {
    return this.aiService.createChat(user, dto);
  }

  @Roles(Role.Teacher, Role.Admin, Role.Student)
  @Get('chats')
  @ApiOperation({ summary: 'List AI helper chat sessions' })
  listChats(@CurrentUser() user: AuthenticatedUser) {
    return this.aiService.listChats(user);
  }

  @Roles(Role.Student)
  @Get('usage')
  @ApiOperation({ summary: 'Get the current student AI chat allowance' })
  getUsage(@CurrentUser() user: AuthenticatedUser) {
    return this.aiService.getStudentUsage(user);
  }

  @Roles(Role.Teacher, Role.Admin, Role.Student)
  @Get('chats/:id/messages')
  @ApiOperation({ summary: 'Get AI chat message history' })
  getMessages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
  ) {
    return this.aiService.getMessages(id, user);
  }

  @Roles(Role.Teacher, Role.Admin, Role.Student)
  @Post('chats/:id/messages')
  @Throttle({ ai: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Send message to AI helper chat' })
  sendMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: SendChatMessageDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.aiService.sendMessage(id, user, dto, clientSignal(response));
  }

  @Roles(Role.Teacher, Role.Admin)
  @Post('generate')
  @Throttle({ ai: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Unified teacher/admin AI generation endpoint' })
  generate(@CurrentUser() user: AuthenticatedUser, @Body() dto: TeacherGenerateDto) {
    return this.aiService.teacherGenerate(user, dto);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Post('teacher/courses/plan')
  @Throttle({ ai: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Generate AI course topic plan preview' })
  generateCoursePlan(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateCoursePlanDto,
  ): Promise<Record<string, unknown>> {
    return this.aiService.generateTeacherCoursePlan(user, dto);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Post('teacher/courses/topics/generate')
  @Throttle({ ai: { limit: 12, ttl: 60_000 } })
  @ApiOperation({ summary: 'Generate AI content for a single selected course topic' })
  generateCourseTopicContent(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: GenerateCourseTopicContentDto,
  ): Promise<Record<string, unknown>> {
    return this.aiService.generateTeacherCourseTopicContent(user, dto);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Post('teacher/courses/create')
  @Throttle({ ai: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Save generated AI course, topics, lessons, and tests' })
  createTeacherCourse(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateAiCourseDto,
  ): Promise<Record<string, unknown>> {
    return this.aiService.createTeacherCourse(user, dto);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Post('teacher/tests/generate')
  @Throttle({ ai: { limit: 12, ttl: 60_000 } })
  @ApiOperation({ summary: 'Generate structured AI test draft' })
  generateTeacherTest(@CurrentUser() user: AuthenticatedUser, @Body() dto: GenerateAiTestDto) {
    return this.aiService.generateTeacherTest(user, dto);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Post('teacher/content')
  @Throttle({ ai: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Generate lesson or topic content with configured AI provider' })
  teacherContent(@CurrentUser() user: AuthenticatedUser, @Body() dto: TeacherContentDto) {
    return this.aiService.generateTeacherContent(user, dto);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Post('teacher/summary')
  @Throttle({ ai: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Generate lesson summary with configured AI provider' })
  teacherSummary(@CurrentUser() user: AuthenticatedUser, @Body() dto: TeacherSummaryDto) {
    return this.aiService.generateTeacherSummary(user, dto);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Post('teacher/quiz')
  @Throttle({ ai: { limit: 15, ttl: 60_000 } })
  @ApiOperation({ summary: 'Generate quiz draft with configured AI provider' })
  teacherQuiz(@CurrentUser() user: AuthenticatedUser, @Body() dto: TeacherQuizDto) {
    return this.aiService.generateTeacherQuiz(user, dto);
  }
}
