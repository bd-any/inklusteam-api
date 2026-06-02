import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuditService } from '../audit/audit.service';
import { AiService } from '../ai/ai.service';
import { TeacherGenerationType } from '../ai/dto/teacher-generate.dto';
import { CoursesService } from '../courses/courses.service';
import { CreateScenarioChoiceDto } from './dto/create-scenario-choice.dto';
import { CreateScenarioDto } from './dto/create-scenario.dto';
import { CreateScenarioNodeDto } from './dto/create-scenario-node.dto';
import { ScenarioAiDraftDto } from './dto/scenario-ai-draft.dto';
import {
  ScenarioChoice,
  ScenarioChoiceDocument,
} from './schemas/scenario-choice.schema';
import {
  ScenarioDecisionLog,
  ScenarioDecisionLogDocument,
} from './schemas/scenario-decision-log.schema';
import { ScenarioNode, ScenarioNodeDocument, ScenarioNodeType } from './schemas/scenario-node.schema';
import { ScenarioRun, ScenarioRunDocument } from './schemas/scenario-run.schema';
import { Scenario, ScenarioDocument } from './schemas/scenario.schema';

@Injectable()
export class ScenariosService {
  constructor(
    @InjectModel(Scenario.name)
    private readonly scenarioModel: Model<ScenarioDocument>,
    @InjectModel(ScenarioNode.name)
    private readonly nodeModel: Model<ScenarioNodeDocument>,
    @InjectModel(ScenarioChoice.name)
    private readonly choiceModel: Model<ScenarioChoiceDocument>,
    @InjectModel(ScenarioRun.name)
    private readonly runModel: Model<ScenarioRunDocument>,
    @InjectModel(ScenarioDecisionLog.name)
    private readonly decisionLogModel: Model<ScenarioDecisionLogDocument>,
    private readonly aiService: AiService,
    private readonly auditService: AuditService,
    private readonly coursesService: CoursesService,
  ) {}

  async createScenario(dto: CreateScenarioDto, actor: AuthenticatedUser) {
    if (dto.courseId) {
      await this.coursesService.assertTeacherCourseAccess(dto.courseId, actor);
    }

    return this.scenarioModel.create({
      ...dto,
      courseId: dto.courseId ? new Types.ObjectId(dto.courseId) : undefined,
      lessonId: dto.lessonId ? new Types.ObjectId(dto.lessonId) : undefined,
      tags: dto.tags ?? [],
      passingScore: dto.passingScore ?? 0,
      aiGenerated: dto.aiGenerated ?? false,
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });
  }

  async list(actor: AuthenticatedUser) {
    const filter: Record<string, unknown> = {
      deletedAt: null,
    };

    if (actor.roles.includes(Role.Student)) {
      filter.isPublished = true;
    }

    return this.scenarioModel.find(filter).sort({ createdAt: -1 }).lean();
  }

