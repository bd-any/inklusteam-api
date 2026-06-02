import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { createUploadInterceptorOptions } from '../../common/utils/multer.util';
import { UploadFileDto } from './dto/upload-file.dto';
import { FilesService } from './files.service';

@ApiTags('Files')
@ApiBearerAuth()
@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Roles(Role.Admin, Role.Teacher)
  @Post('upload')
  @UseInterceptors(FileInterceptor('file', createUploadInterceptorOptions()))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Generic file upload endpoint' })
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
    @Body() query: UploadFileDto,
  ) {
    return this.filesService.uploadFile(file, {
      folder: query.folder ?? 'materials',
      uploadedBy: user.sub,
      relatedType: query.relatedType,
      relatedId: query.relatedId,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'File metadata by ID' })
  async getFile(@Param('id', MongooseObjectIdPipe) id: string) {
    const file = await this.filesService.findByIdOrThrow(id);
    return {
      id: file.id,
      originalName: file.originalName,
      url: this.filesService.getResolvedUrl(file.storageKey, file.url),
      mimeType: file.mimeType,
      size: file.size,
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete uploaded file record and storage object' })
  deleteFile(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
  ) {
    return this.filesService.deleteFile(id, user.sub);
  }
}
