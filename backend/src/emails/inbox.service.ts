import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { ImapFlow } from 'imapflow';
import { simpleParser, ParsedMail } from 'mailparser';
import { isEmail } from 'class-validator';
import { createHash } from 'crypto';
import { Delivery, MailboxCursor } from './delivery.entity';
import { MailerService } from './mailer.service';

export function replyRecipient(mail: ParsedMail, ownAddress: string): string | undefined {
  const sender = mail.from?.value[0]?.address?.toLowerCase();
  if (!sender || !isEmail(sender) || sender === ownAddress.toLowerCase()) return;
  if (/^(mailer-daemon|postmaster|no-?reply|do-?not-?reply)@/i.test(sender)) return;
  const headers = mail.headers;
  const auto = String(headers.get('auto-submitted') || '').toLowerCase();
  if (auto && auto !== 'no') return;
  if (headers.has('list') || headers.has('list-id') || headers.has('list-unsubscribe') || headers.has('x-auto-response-suppress')) return;
  if (/bulk|list|junk/i.test(String(headers.get('precedence') || ''))) return;
  if (/auto.{0,3}reply|automatic reply|out of (the )?office|delivery (status|failure)|undeliverable/i.test(mail.subject || '')) return;
  if (mail.headerLines.some(h => h.key === 'return-path' && /<>/.test(h.line))) return;
  const to = Array.isArray(mail.to) ? mail.to : mail.to ? [mail.to] : [];
  if (!to.some(value => value.value.some(address => address.address?.toLowerCase() === ownAddress.toLowerCase()))) return;
  return sender;
}

@Injectable()
export class InboxService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private busy = false;
  private lastCheck: string | null = null;
  private lastError = '';
  constructor(private config: ConfigService, private mailer: MailerService,
    @InjectRepository(MailboxCursor) private cursors: Repository<MailboxCursor>,
    @InjectRepository(Delivery) private deliveries: Repository<Delivery>) {}

  status() {
    return {
      enabled: this.config.get('AUTOREPLY_ENABLED') === 'true',
      configured: ['IMAP_HOST', 'IMAP_USER', 'IMAP_PASSWORD'].every(key => !!this.config.get(key)),
      mailbox: this.config.get('IMAP_USER') || '',
      replyText: this.config.get('AUTOREPLY_TEXT') || 'Thanks for contacting us. We’ll respond shortly.',
      lastCheck: this.lastCheck, lastError: this.lastError,
    };
  }
  onModuleInit() {
    if (process.env.VERCEL === '1') return;
    if (this.status().enabled) {
      this.timer = setInterval(() => void this.poll(), 60000);
      this.timer.unref();
      void this.poll();
    }
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  async poll() {
    if (this.busy || !this.status().enabled) return;
    if (!this.status().configured) { this.lastError = 'IMAP settings are incomplete.'; return; }
    this.busy = true;
    let client: ImapFlow | undefined;
    try {
      this.mailer.assertReady();
      const own = this.config.get<string>('IMAP_USER');
      const folder = this.config.get<string>('IMAP_FOLDER') || 'INBOX';
      client = new ImapFlow({ host: this.config.get('IMAP_HOST'), port: Number(this.config.get('IMAP_PORT') || 993),
        secure: true, auth: { user: own, pass: this.config.get('IMAP_PASSWORD') }, logger: false,
        connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000 });
      client.on('error', () => { this.lastError = 'Mailbox connection failed. Check IMAP settings.'; });
      await client.connect();
      const mailbox = await client.mailboxOpen(folder, { readOnly: true });
      const key = `${this.config.get('IMAP_HOST')}:${own}:${folder}`;
      let cursor = await this.cursors.findOne({ where: { mailbox: key } });
      if (!cursor || cursor.validity !== String(mailbox.uidValidity)) {
        // Baseline the inbox so enabling replies never sends to historical mail.
        await this.cursors.save({ mailbox: key, validity: String(mailbox.uidValidity), lastUid: mailbox.uidNext - 1 });
      } else if (mailbox.uidNext > cursor.lastUid + 1) {
        const end = Math.min(mailbox.uidNext - 1, cursor.lastUid + 100);
        const messages = await client.fetchAll(`${cursor.lastUid + 1}:${end}`, { uid: true, headers: true }, { uid: true });
        for (const message of messages.sort((a, b) => a.uid - b.uid)) {
          if (message.uid <= cursor.lastUid) continue;
          const mail = await simpleParser(message.headers || Buffer.alloc(0));
          const recipient = replyRecipient(mail, own);
          if (recipient) {
            const recent = await this.deliveries.findOne({ where: { recipient, kind: 'autoreply', createdAt: MoreThan(new Date(Date.now() - 86400000)) } });
            if (!recent) {
              const identity = createHash('sha256').update(`${key}:${mail.messageId || `${cursor.validity}:${message.uid}`}`).digest('hex');
              const escaped = this.status().replyText.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
              await this.mailer.send(`reply:${identity}`, recipient, `Automatic reply: ${(mail.subject || 'Your message').slice(0, 200)}`, escaped.replace(/\n/g, '<br>'), 'autoreply');
            }
          }
          cursor.lastUid = message.uid;
          await this.cursors.save(cursor);
        }
        cursor.lastUid = end;
        await this.cursors.save(cursor);
      }
      this.lastCheck = new Date().toISOString(); this.lastError = '';
    } catch {
      this.lastError = 'Inbox check failed. Verify IMAP credentials, TLS, and the EngineMailer sending domain.';
    } finally {
      if (client) { try { await client.logout(); } catch { client.close(); } }
      this.busy = false;
    }
  }
}
