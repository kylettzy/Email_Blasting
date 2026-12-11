import { BadRequestException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { isEmail } from 'class-validator';
import { Delivery } from './delivery.entity';
import { Email } from './email.entity';
import { Contact } from '../contacts/contact.entity';
import { GmailService, isGmail } from './gmail.service';
import { TemplateService } from './utils/template.service';

export const SEND_URL = 'https://api.enginemailer.com/RESTAPI/V2/Submission/SendEmail';
export function providerAccepted(data: any): boolean {
  return String(data?.Result?.StatusCode) === '200' && !!data?.Result?.TransactionID;
}

@Injectable()
export class MailerService {
  constructor(
    private config: ConfigService,
    @InjectRepository(Delivery) private deliveries: Repository<Delivery>,
    @InjectRepository(Email) private emails: Repository<Email>,
    @InjectRepository(Contact) private contacts: Repository<Contact>,
    private templates: TemplateService,
    private gmail: GmailService,
  ) {}

  status(senderEmail?: string) {
    const sender = (senderEmail ?? this.config.get<string>('ENGINEMAILER_SENDER_EMAIL') ?? '').trim().toLowerCase();
    const verifiedDomain = (this.config.get<string>('ENGINEMAILER_SENDER_EMAIL') || '').split('@')[1]?.toLowerCase();
    const apiKeyConfigured = !!this.config.get<string>('ENGINEMAILER_API_KEY')?.trim();
    const verificationEnabled = this.config.get<string>('ENGINEMAILER_DOMAIN_VERIFIED')?.trim().toLowerCase() === 'true';
    const senderDomainMatches = !!verifiedDomain && sender.split('@')[1] === verifiedDomain;
    const configured = apiKeyConfigured && isEmail(sender);
    const domainVerified = verificationEnabled && senderDomainMatches;
    const ready = configured && domainVerified;
    return {
      configured,
      sender,
      senderName: this.config.get('ENGINEMAILER_SENDER_NAME') || 'Visible Marketing',
      verifiedDomain,
      domainVerified,
      ready,
      verificationDetail: !apiKeyConfigured
        ? 'EngineMailer API key is missing.'
        : !isEmail(sender)
          ? 'The logged-in account does not have a valid sender email.'
          : !verificationEnabled
            ? 'Domain verification is not enabled in the server configuration.'
            : !senderDomainMatches
              ? `The logged-in sender must use the verified ${verifiedDomain || 'VTIC'} domain.`
              : 'API credentials and the logged-in sender domain are configured for EngineMailer.',
      maxRecipients: 100,
    };
  }

  async sendingStatus(email: string) {
    if (!isGmail(email)) return { ...this.status(), provider: 'EngineMailer' };
    const gmail = await this.gmail.status(email);
    return { ...this.status(email), provider: 'Gmail', configured: gmail.configured, domainVerified: false, ready: gmail.configured && gmail.connected, gmail };
  }

  assertReady(senderEmail?: string) {
    const state = this.status(senderEmail);
    if (!state.configured) throw new ServiceUnavailableException('EngineMailer API key and sender must be configured in backend/.env.');
    if (!state.domainVerified) throw new ServiceUnavailableException('Verify the sender domain in EngineMailer. Your account email must belong to the configured verified sending domain.');
  }

  history() { return this.deliveries.find({ order: { id: 'DESC' }, take: 100 }); }

  async deleteHistory(id: number) {
    const result = await this.deliveries.delete(id);
    if (!result.affected) throw new NotFoundException('Delivery record not found.');
    return { deleted: true, id };
  }

  async resend(id: number, senderEmail: string) {
    const existing = await this.deliveries.findOne({ where: { id } });
    if (!existing) throw new NotFoundException('Delivery record not found.');
    if (existing.status !== 'failed' && existing.status !== 'unknown') {
      throw new BadRequestException('Only failed or unknown deliveries can be resent.');
    }
    const requestKey = `resend:${id}:${Date.now()}`;
    return this.send(requestKey, existing.recipient, existing.subject, existing.subject, existing.kind || 'blast', senderEmail);
  }

  async send(requestKey: string, recipient: string, subject: string, content: string, kind: string, senderEmail?: string) {
    const usingGmail = kind === 'blast' && isGmail(senderEmail);
    if (usingGmail) await this.gmail.assertReady(senderEmail); else this.assertReady(senderEmail);
    if (!isEmail(recipient) || !subject.trim() || !content.trim()) throw new BadRequestException('A valid recipient, subject, and content are required.');
    let delivery = await this.deliveries.findOne({ where: { requestKey } });
    if (delivery) return delivery;
    try {
      delivery = await this.deliveries.save(this.deliveries.create({ requestKey, recipient, subject, kind }));
    } catch (error) {
      const duplicate = await this.deliveries.findOne({ where: { requestKey } });
      if (duplicate) return duplicate;
      throw error;
    }
    try {
      if (usingGmail) {
        const result = await this.gmail.send(senderEmail, recipient, subject, content);
        delivery.status = result.accepted ? 'accepted' : 'failed';
        delivery.transactionId = result.id;
        delivery.detail = result.accepted ? 'Accepted by Gmail; inbox delivery is not confirmed.' : 'Gmail rejected the message. Check sending limits, permissions, or reconnect Gmail.';
      } else {
      const attachments: Array<{ Filename: string; Content: string }> = [];
      const cleanedContent = content.replace(
        /<a\b[^>]*href=["']data:application\/pdf;base64,([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
        (match, base64Data: string, innerHtml: string) => {
          const downloadMatch = match.match(/download=["']([^"']+)["']/i);
          const textName = innerHtml.replace(/<[^>]+>/g, '').replace(/^📄\s*/, '').replace(/\s*\(\d+\s*KB\)$/i, '').trim();
          const filename = (downloadMatch?.[1] || textName || 'attachment.pdf').replace(/[^\w.\- ]+/g, '_');
          attachments.push({ Filename: filename, Content: base64Data });
          return '';
        },
      );
      const payload: Record<string, unknown> = {
        ToEmail: recipient,
        Subject: subject,
        SubmittedContent: cleanedContent,
        SenderEmail: this.status(senderEmail).sender,
        SenderName: this.status(senderEmail).senderName,
        CampaignName: kind === 'autoreply' ? 'Inbox automatic reply' : 'Visible Marketing',
      };
      if (attachments.length > 0) payload.Attachments = attachments;
      const response = await fetch(SEND_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', APIKey: this.config.get<string>('ENGINEMAILER_API_KEY') },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(20000),
      });
      const data = await response.json() as any;
      if (response.ok && providerAccepted(data)) {
        delivery.status = 'accepted';
        delivery.transactionId = String(data.Result.TransactionID);
        delivery.detail = 'Accepted by EngineMailer; inbox delivery is not confirmed.';
      } else {
        delivery.status = 'failed';
        delivery.detail = 'EngineMailer rejected the request. Check the sending domain, account quota, and API key in the portal.';
      }
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      delivery.status = 'unknown';
      delivery.detail = `Submission outcome unknown (${reason}). Check ${usingGmail ? 'Gmail Sent mail and connection' : 'EngineMailer'} before retrying to avoid duplicates.`;
    }
    return this.deliveries.save(delivery);
  }

  async blast(emailId: number, contactIds: number[], batchId: string, senderEmail: string) {
    if (!senderEmail || !isEmail(senderEmail)) throw new BadRequestException('A logged-in sender email is required.');
    const loggedInEmail = senderEmail.trim().toLowerCase();
    const sender = isGmail(loggedInEmail) ? loggedInEmail : this.status().sender;
    if (isGmail(loggedInEmail)) await this.gmail.assertReady(sender); else this.assertReady();
    const template = await this.emails.findOne({ where: { id: emailId } });
    if (!template) throw new BadRequestException('Email template not found.');
    const results: Delivery[] = [];
    const skipped: number[] = [];
    for (const id of [...new Set(contactIds)]) {
      const contact = await this.contacts.findOne({ where: { id } });
      if (!contact?.isSubscribed || !isEmail(contact.email)) { skipped.push(id); continue; }
      results.push(await this.send(`blast:${sender}:${batchId}:${contact.email.toLowerCase()}`, contact.email,
        this.templates.personalize(template.subject, contact), this.templates.personalize(template.content, contact), 'blast', sender));
    }
    return { results, skipped };
  }
}
