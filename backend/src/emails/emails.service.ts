import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Email } from './email.entity';
import { TemplateService } from './utils/template.service';

@Injectable()
export class EmailsService {
  constructor(
    @InjectRepository(Email)
    private emailsRepository: Repository<Email>,
    private templateService: TemplateService,
  ) {}

  async create(createEmailDto: Partial<Email>, userId?: number): Promise<Email> {
    const email = this.emailsRepository.create({ ...this.cleanTemplate(createEmailDto), ...(userId ? { userId } : {}) });
    return this.emailsRepository.save(email);
  }

  async findAll(userId?: number): Promise<Email[]> {
    return userId ? this.emailsRepository.find({ where: { userId } }) : this.emailsRepository.find();
  }

  async findOne(id: number, userId?: number): Promise<Email> {
    return this.emailsRepository.findOne({ where: userId ? { id, userId } : { id } });
  }

  async update(id: number, updateEmailDto: any, userId?: number): Promise<Email> {
    if (!(await this.findOne(id, userId))) throw new NotFoundException('Email template not found.');
    await this.emailsRepository.update(userId ? { id, userId } : id, this.cleanTemplate(updateEmailDto));
    return this.findOne(id, userId);
  }

  async remove(id: number, userId?: number): Promise<void> {
    await this.emailsRepository.delete(userId ? { id, userId } : id);
  }

  /**
   * Personalize email content for a specific contact
   * @param emailId The ID of the email template to use
   * @param contact The contact to personalize the email for
   * @returns The personalized email content
   */
  async personalizeForContact(emailId: number, contact: any, userId?: number): Promise<{ subject: string; content: string }> {
    const email = await this.findOne(emailId, userId);
    if (!email) {
      throw new NotFoundException('Email template not found.');
    }

    const personalizedSubject = this.templateService.personalize(email.subject, contact);
    const personalizedContent = this.templateService.personalize(email.content, contact);

    return {
      subject: personalizedSubject,
      content: personalizedContent,
    };
  }

  private cleanTemplate(input: Partial<Email>): Partial<Email> {
    const subject = typeof input.subject === 'string' ? input.subject.trim() : '';
    const content = typeof input.content === 'string' ? input.content.trim() : '';
    if (!subject || !content) throw new BadRequestException('A subject and email content are required.');
    if (subject.length > 250) throw new BadRequestException('The subject must be 250 characters or fewer.');
    if (content.length > 100_000_000) throw new BadRequestException('The email template is too large.');
    return {
      subject,
      content,
      fromName: typeof input.fromName === 'string' ? input.fromName.trim().slice(0, 150) : null,
      fromEmail: typeof input.fromEmail === 'string' ? input.fromEmail.trim().toLowerCase().slice(0, 320) : null,
    };
  }

  /**
   * Get all template variables used in an email
   * @param emailId The ID of the email to analyze
   * @returns Array of template variable names used in the email
   */
  async getTemplateVariables(emailId: number, userId?: number): Promise<string[]> {
    const email = await this.findOne(emailId, userId);
    if (!email) {
      throw new Error(`Email with ID ${emailId} not found`);
    }

    const subjectVariables = this.templateService.extractVariables(email.subject);
    const contentVariables = this.templateService.extractVariables(email.content);

    // Combine and deduplicate variables from subject and content
    const allVariables = [...subjectVariables, ...contentVariables];
    return [...new Set(allVariables)];
  }
}
