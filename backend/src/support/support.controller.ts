import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { SupportService } from './support.service';

class CreateTicketDto {
  @IsString() @MinLength(3) @MaxLength(160) subject!: string;
  @IsString() @MinLength(10) @MaxLength(10000) body!: string;
  @IsOptional() @IsString() @MaxLength(40) category?: string;
}
class ReplyTicketDto { @IsString() @MinLength(1) @MaxLength(10000) body!: string; }

@ApiTags('Support') @ApiBearerAuth() @Controller('support/tickets')
export class SupportController {
  constructor(private readonly support: SupportService) {}
  @Get() @ApiOperation({ summary: 'List the authenticated user’s support requests' })
  list(@CurrentUser() user: JwtPayload) { return this.support.list(user.sub); }
  @Post() @ApiOperation({ summary: 'Create a support request' })
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateTicketDto) { return this.support.create(user.sub, dto.subject, dto.body, dto.category); }
  @Post(':id/messages') @ApiOperation({ summary: 'Reply to an owned support request' })
  reply(@CurrentUser() user: JwtPayload, @Param('id') id: string, @Body() dto: ReplyTicketDto) { return this.support.reply(user.sub, id, dto.body); }
}
