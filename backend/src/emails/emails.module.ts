import { GmailService, GmailConnection, GmailOAuthState } from './gmail.service';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmailsController } from './emails.controller';
import { EmailsService } from './emails.service';
import { Email } from './email.entity';
import { TemplateService } from './utils/template.service';
import { ContactsModule } from '../contacts/contacts.module';
import { Contact } from '../contacts/contact.entity';
import { Delivery, MailboxCursor } from './delivery.entity';
import { MailerService } from './mailer.service';
import { InboxService } from './inbox.service';
import { MailController } from './mail.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Email, Contact, Delivery, MailboxCursor, GmailConnection, GmailOAuthState]), ContactsModule],
  controllers: [EmailsController, MailController],
  providers: [EmailsService, TemplateService, MailerService, InboxService, GmailService],
})
export class EmailsModule {}
