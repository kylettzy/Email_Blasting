import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Column, Entity, PrimaryColumn, Repository, LessThan } from 'typeorm';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { isEmail } from 'class-validator';

const SCOPE = 'https://www.googleapis.com/auth/gmail.send';
export const isGmail = (email: string) => /@(gmail|googlemail)\.com$/i.test(email || '');
@Entity('gmail_connections')
export class GmailConnection {
  @PrimaryColumn() email: string;
  @Column() userId: number;
  @Column() refreshToken: string;
}
@Entity('gmail_oauth_states')
export class GmailOAuthState {
  @PrimaryColumn() hash: string;
  @Column() userId: number;
  @Column() email: string;
  @Column() verifier: string;
  @Column() expires: number;
}
@Injectable()
export class GmailService {
  constructor(private config: ConfigService,
    @InjectRepository(GmailConnection) private connections: Repository<GmailConnection>,
    @InjectRepository(GmailOAuthState) private states: Repository<GmailOAuthState>) {}
  configured() { return !!this.config.get('GMAIL_CLIENT_ID') && !!this.config.get('GMAIL_CLIENT_SECRET') && /^[a-f0-9]{64}$/i.test(this.config.get('GMAIL_TOKEN_ENCRYPTION_KEY') || '') && !!this.config.get('GMAIL_REDIRECT_URI'); }
  async status(email: string) { return { configured: this.configured(), connected: !!await this.connections.findOneBy({ email }) }; }
  encryptionKey() {
    const key = this.config.get<string>('GMAIL_TOKEN_ENCRYPTION_KEY') || '';
    if (!/^[a-f0-9]{64}$/i.test(key)) throw new ServiceUnavailableException('Configure Gmail token encryption in backend/.env.');
    return Buffer.from(key, 'hex');
  }
  seal(token: string, email: string) {
    const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', this.encryptionKey(), iv);
    cipher.setAAD(Buffer.from(email));
    const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
  }
  unseal(token: string, email: string) {
    const bytes = Buffer.from(token, 'base64'); const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey(), bytes.subarray(0, 12));
    decipher.setAAD(Buffer.from(email)); decipher.setAuthTag(bytes.subarray(12, 28));
    return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
  }
  async connect(userId: number, email: string) {
    if (!isGmail(email)) throw new BadRequestException('Gmail connection is for Gmail accounts. VTIC accounts use EngineMailer.');
    if (!this.configured()) throw new ServiceUnavailableException('Configure GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET and GMAIL_REDIRECT_URI in backend/.env first.');
    const state = randomBytes(32).toString('base64url'); const verifier = randomBytes(48).toString('base64url');
    await this.states.delete({ expires: LessThan(Date.now()) });
    await this.states.save({ hash: createHash('sha256').update(state).digest('hex'), userId, email, verifier, expires: Date.now() + 600000 });
    const params = new URLSearchParams({ client_id: this.config.get('GMAIL_CLIENT_ID'), redirect_uri: this.config.get('GMAIL_REDIRECT_URI'), response_type: 'code', scope: `openid email ${SCOPE}`, access_type: 'offline', prompt: 'consent', login_hint: email, state, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' });
    return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params}` };
  }
  async token(params: Record<string, string>) {
    let response: globalThis.Response;
    try { response = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ ...params, client_id: this.config.get('GMAIL_CLIENT_ID'), client_secret: this.config.get('GMAIL_CLIENT_SECRET') }), signal: AbortSignal.timeout(20000), redirect: 'error' }); }
    catch { throw new ServiceUnavailableException('Google authorization is unavailable. Try connecting Gmail again.'); }
    if (!response.ok) throw new ServiceUnavailableException('Gmail authorization expired or was rejected. Reconnect Gmail and check OAuth settings.');
    const data = await response.json() as any;
    if (!data.access_token) throw new ServiceUnavailableException('Google returned no access token. Reconnect Gmail.');
    return data;
  }
  async complete(userId: number, email: string, code: string, state: string) {
    const hash = createHash('sha256').update(state).digest('hex');
    const pending = await this.states.findOneBy({ hash, userId, email });
    if (!pending || pending.expires < Date.now()) throw new BadRequestException('Gmail connection expired or belongs to another account. Start again.');
    const consumed = await this.states.delete({ hash, userId });
    if (!consumed.affected) throw new BadRequestException('Gmail connection has already been used. Start again.');
    const tokens = await this.token({ code, code_verifier: pending.verifier, grant_type: 'authorization_code', redirect_uri: this.config.get('GMAIL_REDIRECT_URI') });
    if (!String(tokens.scope || '').split(' ').includes(SCOPE)) throw new BadRequestException('Allow the Gmail sending permission to connect.');
    const response = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${tokens.access_token}` }, signal: AbortSignal.timeout(20000), redirect: 'error' });
    if (!response.ok) throw new BadRequestException('Could not verify your Google email.');
    const identity = await response.json() as any;
    if (identity.email_verified !== true || String(identity.email).toLowerCase() !== email.toLowerCase()) throw new BadRequestException('Choose the same Gmail address you used to log in to this website.');
    if (!tokens.refresh_token) throw new BadRequestException('Google did not grant offline access. Reconnect and approve access.');
    await this.connections.save({ email, userId, refreshToken: this.seal(tokens.refresh_token, email) });
    return { connected: true };
  }
  async disconnect(userId: number, email: string) { await this.connections.delete({ userId, email }); return { connected: false }; }
  async assertReady(email: string) {
    if (!this.configured() || !(await this.status(email)).connected) throw new ServiceUnavailableException('Connect your Gmail account in Email Center before sending.');
  }
  async send(email: string, recipient: string, subject: string, html: string) {
    if (!isGmail(email) || !isEmail(email) || !isEmail(recipient) || /[\r\n]/.test(email + recipient + subject)) throw new BadRequestException('Invalid email headers.');
    const connection = await this.connections.findOneBy({ email });
    if (!connection) throw new ServiceUnavailableException('Connect Gmail before sending.');
    const tokens = await this.token({ grant_type: 'refresh_token', refresh_token: this.unseal(connection.refreshToken, email) });
    const raw = Buffer.from([`From: ${email}`, `To: ${recipient}`, `Subject: =?UTF-8?B?${Buffer.from(subject).toString('base64')}?=`, 'MIME-Version: 1.0', 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', Buffer.from(html).toString('base64').match(/.{1,76}/g)?.join('\r\n') || ''].join('\r\n')).toString('base64url');
    const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', { method: 'POST', headers: { Authorization: `Bearer ${tokens.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ raw }), signal: AbortSignal.timeout(20000), redirect: 'error' });
    if (!response.ok) return { accepted: false, id: '' };
    const data = await response.json() as any;
    return { accepted: !!data.id, id: String(data.id || '') };
  }
}
