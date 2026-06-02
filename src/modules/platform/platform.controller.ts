import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { PlatformService } from './platform.service';

@Public()
@ApiTags('InkluSteam Platform')
@Controller('platform')
export class PlatformController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('physics-topics')
  @ApiOperation({ summary: 'Second-semester physics topic map for InkluSteam.uz' })
  physicsTopics() {
    return this.platformService.getPhysicsTopics();
  }

  @Get('virtual-labs')
  @ApiOperation({ summary: 'Virtual STEAM physics laboratory definitions' })
  virtualLabs() {
    return this.platformService.getVirtualLabs();
  }

  @Get('inclusive-adaptations')
  @ApiOperation({ summary: 'Inclusive adaptation needs and UI controls' })
  inclusiveAdaptations() {
    return this.platformService.getInclusiveAdaptations();
  }

  @Get('personal-map-template')
  @ApiOperation({ summary: 'Personal map template for simulated learner profiles' })
  personalMapTemplate() {
    return this.platformService.getPersonalMapTemplate();
  }

  @Get('reports')
  @ApiOperation({ summary: 'Report and export availability metadata' })
  reports() {
    return this.platformService.getReports();
  }

  @Get('knowledge-base')
  @ApiOperation({ summary: 'Approved knowledge base categories' })
  knowledgeBase() {
    return this.platformService.getKnowledgeBase();
  }
}
