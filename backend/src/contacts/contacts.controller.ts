import { Controller, Get, Post, Body, Param, Put, Delete, Query, Request, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ContactsService } from './contacts.service';
import { Contact } from './contact.entity';
import { IsString, MaxLength, IsBoolean, IsIn, IsOptional } from 'class-validator';

class ImportContactsDto {
  @IsString() @MaxLength(1048576) csv: string;
  @IsBoolean() subscribed: boolean;
  @IsIn(['individual', 'event', 'csv']) sourceType: string;
  @IsOptional() @IsString() @MaxLength(150) eventName?: string;
  @IsOptional() @IsBoolean() allowMissingDetails?: boolean;
}

@UseGuards(AuthGuard('jwt'))
@Controller('contacts')
export class ContactsController {
  constructor(private contactsService: ContactsService) {}

  @Post('import')
  importCsv(@Body() dto: ImportContactsDto, @Request() req) { return this.contactsService.importCsv(dto.csv, dto.subscribed, dto.sourceType, dto.eventName, dto.allowMissingDetails, req.user.userId); }

  @Get('export')
  exportCsv(
    @Request() req,
    @Query('sourceType') sourceType?: string,
    @Query('eventName') eventName?: string,
  ) {
    return this.contactsService.exportCsv(req.user.userId, sourceType, eventName);
  }

  @Get()
  findAll(@Request() req): Promise<Contact[]> {
    return this.contactsService.findAll(req.user.userId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req): Promise<Contact> {
    return this.contactsService.findOne(+id, req.user.userId);
  }

  @Post()
  create(@Body() createContactDto: any, @Request() req): Promise<Contact> {
    return this.contactsService.create(createContactDto, req.user.userId);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateContactDto: any, @Request() req): Promise<Contact> {
    return this.contactsService.update(+id, updateContactDto, req.user.userId);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req): Promise<void> {
    return this.contactsService.remove(+id, req.user.userId);
  }
}
