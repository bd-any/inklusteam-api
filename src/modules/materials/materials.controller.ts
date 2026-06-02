import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { createUploadInterceptorOptions } from '../../common/utils/multer.util';
import { MaterialQueryDto } from './dto/material-query.dto';
import { ReorderMaterialsDto } from './dto/reorder-materials.dto';
import { UpdateMaterialDto } from './dto/update-material.dto';
import { UploadMaterialDto } from './dto/upload-material.dto';
import { MaterialsService } from './materials.service';

@ApiTags('Materials')
@ApiBearerAuth()
@Controller('materials')
export class MaterialsController {
  constructor(private readonly materialsService: MaterialsService) {}

  @Roles(Role.Admin, Role.Teacher)
  @Post('upload')
  @UseInterceptors(FileInterceptor('file', createUploadInterceptorOptions()))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload additional lesson or module material' })
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadMaterialDto,
  ) {
    return this.materialsService.upload(file, dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'List materials attached to lesson or module' })
  list(@CurrentUser() user: AuthenticatedUser, @Query() query: MaterialQueryDto) {
    return this.materialsService.list(query, user);
  }

  @Get(':id/preview')
  @ApiOperation({ summary: 'Preview metadata for material' })
  preview(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
  ) {
    return this.materialsService.getPreview(id, user);
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Download material file' })
  async download(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const resource = await this.materialsService.getDownloadResource(id, user);
    response.setHeader('Content-Type', resource.mimeType);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(resource.fileName)}"`,
    );

    return new StreamableFile(resource.stream);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Patch(':id')
  @ApiOperation({ summary: 'Update material metadata' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
    @Body() dto: UpdateMaterialDto,
  ) {
    return this.materialsService.update(id, dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post(':id/replace')
  @UseInterceptors(FileInterceptor('file', createUploadInterceptorOptions()))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Replace material file and optionally update metadata' })
  replace(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UpdateMaterialDto,
  ) {
    return this.materialsService.replace(id, file, dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Post('reorder')
  @ApiOperation({ summary: 'Reorder materials within lesson or module' })
  reorder(@CurrentUser() user: AuthenticatedUser, @Body() dto: ReorderMaterialsDto) {
    return this.materialsService.reorder(dto, user);
  }

  @Roles(Role.Admin, Role.Teacher)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete material' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
  ) {
    return this.materialsService.remove(id, user);
  }
}
