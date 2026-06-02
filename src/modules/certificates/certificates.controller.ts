import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthenticatedUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { MongooseObjectIdPipe } from '../../common/pipes/mongoose-objectid.pipe';
import { CertificatesService } from './certificates.service';
import { GenerateCertificateDto } from './dto/generate-certificate.dto';

@ApiTags('Certificates')
@ApiBearerAuth()
@Controller('certificates')
export class CertificatesController {
  constructor(private readonly certificatesService: CertificatesService) {}

  @Roles(Role.Teacher, Role.Admin)
  @Post('generate')
  @ApiOperation({ summary: 'Generate course completion certificate placeholder' })
  generate(@CurrentUser() user: AuthenticatedUser, @Body() dto: GenerateCertificateDto) {
    return this.certificatesService.generate(dto, user.sub);
  }

  @Roles(Role.Student)
  @Get('my')
  @ApiOperation({ summary: 'List current student certificates' })
  mine(@CurrentUser() user: AuthenticatedUser) {
    return this.certificatesService.listMine(user.sub);
  }

  @Public()
  @Get('verify/:code')
  @ApiOperation({ summary: 'Public certificate verification by code' })
  verify(@Param('code') code: string) {
    return this.certificatesService.verify(code);
  }

  @Roles(Role.Admin)
  @Post(':id/revoke')
  @ApiOperation({ summary: 'Revoke certificate' })
  revoke(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', MongooseObjectIdPipe) id: string,
  ) {
    return this.certificatesService.revoke(id, user.sub);
  }
}
