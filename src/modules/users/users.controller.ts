import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { AdminCreateUserDto } from './dto/admin-create-user.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ResetUserPasswordDto } from './dto/reset-user-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly configService: ConfigService,
  ) {}

  @Get('me')
  @Throttle({ default: { limit: 300, ttl: 60_000 } })
  @ApiOperation({ summary: 'Authenticated user profile' })
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getProfile(user.sub);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update authenticated user profile' })
  updateMe(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.sub, dto);
  }

  @Patch('me/password')
  @ApiOperation({ summary: 'Change current user password' })
  changeOwnPassword(@CurrentUser() user: AuthenticatedUser, @Body() dto: ChangePasswordDto) {
    return this.usersService.changeOwnPassword(user.sub, dto);
  }

  @Roles(Role.Admin)
  @Get()
  @ApiOperation({ summary: 'Admin list of users' })
  listUsers(@Query() query: PaginationQueryDto, @Query('role') role?: Role) {
    return this.usersService.listUsers(query, role);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Get('directory/students')
  @ApiOperation({ summary: 'Directory of active students for group management' })
  listStudentDirectory() {
    return this.usersService.listDirectoryUsers(Role.Student);
  }

  @Roles(Role.Admin)
  @Post()
  @ApiOperation({ summary: 'Admin creates teacher or student account' })
  async createUser(@CurrentUser() user: AuthenticatedUser, @Body() dto: AdminCreateUserDto) {
    const defaultPassword = this.configService.get<string>('auth.defaultPassword', 'inklusteam123!');
    const createdUser = await this.usersService.createByAdmin(dto, user.sub, defaultPassword);

    return {
      user: this.usersService.sanitizeUser(createdUser),
      generatedPassword: dto.password ? undefined : defaultPassword,
    };
  }

  @Roles(Role.Admin)
  @Patch(':id')
  @ApiOperation({ summary: 'Admin updates user' })
  updateUser(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.updateUserByAdmin(id, dto, user.sub);
  }

  @Roles(Role.Admin)
  @Post(':id/block')
  @ApiOperation({ summary: 'Block user' })
  blockUser(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
  ) {
    return this.usersService.setUserActiveState(id, false, user.sub);
  }

  @Roles(Role.Admin)
  @Post(':id/unblock')
  @ApiOperation({ summary: 'Unblock user' })
  unblockUser(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
  ) {
    return this.usersService.setUserActiveState(id, true, user.sub);
  }

  @Roles(Role.Admin)
  @Post(':id/reset-password')
  @ApiOperation({ summary: 'Reset user password manually' })
  resetPassword(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: ResetUserPasswordDto,
  ) {
    return this.usersService.resetPasswordByAdmin(id, dto, user.sub);
  }

  @Roles(Role.Admin)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete user safely' })
  deleteUser(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
  ) {
    return this.usersService.deleteUserByAdmin(id, user.sub);
  }
}
