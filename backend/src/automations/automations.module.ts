import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AutomationsController } from './automations.controller';
import { AutomationsService } from './automations.service';
import { Automation } from './automation.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Automation])],
  controllers: [AutomationsController],
  providers: [AutomationsService],
})
export class AutomationsModule {}
