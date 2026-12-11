import { GmailService } from './gmail.service';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Post, UseGuards, Request } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsInt, IsUUID, Min, IsString, MaxLength, MinLength } from 'class-validator';
import { MailerService } from './mailer.service';
import { InboxService } from './inbox.service';

class BlastDto {
  @IsInt() @Min(1) emailId: number;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @IsInt({ each: true }) @Min(1, { each: true }) contactIds: number[];
  @IsUUID() batchId: string;
}

class GmailCallbackDto {
 @IsString() @MinLength(1) @MaxLength(4096) code: string;
 @IsString() @MinLength(32) @MaxLength(128) state: string;
}

@UseGuards(AuthGuard('jwt'))
@Controller('mail')
export class MailController {
  constructor(private mailer: MailerService, private inbox: InboxService, private gmail: GmailService) {}
  @Get('status') async status(@Request() req) { return { ...await this.mailer.sendingStatus(req.user.email), inbox: this.inbox.status() }; }
  @Post('gmail/connect') connect(@Request() req) { return this.gmail.connect(req.user.userId, req.user.email); }
  @Post('gmail/complete') complete(@Body() dto: GmailCallbackDto, @Request() req) { return this.gmail.complete(req.user.userId, req.user.email, dto.code, dto.state); }
  @Post('gmail/disconnect') disconnect(@Request() req) { return this.gmail.disconnect(req.user.userId, req.user.email); }
  @Get('history') history() { return this.mailer.history(); }
  @Post('history/:id/resend') resend(@Param('id', ParseIntPipe) id: number, @Request() req) { return this.mailer.resend(id, req.user.email); }
  @Delete('history/:id') deleteHistory(@Param('id', ParseIntPipe) id: number) { return this.mailer.deleteHistory(id); }
  @Post('blast') blast(@Body() dto: BlastDto, @Request() req) { return this.mailer.blast(dto.emailId, dto.contactIds, dto.batchId, req.user.email); }
}
