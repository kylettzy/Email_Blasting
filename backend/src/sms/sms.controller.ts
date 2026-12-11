import { Controller, Delete, Get, Post, Body, Param, ParseIntPipe, UseGuards, BadRequestException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { SmsService } from './sms.service';
import { TemplateService } from '../emails/utils/template.service';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Contact } from '../contacts/contact.entity';
import { IsString, IsArray, IsOptional, IsBoolean, IsNumber, Min, Max } from 'class-validator';

export class UpdateSmsConfigDto {
  @IsOptional()
  @IsString()
  gatewayUrl?: string;

  @IsOptional()
  @IsString()
  gatewayToken?: string;

  @IsOptional()
  @IsBoolean()
  simulated?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(60)
  delaySeconds?: number;
}

export class BlastDto {
  @IsString()
  message: string;

  @IsArray()
  contactIds: number[];

  @IsOptional()
  @IsString()
  batchId?: string;
}

export class TestDto {
  @IsString()
  phone: string;

  @IsOptional()
  @IsString()
  message?: string;
}

export class PreviewDto {
  @IsString()
  message: string;

  @IsOptional()
  @IsNumber()
  contactId?: number;
}

@UseGuards(AuthGuard('jwt'))
@Controller('sms')
export class SmsController {
  constructor(
    private smsService: SmsService,
    private templateService: TemplateService,
    @InjectRepository(Contact)
    private contacts: Repository<Contact>,
  ) {}

  @Get('status')
  status() {
    return this.smsService.status();
  }

  @Post('config')
  updateConfig(@Body() body: UpdateSmsConfigDto) {
    return this.smsService.updateSettings(body);
  }

  @Post('test-connection')
  testConnection() {
    return this.smsService.testConnection();
  }

  @Get('history')
  history() {
    return this.smsService.history();
  }

  @Delete('history/:id')
  deleteHistory(@Param('id', ParseIntPipe) id: number) {
    return this.smsService.deleteHistory(id);
  }

  @Post('blast')
  async blast(@Body() dto: BlastDto) {
    if (!dto.message || !dto.message.trim()) {
      throw new BadRequestException('Message content is required.');
    }
    if (!Array.isArray(dto.contactIds) || !dto.contactIds.length) {
      throw new BadRequestException('At least one contact ID is required.');
    }
    const batchId = dto.batchId || crypto.randomUUID();
    return this.smsService.blast(dto.message, dto.contactIds, batchId);
  }

  @Post('test')
  async test(@Body() dto: TestDto) {
    if (!dto.phone || !dto.phone.trim()) {
      throw new BadRequestException('Phone number is required.');
    }
    const message = dto.message?.trim() || 'Visible Marketing SMS test broadcast from your phone gateway.';
    return this.smsService.sendSingle(dto.phone, message);
  }

  @Post('preview')
  async preview(@Body() dto: PreviewDto) {
    if (!dto.message) {
      return { personalized: '', segments: this.templateService.calculateSmsSegments('') };
    }
    const contact = dto.contactId ? await this.contacts.findOne({ where: { id: dto.contactId } }) : null;
    const sample = contact || {
      firstName: 'Jane',
      lastName: 'Smith',
      company: 'Acme Corp',
      position: 'Director of Marketing',
      phone: '+639171234567',
    };
    const personalized = this.templateService.personalizePlainText(dto.message, sample);
    const segments = this.templateService.calculateSmsSegments(personalized);
    return { personalized, segments };
  }
}
