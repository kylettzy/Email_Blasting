import { Injectable, BadRequestException, NotFoundException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { SmsDelivery } from './sms-delivery.entity';
import { Contact } from '../contacts/contact.entity';
import { TemplateService } from '../emails/utils/template.service';
import * as fs from 'fs';
import * as path from 'path';

export interface SmsGatewaySettings {
  gatewayUrl: string;
  gatewayToken?: string;
  simulated: boolean;
  delaySeconds: number;
}

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private settings: SmsGatewaySettings;
  private readonly configPath: string;

  constructor(
    private config: ConfigService,
    @InjectRepository(SmsDelivery)
    private smsDeliveries: Repository<SmsDelivery>,
    @InjectRepository(Contact)
    private contacts: Repository<Contact>,
    private templates: TemplateService,
  ) {
    this.configPath = path.resolve(__dirname, '../../../.sms-config.json');
    this.settings = this.loadInitialSettings();
  }

  private loadInitialSettings(): SmsGatewaySettings {
    try {
      if (fs.existsSync(this.configPath)) {
        const fileContent = fs.readFileSync(this.configPath, 'utf8');
        const parsed = JSON.parse(fileContent);
        return {
          gatewayUrl: String(parsed.gatewayUrl || '').trim(),
          gatewayToken: String(parsed.gatewayToken || '').trim(),
          simulated: typeof parsed.simulated === 'boolean' ? parsed.simulated : true,
          delaySeconds: Math.max(0, Math.min(60, Number(parsed.delaySeconds) || 3)),
        };
      }
    } catch (err) {
      this.logger.warn(`Could not load SMS settings from ${this.configPath}: ${(err as Error).message}`);
    }

    // Default from .env or fallback
    return {
      gatewayUrl: this.config.get<string>('SMS_GATEWAY_URL') || '',
      gatewayToken: this.config.get<string>('SMS_GATEWAY_TOKEN') || '',
      simulated: (this.config.get<string>('SMS_SIMULATED') ?? 'true').toLowerCase() === 'true',
      delaySeconds: Number(this.config.get<string>('SMS_DELAY_SECONDS') || 3),
    };
  }

  private saveSettingsToFile() {
    try {
      fs.writeFileSync(this.configPath, JSON.stringify(this.settings, null, 2), 'utf8');
    } catch (err) {
      this.logger.error(`Failed to save SMS config file: ${(err as Error).message}`);
    }
  }

  getSettings(): SmsGatewaySettings {
    return { ...this.settings };
  }

  updateSettings(partial: Partial<SmsGatewaySettings>): SmsGatewaySettings {
    if (partial.gatewayUrl !== undefined) {
      this.settings.gatewayUrl = partial.gatewayUrl.trim();
    }
    if (partial.gatewayToken !== undefined) {
      this.settings.gatewayToken = partial.gatewayToken.trim();
    }
    if (partial.simulated !== undefined) {
      this.settings.simulated = Boolean(partial.simulated);
    }
    if (partial.delaySeconds !== undefined) {
      const delay = Math.max(0, Math.min(60, Number(partial.delaySeconds) || 3));
      this.settings.delaySeconds = delay;
    }

    this.saveSettingsToFile();
    return this.getSettings();
  }

  async status() {
    const totalDeliveries = await this.smsDeliveries.count().catch(() => 0);
    const isConfigured = Boolean(this.settings.gatewayUrl);
    return {
      gatewayUrl: this.settings.gatewayUrl,
      gatewayToken: this.settings.gatewayToken ? '********' : '',
      simulated: this.settings.simulated || !isConfigured,
      delaySeconds: this.settings.delaySeconds,
      isConfigured,
      totalDeliveries,
      provider: this.settings.simulated || !isConfigured ? 'Personal Phone Gateway (Simulated / Test Mode)' : 'Personal Android Phone Gateway',
    };
  }

  async history(limit = 100): Promise<SmsDelivery[]> {
    return this.smsDeliveries.find({
      order: { id: 'DESC' },
      take: limit,
    });
  }

  async deleteHistory(id: number): Promise<{ deleted: boolean; id: number }> {
    const result = await this.smsDeliveries.delete(id);
    if (!result.affected) {
      throw new NotFoundException('SMS delivery record not found.');
    }
    return { deleted: true, id };
  }

  private cleanPhoneNumber(number: string): string {
    return String(number || '').trim().replace(/[^\d+]/g, '');
  }

  private buildAuthHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json, text/plain, */*',
    };

    if (this.settings.gatewayToken) {
      const token = this.settings.gatewayToken.trim();
      if (token.startsWith('Basic ') || token.startsWith('Bearer ')) {
        headers['Authorization'] = token;
      } else if (token.includes(':')) {
        // user:pass -> Basic base64
        headers['Authorization'] = `Basic ${Buffer.from(token).toString('base64')}`;
      } else {
        headers['Authorization'] = `Bearer ${token}`;
        headers['X-Token'] = token;
      }
    }

    return headers;
  }

  async testConnection(): Promise<{ success: boolean; message: string; httpStatus?: number }> {
    if (!this.settings.gatewayUrl) {
      return {
        success: false,
        message: 'No Gateway URL configured. Please enter your Android phone gateway address (e.g. http://192.168.1.x:8080/message).',
      };
    }

    try {
      const url = this.settings.gatewayUrl;
      const headers = this.buildAuthHeaders();

      // Attempt a ping/GET request to test connection
      const response = await fetch(url, {
        method: 'GET',
        headers,
        signal: AbortSignal.timeout(6000),
      }).catch(async () => {
        // If GET fails or is 405 Method Not Allowed, try an OPTIONS probe
        return fetch(url, { method: 'OPTIONS', headers, signal: AbortSignal.timeout(6000) });
      });

      // Status 200, 400, 401, or 405 implies the HTTP server on the phone is reachable!
      if (response.ok || [400, 401, 405].includes(response.status)) {
        return {
          success: true,
          httpStatus: response.status,
          message: response.status === 401
            ? 'Gateway reached on phone, but authorization failed. Please verify your token / password.'
            : 'Successfully connected to your Android phone gateway!',
        };
      }

      return {
        success: false,
        httpStatus: response.status,
        message: `Phone gateway returned status ${response.status} (${response.statusText}).`,
      };
    } catch (err: any) {
      const msg = err?.message || 'Connection timed out';
      return {
        success: false,
        message: `Cannot reach phone gateway: ${msg}. Make sure your phone and computer are on the same Wi-Fi network and the Android SMS Gateway app is running.`,
      };
    }
  }

  private async dispatchToPhone(phone: string, message: string): Promise<{ success: boolean; error?: string }> {
    if (this.settings.simulated || !this.settings.gatewayUrl) {
      this.logger.log(`[SIMULATED SMS] To: ${phone} | Text: "${message.slice(0, 60)}..."`);
      return { success: true };
    }

    try {
      let targetUrl = this.settings.gatewayUrl.trim();
      const headers = this.buildAuthHeaders();

      // Multi-format payload to support:
      // 1) android-sms-gateway (capcom6): { message, phoneNumbers }
      // 2) SMS Gateway Android: { to, message }
      // 3) Webhook/Traccar: { recipient, text }
      const payload = {
        to: phone,
        recipient: phone,
        phoneNumbers: [phone],
        message,
        text: message,
      };

      let response = await fetch(targetUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });

      // If root URL returned 404, check if Capcom's /message endpoint exists
      if (response.status === 404 && !targetUrl.endsWith('/message') && !targetUrl.endsWith('/send')) {
        const altUrl = `${targetUrl.replace(/\/$/, '')}/message`;
        try {
          const retry = await fetch(altUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(15000),
          });
          if (retry.ok) {
            response = retry;
            targetUrl = altUrl;
          }
        } catch {
          // ignore retry failure and inspect original response
        }
      }

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        return {
          success: false,
          error: `Phone gateway error (HTTP ${response.status}): ${errorText.slice(0, 150) || response.statusText}`,
        };
      }

      return { success: true };
    } catch (err: any) {
      const msg = err?.message || 'Connection to phone gateway failed';
      return {
        success: false,
        error: `Could not send via phone gateway: ${msg}. Check Wi-Fi connection and gateway status on your phone.`,
      };
    }
  }

  async sendSingle(phone: string, message: string, contact?: Partial<Contact>): Promise<SmsDelivery> {
    const cleaned = this.cleanPhoneNumber(phone);
    if (!cleaned || cleaned.length < 5) {
      throw new BadRequestException('A valid recipient phone number is required.');
    }
    if (!message || !message.trim()) {
      throw new BadRequestException('Message content cannot be empty.');
    }

    const isSim = this.settings.simulated || !this.settings.gatewayUrl;
    const delivery = this.smsDeliveries.create({
      recipient: cleaned,
      contactName: contact ? `${contact.firstName || ''} ${contact.lastName || ''}`.trim() : null,
      company: contact?.company || null,
      message: message.trim(),
      status: 'pending',
      provider: isSim ? 'simulated' : 'phone_gateway',
    });

    const saved = await this.smsDeliveries.save(delivery);
    const result = await this.dispatchToPhone(cleaned, message.trim());

    saved.status = result.success ? (isSim ? 'simulated' : 'sent') : 'failed';
    saved.error = result.error || null;
    return this.smsDeliveries.save(saved);
  }

  async blast(
    templateText: string,
    contactIds: number[],
    batchId: string,
  ): Promise<{ total: number; sent: number; failed: number; skipped: number[]; results: SmsDelivery[] }> {
    if (!templateText || !templateText.trim()) {
      throw new BadRequestException('Message template content is required.');
    }
    if (!contactIds || !contactIds.length) {
      throw new BadRequestException('Please select at least one contact to message.');
    }

    const uniqueIds = [...new Set(contactIds)].slice(0, 100);
    const contactsList = await this.contacts.find({
      where: { id: In(uniqueIds) },
    });

    const isSim = this.settings.simulated || !this.settings.gatewayUrl;
    const results: SmsDelivery[] = [];
    const skipped: number[] = [];
    let sentCount = 0;
    let failedCount = 0;

    for (let i = 0; i < uniqueIds.length; i++) {
      const id = uniqueIds[i];
      const contact = contactsList.find(c => c.id === id);

      if (!contact || !contact.phone || contact.isSmsSubscribed === false) {
        skipped.push(id);
        continue;
      }

      const recipient = this.cleanPhoneNumber(contact.phone);
      if (!recipient || recipient.length < 5) {
        skipped.push(id);
        continue;
      }

      // Safe pacing delay between sending to protect SIM card from carrier anti-spam limits
      if (i > 0 && !isSim && this.settings.delaySeconds > 0) {
        await new Promise(resolve => setTimeout(resolve, this.settings.delaySeconds * 1000));
      }

      const personalizedMessage = this.templates.personalizePlainText(templateText, contact);
      const delivery = this.smsDeliveries.create({
        batchId,
        recipient,
        contactName: `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || null,
        company: contact.company || null,
        message: personalizedMessage,
        status: 'pending',
        provider: isSim ? 'simulated' : 'phone_gateway',
      });

      const saved = await this.smsDeliveries.save(delivery);
      const dispatchResult = await this.dispatchToPhone(recipient, personalizedMessage);

      if (dispatchResult.success) {
        saved.status = isSim ? 'simulated' : 'sent';
        sentCount++;
      } else {
        saved.status = 'failed';
        saved.error = dispatchResult.error || 'Failed to dispatch';
        failedCount++;
      }

      const finalized = await this.smsDeliveries.save(saved);
      results.push(finalized);
    }

    return {
      total: uniqueIds.length,
      sent: sentCount,
      failed: failedCount,
      skipped,
      results,
    };
  }
}
