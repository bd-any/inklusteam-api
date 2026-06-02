import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AiModule } from '../ai/ai.module';
import { AuditModule } from '../audit/audit.module';
import { CoursesModule } from '../courses/courses.module';
import { ScenariosController } from './scenarios.controller';
import { ScenariosService } from './scenarios.service';
import {
  ScenarioChoice,
  ScenarioChoiceSchema,
} from './schemas/scenario-choice.schema';
import {
  ScenarioDecisionLog,
  ScenarioDecisionLogSchema,
} from './schemas/scenario-decision-log.schema';
import { ScenarioNode, ScenarioNodeSchema } from './schemas/scenario-node.schema';
import { ScenarioRun, ScenarioRunSchema } from './schemas/scenario-run.schema';
import { Scenario, ScenarioSchema } from './schemas/scenario.schema';

@Module({
  imports: [
    AiModule,
    AuditModule,
    CoursesModule,
    MongooseModule.forFeature([
      { name: Scenario.name, schema: ScenarioSchema },
      { name: ScenarioNode.name, schema: ScenarioNodeSchema },
      { name: ScenarioChoice.name, schema: ScenarioChoiceSchema },
      { name: ScenarioRun.name, schema: ScenarioRunSchema },
      { name: ScenarioDecisionLog.name, schema: ScenarioDecisionLogSchema },
    ]),
  ],
  controllers: [ScenariosController],
  providers: [ScenariosService],
})
export class ScenariosModule {}
