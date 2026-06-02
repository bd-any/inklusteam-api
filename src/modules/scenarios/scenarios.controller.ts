import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { CreateScenarioChoiceDto } from './dto/create-scenario-choice.dto';
import { CreateScenarioDto } from './dto/create-scenario.dto';
import { CreateScenarioNodeDto } from './dto/create-scenario-node.dto';
import { ScenarioAiDraftDto } from './dto/scenario-ai-draft.dto';
import { ScenariosService } from './scenarios.service';

@ApiTags('Scenarios')
@ApiBearerAuth()
@Controller('scenarios')
export class ScenariosController {
  constructor(private readonly scenariosService: ScenariosService) {}

  @Get()
  @ApiOperation({ summary: 'List scenarios' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.scenariosService.list(user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post()
  @ApiOperation({ summary: 'Create scenario' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateScenarioDto) {
    return this.scenariosService.createScenario(dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post('ai-draft')
  @ApiOperation({ summary: 'Generate scenario draft with configured AI provider' })
  generateDraft(@CurrentUser() user: AuthenticatedUser, @Body() dto: ScenarioAiDraftDto) {
    return this.scenariosService.generateDraft(user, dto);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post(':scenarioId/nodes')
  @ApiOperation({ summary: 'Create scenario node' })
  createNode(
    @CurrentUser() user: AuthenticatedUser,
    @Param('scenarioId', MongooseObjectIdPipe) scenarioId: string,
    @Body() dto: CreateScenarioNodeDto,
  ) {
    return this.scenariosService.createNode(scenarioId, dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post(':scenarioId/choices')
  @ApiOperation({ summary: 'Create scenario choice' })
  createChoice(
    @CurrentUser() user: AuthenticatedUser,
    @Param('scenarioId', MongooseObjectIdPipe) scenarioId: string,
    @Body() dto: CreateScenarioChoiceDto,
  ) {
    return this.scenariosService.createChoice(scenarioId, dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post(':scenarioId/publish')
  @ApiOperation({ summary: 'Publish scenario' })
  publish(
    @CurrentUser() user: AuthenticatedUser,
    @Param('scenarioId', MongooseObjectIdPipe) scenarioId: string,
  ) {
    return this.scenariosService.publishScenario(scenarioId, user);
  }

  @Roles(Role.Student)
  @Post(':scenarioId/runs/start')
  @ApiOperation({ summary: 'Start scenario run' })
  startRun(
    @CurrentUser() user: AuthenticatedUser,
    @Param('scenarioId', MongooseObjectIdPipe) scenarioId: string,
  ) {
    return this.scenariosService.startRun(scenarioId, user);
  }

  @Roles(Role.Student)
  @Post('runs/:runId/choices/:choiceId')
  @ApiOperation({ summary: 'Choose scenario branch' })
  choose(
    @CurrentUser() user: AuthenticatedUser,
    @Param('runId', MongooseObjectIdPipe) runId: string,
    @Param('choiceId', MongooseObjectIdPipe) choiceId: string,
  ) {
    return this.scenariosService.choose(runId, choiceId, user);
  }

  @Get('runs/:runId')
  @ApiOperation({ summary: 'Get scenario run details' })
  getRun(
    @CurrentUser() user: AuthenticatedUser,
    @Param('runId', MongooseObjectIdPipe) runId: string,
  ): Promise<Record<string, unknown>> {
    return this.scenariosService.getRun(runId, user);
  }
}
