const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DataSource } = require('typeorm');
const { ConfigService } = require('@nestjs/config');
const { simpleParser } = require('mailparser');
const { Delivery, MailboxCursor } = require('../dist/emails/delivery.entity');
const { Email } = require('../dist/emails/email.entity');
const { Contact } = require('../dist/contacts/contact.entity');
const { MailerService, SEND_URL } = require('../dist/emails/mailer.service');
const { TemplateService } = require('../dist/emails/utils/template.service');
const { replyRecipient, InboxService } = require('../dist/emails/inbox.service');
const { ImapFlow } = require('imapflow');
const { MailController } = require('../dist/emails/mail.controller');

test('Template personalization accepts friendly field names and escapes contact data', () => {
  const service = new TemplateService();
  const result = service.personalize('Dear {{ First Name }}, {{last_name}} from **{{company}}** works as {{position}}.', {
    firstName: '<Jane>', lastName: 'Doe', company: 'A&B', position: 'Director'
  });
  assert.equal(result, 'Dear &lt;Jane&gt;, Doe from <strong>A&amp;B</strong> works as Director.');
});

test('Blast controller ignores caller-supplied sender and passes authenticated account for provider routing', async () => {
  let received;
  const controller = new MailController({ blast: (...args) => { received = args; }, sendingStatus: async email => ({ sender: email }) }, { status: () => ({}) });
  await controller.blast({ emailId: 1, contactIds: [2], batchId: 'batch', senderEmail: 'spoof@example.test' }, { user: { email: 'signed-in@example.test' } });
  assert.equal(received[3], 'signed-in@example.test');
  assert.equal((await controller.status({ user: { email: 'signed-in@example.test' } })).sender, 'signed-in@example.test');
});

test('Mailer: API contract, personalization, subscription filtering, deduplication, failures, secret isolation', async () => {
  const db = await new DataSource({ type: 'sqlite', database: ':memory:', entities: [Delivery, Email, Contact], synchronize: true }).initialize();
  const originalFetch = global.fetch;
  const settings = { ENGINEMAILER_API_KEY: 'test-secret', ENGINEMAILER_SENDER_EMAIL: 'sender@example.test', ENGINEMAILER_DOMAIN_VERIFIED: 'true' };
  const config = new ConfigService(settings);
  const deliveries = db.getRepository(Delivery);
  const emails = db.getRepository(Email);
  const contacts = db.getRepository(Contact);
  const service = new MailerService(config, deliveries, emails, contacts, new TemplateService());
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ Result: { StatusCode: '200', TransactionID: 'tx-test' } }) };
  };
  try {
    const email = await emails.save({ subject: 'Hello {{firstName}}', content: 'Hello **{{company}}**' });
    const subscribed = await contacts.save({ email: 'one@example.test', firstName: 'One', company: 'Company' });
    const unsubscribed = await contacts.save({ email: 'two@example.test', isSubscribed: false });
    const result = await service.blast(email.id, [subscribed.id, subscribed.id, unsubscribed.id, 9999], 'batch-one', 'alice@example.test');
    assert.equal(result.results.length, 1);
    assert.deepEqual(result.skipped, [unsubscribed.id, 9999]);
    assert.equal(result.results[0].status, 'accepted');
    assert.equal(calls[0].url, SEND_URL);
    assert.equal(calls[0].options.headers.APIKey, 'test-secret');
    const body = JSON.parse(calls[0].options.body);
    assert.equal(body.ToEmail, subscribed.email);
    assert.equal(body.Subject, 'Hello One');
    assert.equal(body.SubmittedContent, 'Hello <strong>Company</strong>');
    assert.equal(body.CCEmails, undefined);
    assert.equal(body.SenderEmail, 'sender@example.test');
    assert.equal(service.status().sender, 'sender@example.test');
    assert.equal(service.status().ready, true);
    assert.match(service.status().verificationDetail, /configured/);
    await service.blast(email.id, [subscribed.id], 'batch-one', 'alice@example.test');
    assert.equal(calls.length, 1, 'Same batch must not send twice');
    await service.blast(email.id, [subscribed.id], 'batch-one', 'bob@example.test');
    assert.equal(calls.length, 1, 'The configured VTIC sender must deduplicate the same batch across VTIC logins');
    assert.equal(service.status().sender, 'sender@example.test');
    await service.blast(email.id, [subscribed.id], 'outside', 'user@other.test');
    await assert.rejects(() => service.blast(email.id, [subscribed.id], 'missing'), /logged-in/);
    assert.ok(!JSON.stringify(service.status()).includes('test-secret'));
    assert.ok(!JSON.stringify(await service.history()).includes('test-secret'));
    global.fetch = async () => ({ ok: true, json: async () => ({ Result: { StatusCode: '500', ErrorMessage: 'Rejected' } }) });
    assert.equal((await service.send('failure', subscribed.email, 'Subject', 'Content', 'blast')).status, 'failed');
    global.fetch = async () => { throw new Error('timeout'); };
    assert.equal((await service.send('timeout', subscribed.email, 'Subject', 'Content', 'blast')).status, 'unknown');
    settings.ENGINEMAILER_DOMAIN_VERIFIED = 'false';
    assert.equal(service.status().ready, false);
    assert.match(service.status().verificationDetail, /not enabled/);
    await assert.rejects(() => service.send('blocked', subscribed.email, 'Subject', 'Content', 'blast'), /Verify/);
    assert.equal(await deliveries.count(), 4);
  } finally { global.fetch = originalFetch; await db.destroy(); }
});

