import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuditLogQueryDto } from './dto/audit-log-query.dto';
import { AdminService } from './admin.service';

@ApiTags('Admin')
@ApiBearerAuth()
@Roles(Role.Admin)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Admin operational overview' })
  overview() {
    return this.adminService.getOverview();
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'Recent audit logs' })
  auditLogs(@Query() query: AuditLogQueryDto) {
    return this.adminService.getAuditLogs(query.limit);
  }
}
