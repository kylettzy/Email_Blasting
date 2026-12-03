import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { ContactsModule } from './contacts/contacts.module';
import { CampaignsModule } from './campaigns/campaigns.module';
import { EmailsModule } from './emails/emails.module';
import { AutomationsModule } from './automations/automations.module';
import { ConfigModule } from '@nestjs/config';
import { AiModule } from './ai/ai.module';
import { resolve } from 'path';
import { ViberModule } from './viber/viber.module';
import { SmsModule } from './sms/sms.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Always load the backend environment file, even when Node is started
      // from the repository root, an IDE, or a deployment process.
      envFilePath: resolve(__dirname, '../.env'),
    }),
    DatabaseModule,
    UsersModule,
    AuthModule,
    ContactsModule,
    CampaignsModule,
    EmailsModule,
    AutomationsModule,
    AiModule,
    ViberModule,
    SmsModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
