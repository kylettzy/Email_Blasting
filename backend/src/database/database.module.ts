import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/user.entity';
import { Contact } from '../contacts/contact.entity';
import { Campaign } from '../campaigns/campaign.entity';
import { Email } from '../emails/email.entity';
import { Automation } from '../automations/automation.entity';
import { Delivery, MailboxCursor } from '../emails/delivery.entity';
import { SmsDelivery } from '../sms/sms-delivery.entity';
import { ConfigService } from '@nestjs/config';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const databaseUrl = config.get<string>('DATABASE_URL');
        const entities = [User, Contact, Campaign, Email, Automation, Delivery, MailboxCursor, SmsDelivery];
        return databaseUrl
          ? {
              type: 'postgres' as const,
              url: databaseUrl,
              ssl: config.get<string>('DATABASE_SSL') === 'true' ? { rejectUnauthorized: false } : undefined,
              extra: { max: 5 },
              autoLoadEntities: true,
              entities,
              synchronize: true,
            }
          : {
              type: 'sqlite' as const,
              autoLoadEntities: true,
              database: config.get<string>('DATABASE_PATH') || './email_marketing.db',
              entities,
              synchronize: true,
            };
      },
    }),
    TypeOrmModule.forFeature([User, Contact, Campaign, Email, Automation, SmsDelivery]),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
