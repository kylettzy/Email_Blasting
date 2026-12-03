import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Controller, Get, Post, Body, Param, Put, Delete } from '@nestjs/common';
import { EmailsService } from './emails.service';
import { Email } from './email.entity';
import { ContactsService } from '../contacts/contacts.service';

@UseGuards(AuthGuard('jwt'))
@Controller('emails')
export class EmailsController {
  constructor(
    private emailsService: EmailsService,
    private contactsService: ContactsService,
  ) {}

  @Get()
  findAll(): Promise<Email[]> {
    return this.emailsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<Email> {
    return this.emailsService.findOne(+id);
  }

  @Post()
  create(@Body() createEmailDto: any): Promise<Email> {
    return this.emailsService.create(createEmailDto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateEmailDto: any): Promise<Email> {
    return this.emailsService.update(+id, updateEmailDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string): Promise<void> {
    return this.emailsService.remove(+id);
  }

  @Get(':id/personalize/:contactId')
  async personalizeForContact(
    @Param('id') emailId: string,
    @Param('contactId') contactId: string,
  ): Promise<{ subject: string; content: string }> {
    const contact = await this.contactsService.findOne(+contactId);
    return this.emailsService.personalizeForContact(+emailId, contact);
  }

  @Get(':id/variables')
  async getTemplateVariables(@Param('id') emailId: string): Promise<string[]> {
    return this.emailsService.getTemplateVariables(+emailId);
  }
}
