import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Controller, Get, Post, Body, Param, Put, Delete } from '@nestjs/common';
import { ContactsService } from './contacts.service';
import { Contact } from './contact.entity';
import { IsString, MaxLength, IsBoolean, IsIn, IsOptional } from 'class-validator';

class ImportContactsDto {
  @IsString() @MaxLength(1048576) csv: string;
  @IsBoolean() subscribed: boolean;
  @IsIn(['individual', 'event', 'csv']) sourceType: string;
  @IsOptional() @IsString() @MaxLength(150) eventName?: string;
}

@UseGuards(AuthGuard('jwt'))
@Controller('contacts')
export class ContactsController {
  constructor(private contactsService: ContactsService) {}

  @Post('import')
  importCsv(@Body() dto: ImportContactsDto) { return this.contactsService.importCsv(dto.csv, dto.subscribed, dto.sourceType, dto.eventName); }

  @Get()
  findAll(): Promise<Contact[]> {
    return this.contactsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<Contact> {
    return this.contactsService.findOne(+id);
  }

  @Post()
  create(@Body() createContactDto: any): Promise<Contact> {
    return this.contactsService.create(createContactDto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateContactDto: any): Promise<Contact> {
    return this.contactsService.update(+id, updateContactDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string): Promise<void> {
    return this.contactsService.remove(+id);
  }
}
