import { Controller, Get, Headers, Injectable, Post, Body, Module, ServiceUnavailableException, UnauthorizedException, BadGatewayException, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard } from '@nestjs/passport';

type ViberMessage = {
  event?: string;
  message_token?: number;
  sender?: { id?: string; name?: string };
  message?: { type?: string; text?: string };
};

@Injectable()
export class ViberService {
  private processed = new Set<string>();
  constructor(private config: ConfigService) {}

  status() {
    const token = this.config.get<string>('VIBER_BOT_TOKEN')?.trim();
    const webhook = this.config.get<string>('VIBER_WEBHOOK_URL')?.trim();
    return {
      configured: Boolean(token && webhook),
      webhookConfigured: Boolean(webhook),
      aiConfigured: Boolean(this.config.get<string>('DEEPSEEK_API_KEY')?.trim()),
      webhookUrl: webhook || null,
    };
  }

  private token() {
    const token = this.config.get<string>('VIBER_BOT_TOKEN')?.trim();
    if (!token) throw new ServiceUnavailableException('Add VIBER_BOT_TOKEN to backend/.env.');
    return token;
  }

  async configureWebhook() {
    const token = this.token();
    const webhook = this.config.get<string>('VIBER_WEBHOOK_URL')?.trim();
    if (!webhook || !/^https:\/\//i.test(webhook)) throw new ServiceUnavailableException('VIBER_WEBHOOK_URL must be a public HTTPS URL.');
    const response = await fetch('https://chatapi.viber.com/pa/set_webhook', {
      method: 'POST',
      headers: { 'X-Viber-Auth-Token': token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: webhook, event_types: ['delivered', 'seen', 'failed', 'subscribed', 'unsubscribed', 'conversation_started', 'message'] }),
      signal: AbortSignal.timeout(15000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.status !== 0) throw new BadGatewayException(`Viber webhook setup failed: ${data.status_message || response.statusText}`);
    return data;
  }

  async answer(event: ViberMessage, authToken?: string) {
    const token = this.token();
    if (authToken !== token) throw new UnauthorizedException('Invalid Viber webhook token.');
    if (event.event !== 'message' || event.message?.type !== 'text' || !event.sender?.id || !event.message.text?.trim()) return { ignored: true };
    const dedupeKey = String(event.message_token || `${event.sender.id}:${event.message.text}`);
    if (this.processed.has(dedupeKey)) return { duplicate: true };
    this.processed.add(dedupeKey);
    if (this.processed.size > 1000) this.processed = new Set(Array.from(this.processed).slice(-500));
    const key = this.config.get<string>('DEEPSEEK_API_KEY')?.trim();
    if (!key) throw new ServiceUnavailableException('Add DEEPSEEK_API_KEY to backend/.env for AI replies.');
    const response = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: this.config.get<string>('DEEPSEEK_MODEL') || 'deepseek-flash',
        max_tokens: 700,
        messages: [
          { role: 'system', content: 'You are the Visible Marketing Viber assistant. Answer customer inquiries clearly and politely in plain text. Keep replies under 700 characters. If you do not know an answer, say that a team member will follow up. Never invent prices, schedules, policies or commitments.' },
          { role: 'user', content: event.message.text.trim().slice(0, 4000) },
        ],
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new BadGatewayException('DeepSeek could not answer the Viber inquiry.');
    const data = await response.json() as any;
    const text = String(data.choices?.[0]?.message?.content || '').trim().slice(0, 700);
    if (!text) throw new BadGatewayException('DeepSeek returned an empty Viber reply.');
    const send = await fetch('https://chatapi.viber.com/pa/send_message', {
      method: 'POST',
      headers: { 'X-Viber-Auth-Token': token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ receiver: event.sender.id, min_api_version: 1, sender: { name: 'Visible Marketing' }, type: 'text', text: text }),
      signal: AbortSignal.timeout(15000),
    });
    const sendData = await send.json().catch(() => ({}));
    if (!send.ok || sendData.status !== 0) throw new BadGatewayException('Viber rejected the automatic reply.');
    return { replied: true };
  }
}

@Controller('integrations/viber')
export class ViberController {
  constructor(private viber: ViberService) {}
  @Get('status') @UseGuards(AuthGuard('jwt')) status() { return this.viber.status(); }
  @Post('setup') @UseGuards(AuthGuard('jwt')) setup() { return this.viber.configureWebhook(); }
  @Post('webhook') webhook(@Body() body: ViberMessage, @Headers('x-viber-auth-token') token?: string) { return this.viber.answer(body, token); }
}

@Module({ controllers: [ViberController], providers: [ViberService], exports: [ViberService] })
export class ViberModule {}
