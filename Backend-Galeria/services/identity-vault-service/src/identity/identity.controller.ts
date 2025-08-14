import { Controller, Get, Post, Body, Patch, Param, Headers, UseGuards } from '@nestjs/common';
import { IdentityService } from './identity.service';
import { CreateIdentityDto } from './dto/create-identity.dto';
import { UpdateIdentityDto } from './dto/update-identity.dto';
import { InternalAuthGuard } from '../auth/internal-auth.guard';

@Controller('identity')
@UseGuards(InternalAuthGuard)
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  @Post()
  create(
    @Body() createIdentityDto: CreateIdentityDto,
    @Headers('x-requested-by') requestedBy: string,
  ) {
    return this.identityService.create(createIdentityDto, requestedBy);
  }

  @Get(':userReference')
  findOne(
    @Param('userReference') userReference: string,
    @Headers('x-requested-by') requestedBy: string,
  ) {
    return this.identityService.findByUserReference(userReference, requestedBy);
  }

  @Patch(':userReference')
  update(
    @Param('userReference') userReference: string,
    @Body() updateIdentityDto: UpdateIdentityDto,
    @Headers('x-requested-by') requestedBy: string,
  ) {
    return this.identityService.update(userReference, updateIdentityDto, requestedBy);
  }

  @Post('verify-email')
  verifyEmail(@Body('email') email: string) {
    return this.identityService.verifyEmailOwnership(email);
  }

  @Patch(':userReference/deactivate')
  deactivate(
    @Param('userReference') userReference: string,
    @Headers('x-requested-by') requestedBy: string,
  ) {
    return this.identityService.deactivate(userReference, requestedBy);
  }

  @Get(':userReference/access-log')
  getAccessLog(
    @Param('userReference') userReference: string,
    @Headers('x-requested-by') requestedBy: string,
  ) {
    return this.identityService.getAccessLog(userReference, requestedBy);
  }
}