  async createNode(scenarioId: string, dto: CreateScenarioNodeDto, actor: AuthenticatedUser) {
    const scenario = await this.scenarioModel.findById(scenarioId);

    if (!scenario) {
      throw new NotFoundException('Scenario not found');
    }

    if (scenario.courseId) {
      await this.coursesService.assertTeacherCourseAccess(scenario.courseId.toString(), actor);
    }

    const node = await this.nodeModel.create({
      scenarioId: new Types.ObjectId(scenarioId),
      ...dto,
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    if (!scenario.initialNodeId || dto.nodeType === ScenarioNodeType.Start) {
      scenario.initialNodeId = node._id as Types.ObjectId;
      scenario.updatedBy = new Types.ObjectId(actor.sub);
      await scenario.save();
    }

    return node;
  }

  async createChoice(scenarioId: string, dto: CreateScenarioChoiceDto, actor: AuthenticatedUser) {
    const scenario = await this.scenarioModel.findById(scenarioId);

    if (!scenario) {
      throw new NotFoundException('Scenario not found');
    }

    if (scenario.courseId) {
      await this.coursesService.assertTeacherCourseAccess(scenario.courseId.toString(), actor);
    }

    const choice = await this.choiceModel.create({
      scenarioId: new Types.ObjectId(scenarioId),
      nodeId: new Types.ObjectId(dto.nodeId),
      label: dto.label,
      description: dto.description,
      nextNodeId: dto.nextNodeId ? new Types.ObjectId(dto.nextNodeId) : undefined,
      scoreDelta: dto.scoreDelta ?? 0,
      recommendation: dto.recommendation,
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    return choice;
  }

  async publishScenario(scenarioId: string, actor: AuthenticatedUser) {
    const scenario = await this.scenarioModel.findById(scenarioId);

    if (!scenario) {
      throw new NotFoundException('Scenario not found');
    }

    if (scenario.courseId) {
      await this.coursesService.assertTeacherCourseAccess(scenario.courseId.toString(), actor);
    }

    if (!scenario.initialNodeId) {
      const firstNode = await this.nodeModel
        .findOne({ scenarioId })
        .sort({ order: 1 });
      scenario.initialNodeId = firstNode?._id as Types.ObjectId | undefined;
    }

    scenario.isPublished = true;
    scenario.updatedBy = new Types.ObjectId(actor.sub);
    await scenario.save();

    return scenario;
  }

  async generateDraft(actor: AuthenticatedUser, dto: ScenarioAiDraftDto) {
    return this.aiService.teacherGenerate(actor, {
      type: TeacherGenerationType.ScenarioDraft,
      sourceText: dto.sourceText,
      title: dto.title,
      additionalInstructions: dto.additionalInstructions,
      language: 'uz',
      courseId: dto.courseId,
    });
  }

  async startRun(scenarioId: string, actor: AuthenticatedUser) {
    const scenario = await this.scenarioModel.findById(scenarioId);

    if (!scenario || !scenario.isPublished) {
      throw new NotFoundException('Published scenario not found');
    }

    let initialNodeId = scenario.initialNodeId;

    if (!initialNodeId) {
      const firstNode = await this.nodeModel.findOne({ scenarioId }).sort({ order: 1 });
      initialNodeId = firstNode?._id as Types.ObjectId | undefined;
    }

    const run = await this.runModel.create({
      scenarioId: new Types.ObjectId(scenarioId),
      studentId: new Types.ObjectId(actor.sub),
      currentNodeId: initialNodeId,
      pathNodeIds: initialNodeId ? [initialNodeId] : [],
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    return run;
  }

  private buildFeedback(score: number, passingScore: number, recommendations: string[]): string {
    if (score >= passingScore) {
      return [
        'Ssenariy muvaffaqiyatli yakunlandi.',
        recommendations.length
          ? `Kuchli tanlovlar: ${recommendations.join('; ')}`
          : 'Qarorlar ketma-ketligi yaxshi bo‘ldi.',
      ].join(' ');
    }

    return [
      'Ssenariy yakunlandi, lekin risk nuqtalari mavjud.',
      recommendations.length
        ? `Tavsiya: ${recommendations.join('; ')}`
        : 'Qarorlarni qayta ko‘rib chiqish tavsiya etiladi.',
    ].join(' ');
  }

  async choose(runId: string, choiceId: string, actor: AuthenticatedUser) {
    const run = await this.runModel.findById(runId);

    if (!run) {
      throw new NotFoundException('Scenario run not found');
    }

    if (run.studentId.toString() !== actor.sub) {
      throw new ForbiddenException('You cannot modify this scenario run');
    }

    const choice = await this.choiceModel.findById(choiceId);

    if (!choice) {
      throw new NotFoundException('Scenario choice not found');
    }

    run.score += choice.scoreDelta;
    run.pathChoiceIds.push(choice._id as Types.ObjectId);
    if (choice.nextNodeId) {
      run.currentNodeId = choice.nextNodeId;
      run.pathNodeIds.push(choice.nextNodeId);
    } else {
      run.currentNodeId = undefined;
    }

    const currentNode = choice.nextNodeId
      ? await this.nodeModel.findById(choice.nextNodeId)
      : null;
    const scenario = await this.scenarioModel.findById(run.scenarioId);

    await this.decisionLogModel.create({
      runId: run._id,
      scenarioId: run.scenarioId,
      nodeId: choice.nodeId,
      choiceId: choice._id,
      scoreAfterDecision: run.score,
      createdBy: new Types.ObjectId(actor.sub),
      updatedBy: new Types.ObjectId(actor.sub),
    });

    if (!currentNode || currentNode.nodeType === ScenarioNodeType.End) {
      run.status = 'completed';
      run.completedAt = new Date();
      run.finalFeedback = this.buildFeedback(
        run.score,
        scenario?.passingScore ?? 0,
        choice.recommendation ? [choice.recommendation] : [],
      );
      run.recommendations = choice.recommendation ? [choice.recommendation] : [];
    }

    run.updatedBy = new Types.ObjectId(actor.sub);
    await run.save();

    return run;
  }

  async getRun(runId: string, actor: AuthenticatedUser): Promise<Record<string, unknown>> {
    const run = await this.runModel.findById(runId).lean();

    if (!run) {
      throw new NotFoundException('Scenario run not found');
    }

    if (
      actor.roles.includes(Role.Student) &&
      run.studentId.toString() !== actor.sub
    ) {
      throw new ForbiddenException('Access denied');
    }

    const logs = await this.decisionLogModel.find({ runId }).sort({ createdAt: 1 }).lean();
    return {
      ...run,
      logs,
    };
  }
}
