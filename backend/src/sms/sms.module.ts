import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SmsDelivery } from './sms-delivery.entity';
import { Contact } from '../contacts/contact.entity';
import { SmsService } from './sms.service';
import { SmsController } from './sms.controller';
import { TemplateService } from '../emails/utils/template.service';

@Module({
  imports: [TypeOrmModule.forFeature([SmsDelivery, Contact])],
  controllers: [SmsController],
  providers: [SmsService, TemplateService],
  exports: [SmsService],
})
export class SmsModule {}
