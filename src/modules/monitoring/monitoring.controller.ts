import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { CreateLearningEventDto } from './dto/create-learning-event.dto';
import { MonitoringService } from './monitoring.service';

@ApiTags('AI Monitoring')
@ApiBearerAuth()
@Controller('monitoring')
export class MonitoringController {
  constructor(private readonly monitoringService: MonitoringService) {}

  @Roles(Role.Student)
  @Post('events')
  @ApiOperation({ summary: 'Create learning event based on student activity' })
  createEvent(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateLearningEventDto) {
    return this.monitoringService.createEvent(user.sub, dto);
  }

  @Roles(Role.Student)
  @Get('me/profile')
  @ApiOperation({ summary: 'Current student AI profile' })
  profile(@CurrentUser() user: AuthenticatedUser) {
    return this.monitoringService.getProfile(user.sub);
  }

  @Roles(Role.Student)
  @Get('me/risk-score')
  @ApiOperation({ summary: 'Current student risk score' })
  riskScore(@CurrentUser() user: AuthenticatedUser) {
    return this.monitoringService.getRiskScore(user.sub);
  }

  @Roles(Role.Student)
  @Get('me/recommendations')
  @ApiOperation({ summary: 'Current student recommendations' })
  recommendations(@CurrentUser() user: AuthenticatedUser) {
    return this.monitoringService.getRecommendations(user.sub);
  }

  @Roles(Role.Student)
  @Post('me/heatmap')
  @ApiOperation({ summary: 'Calculate/update personal learning heatmap' })
  heatmap(@CurrentUser() user: AuthenticatedUser) {
    return this.monitoringService.recalculateProfile(user.sub);
  }

  @Roles(Role.Student)
  @Post('me/recommendations/generate')
  @ApiOperation({ summary: 'Generate rule-based remedial or challenge recommendations' })
  generateRecommendations(@CurrentUser() user: AuthenticatedUser) {
    return this.monitoringService.generateRecommendations(user.sub);
  }
}
