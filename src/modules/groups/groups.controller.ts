import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { CreateGroupDto } from './dto/create-group.dto';
import { UpdateGroupCoursesDto } from './dto/update-group-courses.dto';
import { UpdateGroupStudentsDto } from './dto/update-group-students.dto';
import { UpdateGroupDto } from './dto/update-group.dto';
import { GroupsService } from './groups.service';

@ApiTags('Groups')
@ApiBearerAuth()
@Controller('groups')
export class GroupsController {
  constructor(private readonly groupsService: GroupsService) {}

  @Get()
  @ApiOperation({ summary: 'List groups visible to current user' })
  list(@CurrentUser() user: AuthenticatedUser): Promise<Array<Record<string, unknown>>> {
    return this.groupsService.list(user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get group details' })
  getOne(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.groupsService.getOne(id, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post()
  @ApiOperation({ summary: 'Create group' })
  create(@Body() dto: CreateGroupDto, @CurrentUser() user: AuthenticatedUser) {
    return this.groupsService.create(dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Patch(':id')
  @ApiOperation({ summary: 'Update group core data' })
  update(
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: UpdateGroupDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.groupsService.update(id, dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete group safely' })
  remove(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.groupsService.remove(id, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post(':id/block')
  @ApiOperation({ summary: 'Block group' })
  block(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.groupsService.setActive(id, false, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post(':id/activate')
  @ApiOperation({ summary: 'Activate group' })
  activate(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.groupsService.setActive(id, true, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post(':id/students')
  @ApiOperation({ summary: 'Add students to group' })
  addStudents(
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: UpdateGroupStudentsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.groupsService.addStudents(id, dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Delete(':id/students/:studentId')
  @ApiOperation({ summary: 'Remove student from group' })
  removeStudent(
    @Param('id', MongooseObjectIdPipe) id: string,
    @Param('studentId', MongooseObjectIdPipe) studentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.groupsService.removeStudent(id, studentId, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post(':id/courses')
  @ApiOperation({ summary: 'Assign courses to group' })
  assignCourses(
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: UpdateGroupCoursesDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.groupsService.assignCourses(id, dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Delete(':id/courses/:courseId')
  @ApiOperation({ summary: 'Remove course from group' })
  removeCourse(
    @Param('id', MongooseObjectIdPipe) id: string,
    @Param('courseId', MongooseObjectIdPipe) courseId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.groupsService.removeCourse(id, courseId, user);
  }

  @Get(':id/statistics')
  @ApiOperation({ summary: 'Group statistics' })
  statistics(
    @Param('id', MongooseObjectIdPipe) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.groupsService.getStatistics(id, user);
  }
}

