import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AnalyticsService } from './analytics.service';

@ApiTags('Analytics')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Roles(Role.Admin, Role.Expert, Role.Methodist)
  @Get()
  @ApiOperation({ summary: 'Aggregated platform analytics' })
  overview() {
    return this.analyticsService.overview();
  }

  @Roles(Role.Admin, Role.Expert, Role.Methodist)
  @Get('export.:format')
  @ApiOperation({ summary: 'CSV/XLSX export placeholder' })
  export(@Param('format') format: 'csv' | 'xlsx') {
    return this.analyticsService.exportPlaceholder(format === 'xlsx' ? 'xlsx' : 'csv');
  }
}
