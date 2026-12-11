import { Controller, Get, Post, Body, Param, Put, Delete, Request, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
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
  findAll(@Request() req): Promise<Email[]> {
    return this.emailsService.findAll(req.user.userId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req): Promise<Email> {
    return this.emailsService.findOne(+id, req.user.userId);
  }

  @Post()
  create(@Body() createEmailDto: any, @Request() req): Promise<Email> {
    return this.emailsService.create(createEmailDto, req.user.userId);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateEmailDto: any, @Request() req): Promise<Email> {
    return this.emailsService.update(+id, updateEmailDto, req.user.userId);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req): Promise<void> {
    return this.emailsService.remove(+id, req.user.userId);
  }

  @Get(':id/personalize/:contactId')
  async personalizeForContact(
    @Param('id') emailId: string,
    @Param('contactId') contactId: string,
    @Request() req,
  ): Promise<{ subject: string; content: string }> {
    const contact = await this.contactsService.findOne(+contactId, req.user.userId);
    return this.emailsService.personalizeForContact(+emailId, contact, req.user.userId);
  }

  @Get(':id/variables')
  async getTemplateVariables(@Param('id') emailId: string, @Request() req): Promise<string[]> {
    return this.emailsService.getTemplateVariables(+emailId, req.user.userId);
  }
}