test('Inbox cursor: skips historical mail, persists progress, throttles repeat senders, does not mark mail read', async () => {
  const db = await new DataSource({ type: 'sqlite', database: ':memory:', entities: [Delivery, MailboxCursor], synchronize: true }).initialize();
  const deliveries = db.getRepository(Delivery);
  const cursors = db.getRepository(MailboxCursor);
  const originals = Object.fromEntries(['connect', 'mailboxOpen', 'fetchAll', 'logout'].map(key => [key, ImapFlow.prototype[key]]));
  let next = 10;
  let messages = [];
  const sent = [];
  ImapFlow.prototype.connect = async function () {};
  ImapFlow.prototype.mailboxOpen = async function (folder, options) { assert.equal(options.readOnly, true); return { uidNext: next, uidValidity: 1n }; };
  ImapFlow.prototype.fetchAll = async function () { return messages; };
  ImapFlow.prototype.logout = async function () {};
  const config = new ConfigService({ AUTOREPLY_ENABLED: 'true', IMAP_HOST: 'example.test', IMAP_USER: 'inbox@example.test', IMAP_PASSWORD: 'test-password' });
  const mailer = { assertReady() {}, async send(requestKey, recipient, subject, content, kind) {
    sent.push(recipient);
    return deliveries.save({ requestKey, recipient, subject, kind, status: 'accepted' });
  } };
  try {
    const watcher = new InboxService(config, mailer, cursors, deliveries);
    await watcher.poll();
    assert.equal((await cursors.find())[0].lastUid, 9);
    assert.equal(sent.length, 0);
    next = 12;
    messages = [10, 11].map(uid => ({ uid, headers: Buffer.from(`From: person@example.test\r\nTo: inbox@example.test\r\nSubject: Hello\r\nMessage-ID: <${uid}@example.test>\r\n\r\n`) }));
    await watcher.poll();
    assert.equal(sent.length, 1, 'Only one acknowledgement per sender within 24 hours');
    assert.equal((await cursors.find())[0].lastUid, 11);
    const restarted = new InboxService(config, mailer, cursors, deliveries);
    await restarted.poll();
    assert.equal(sent.length, 1, 'Restart must not repeat replies');
    assert.equal(restarted.status().lastError, '');
  } finally { Object.assign(ImapFlow.prototype, originals); await db.destroy(); }
});

test('Inbox replies: human mail allowed; loops, lists, bounces, self, and other inboxes excluded', async () => {
  const own = 'inbox@example.test';
  const parse = (extra = '', from = 'person@example.test', to = own, subject = 'Question') => simpleParser(`From: ${from}\r\nTo: ${to}\r\nSubject: ${subject}\r\n${extra}\r\nHello`);
  assert.equal(replyRecipient(await parse(), own), 'person@example.test');
  for (const extra of ['Auto-Submitted: auto-replied\r\n', 'List-Id: newsletter\r\n', 'Precedence: bulk\r\n', 'Return-Path: <>\r\n', 'X-Auto-Response-Suppress: All\r\n']) {
    assert.equal(replyRecipient(await parse(extra), own), undefined);
  }
  assert.equal(replyRecipient(await parse('', own), own), undefined);
  assert.equal(replyRecipient(await parse('', 'noreply@example.test'), own), undefined);
  assert.equal(replyRecipient(await parse('', 'person@example.test', 'other@example.test'), own), undefined);
  assert.equal(replyRecipient(await parse('', 'person@example.test', own, 'Automatic reply: Hello'), own), undefined);
});


