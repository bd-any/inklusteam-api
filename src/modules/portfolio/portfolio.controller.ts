import { Body, Controller, Get, Param, Patch, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { createUploadInterceptorOptions } from '../../common/utils/multer.util';
import { PortfolioFeedbackDto } from './dto/portfolio-feedback.dto';
import { UploadPortfolioItemDto } from './dto/upload-portfolio-item.dto';
import { PortfolioService } from './portfolio.service';

@ApiTags('Portfolio')
@ApiBearerAuth()
@Controller('portfolio')
export class PortfolioController {
  constructor(private readonly portfolioService: PortfolioService) {}

  @Roles(Role.Student)
  @Post('items')
  @UseInterceptors(FileInterceptor('file', createUploadInterceptorOptions()))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload student portfolio item' })
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UploadPortfolioItemDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.portfolioService.upload(dto, user, file);
  }

  @Roles(Role.Student)
  @Get('my')
  @ApiOperation({ summary: 'List current student portfolio' })
  mine(@CurrentUser() user: AuthenticatedUser) {
    return this.portfolioService.listMine(user.sub);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Get('items')
  @ApiOperation({ summary: 'List portfolio items for teacher feedback' })
  items(@Query('courseId') courseId?: string) {
    return this.portfolioService.listAll(courseId);
  }

  @Roles(Role.Teacher, Role.Admin)
  @Patch('items/:id/feedback')
  @ApiOperation({ summary: 'Teacher feedback on portfolio item' })
  feedback(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: PortfolioFeedbackDto,
  ) {
    return this.portfolioService.feedback(id, dto, user);
  }

  @Roles(Role.Student)
  @Get('export')
  @ApiOperation({ summary: 'Portfolio PDF export placeholder' })
  export(@CurrentUser() user: AuthenticatedUser) {
    return this.portfolioService.exportPlaceholder(user.sub);
  }
}
