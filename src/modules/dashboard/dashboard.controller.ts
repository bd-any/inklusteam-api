import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Roles(Role.Student)
  @Get('student')
  @ApiOperation({ summary: 'Student dashboard and analytics' })
  student(@CurrentUser() user: AuthenticatedUser): Promise<Record<string, unknown>> {
    return this.dashboardService.getStudentDashboard(user);
  }

  @Roles(Role.Student)
  @Get('student/statistics')
  @ApiOperation({ summary: 'Student personal statistics' })
  studentStatistics(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getStudentStatistics(user);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Get('teacher')
  @ApiOperation({ summary: 'Teacher dashboard and analytics' })
  teacher(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getTeacherDashboard(user);
  }

  @Roles(Role.Teacher)
  @Get('teacher/students/:studentId')
  @ApiOperation({ summary: 'Teacher view of linked student statistics' })
  teacherStudentStatistics(
    @CurrentUser() user: AuthenticatedUser,
    @Param('studentId', MongooseObjectIdPipe) studentId: string,
  ) {
    return this.dashboardService.getTeacherStudentStatistics(user, studentId);
  }

  @Roles(Role.Admin)
  @Get('admin')
  @ApiOperation({ summary: 'Admin dashboard and system overview' })
  admin() {
    return this.dashboardService.getAdminDashboard();
  }

  @Roles(Role.Moderator, Role.Admin)
  @Get('moderator')
  @ApiOperation({ summary: 'Moderator dashboard and moderation queue overview' })
  moderator() {
    return this.dashboardService.getModeratorDashboard();
  }

  @Roles(Role.Methodist, Role.Expert, Role.Admin)
  @Get('expert')
  @ApiOperation({ summary: 'Methodist and expert dashboard' })
  expert() {
    return this.dashboardService.getExpertDashboard();
  }

  @Roles(Role.Expert, Role.Methodist, Role.Admin)
  @Get('reports')
  @ApiOperation({ summary: 'Expert and methodologist report dashboard with aggregated analytics' })
  reports() {
    return this.dashboardService.getReportsDashboard();
  }
}