test('Gmail OAuth binds account and state, encrypts tokens, formats mail and routes without EngineMailer', async () => {
  const { GmailService, GmailConnection, GmailOAuthState } = require('../dist/emails/gmail.service');
  const { createHash } = require('crypto');
  const db = await new DataSource({ type: 'sqlite', database: ':memory:', entities: [GmailConnection, GmailOAuthState, Delivery, Email, Contact], synchronize: true }).initialize();
  const settings = { GMAIL_CLIENT_ID: 'client', GMAIL_CLIENT_SECRET: 'private-secret', GMAIL_REDIRECT_URI: 'http://127.0.0.1:3001/app/mail', GMAIL_TOKEN_ENCRYPTION_KEY: 'ab'.repeat(32) };
  const gmail = new GmailService(new ConfigService(settings), db.getRepository(GmailConnection), db.getRepository(GmailOAuthState));
  const originalFetch = global.fetch; let responses = []; const calls = [];
  global.fetch = async (url, options) => { calls.push({ url, options }); assert.ok(responses.length, 'Unexpected provider request'); return new Response(JSON.stringify(responses.shift()), { headers: { 'Content-Type': 'application/json' } }); };
  const email = 'tester@gmail.com';
  const tokens = { access_token: 'access-private', refresh_token: 'refresh-private', scope: 'openid email https://www.googleapis.com/auth/gmail.send' };
  const begin = async () => new URL((await gmail.connect(1, email)).url).searchParams;
  try {
    await assert.rejects(() => gmail.assertReady(email), /Connect/);
    await assert.rejects(() => gmail.connect(1, 'person@vtic.ph'), /VTIC/);
    let params = await begin(); const state = params.get('state');
    assert.equal(params.get('access_type'), 'offline');
    assert.equal(params.get('code_challenge_method'), 'S256');
    assert.ok(!params.get('scope').includes('gmail.readonly'));
    await assert.rejects(() => gmail.complete(2, email, 'code', state), /another account/);
    responses = [tokens, { email: 'wrong@gmail.com', email_verified: true }];
    await assert.rejects(() => gmail.complete(1, email, 'code', state), /same Gmail/);
    assert.equal(await db.getRepository(GmailConnection).count(), 0);
    await assert.rejects(() => gmail.complete(1, email, 'code', state), /expired/);
    params = await begin();
    await db.getRepository(GmailOAuthState).update({ hash: createHash('sha256').update(params.get('state')).digest('hex') }, { expires: Date.now() - 1000 });
    await assert.rejects(() => gmail.complete(1, email, 'code', params.get('state')), /expired/);
    params = await begin(); responses = [tokens, { email, email_verified: true }];
    await gmail.complete(1, email, 'code', params.get('state'));
    const saved = await db.getRepository(GmailConnection).findOneBy({ email });
    assert.ok(!saved.refreshToken.includes('refresh-private'));
    assert.equal(gmail.unseal(saved.refreshToken, email), 'refresh-private');
    assert.throws(() => gmail.unseal(saved.refreshToken, 'other@gmail.com'));
    assert.deepEqual(await gmail.status(email), { configured: true, connected: true });
    assert.ok(!JSON.stringify(await gmail.status(email)).includes('private'));
    const service = new MailerService(new ConfigService(settings), db.getRepository(Delivery), db.getRepository(Email), db.getRepository(Contact), new TemplateService(), gmail);
    assert.equal((await service.sendingStatus(email)).provider, 'Gmail');
    assert.equal((await service.sendingStatus(email)).ready, true);
    const template = await db.getRepository(Email).save({ subject: 'Hello {{firstName}} – café', content: '<p>Hello **{{company}}**</p>' });
    const contact = await db.getRepository(Contact).save({ email: 'recipient@example.test', firstName: 'Jane', company: 'ACME', isSubscribed: true });
    responses = [{ access_token: 'send-token' }, { id: 'gmail-message-id' }];
    const result = await service.blast(template.id, [contact.id], 'gmail-batch', email);
    assert.equal(result.results[0].status, 'accepted');
    assert.equal(calls.at(-1).url, 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
    const raw = JSON.parse(calls.at(-1).options.body).raw;
    const parsed = await simpleParser(Buffer.from(raw, 'base64url'));
    assert.equal(parsed.from.value[0].address, email);
    assert.equal(parsed.to.value[0].address, contact.email);
    assert.equal(parsed.subject, 'Hello Jane – café');
    assert.equal(parsed.html, '<p>Hello <strong>ACME</strong></p>');
    const before = calls.length;
    await service.blast(template.id, [contact.id], 'gmail-batch', email);
    assert.equal(calls.length, before);
    await assert.rejects(() => gmail.send(email, contact.email, 'Hi\r\nBcc: evil@example.test', 'body'), /headers/);
    await gmail.disconnect(2, email);
    assert.equal((await gmail.status(email)).connected, true);
    await gmail.disconnect(1, email);
    assert.equal((await gmail.status(email)).connected, false);
    await assert.rejects(() => service.blast(template.id, [contact.id], 'new', email), /Connect/);
    assert.ok(calls.every(call => call.url !== SEND_URL));
  } finally { global.fetch = originalFetch; await db.destroy(); }
});
