const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DataSource } = require('typeorm');
const { Contact } = require('../dist/contacts/contact.entity');
const { ContactsService } = require('../dist/contacts/contacts.service');
const { parseContactsCsv } = require('../dist/contacts/csv');

test('CSV parses BOM, reordered headers, commas, quoted newlines, escaped quotes and invalid rows', () => {
  const result = parseContactsCsv('\uFEFFCompany,First name,Position,Last Name,Email\r\n"Example, Inc.",Jane,"Team ""Lead""\nSales",Smith,JANE@example.com\r\nCompany,Bad,Role,Email,not-an-email\r\n');
  assert.equal(result.contacts[0].company, 'Example, Inc.');
  assert.equal(result.contacts[0].position, 'Team "Lead"\nSales');
  assert.equal(result.contacts[0].email, 'jane@example.com');
  assert.equal(result.errors[0].row, 3);
  assert.equal(result.contacts.length, 1);
  assert.throws(() => parseContactsCsv('First name,Last Name,Company,Position\n"unclosed'), /unclosed/);
  assert.throws(() => parseContactsCsv('First name,Last Name\nA,B'), /Missing column/);
  assert.equal(parseContactsCsv('First name,Last Name,Company\nA,B,C').contacts[0].position, '');
  assert.equal(parseContactsCsv('First name,Last Name,Company,Position\nA,B,C,').contacts.length, 1);
  assert.equal(parseContactsCsv('First name,Last Name,Company,Event Name\nA,B,C,Expo 2026').contacts[0].eventName, 'Expo 2026');
  for (const row of [',B,C', 'A, ,C', 'A,B,']) {
    const invalid = parseContactsCsv('First name,Last Name,Company\n' + row);
    assert.equal(invalid.contacts.length, 0);
    assert.match(invalid.errors[0].message, /required/);
  }
  assert.throws(() => parseContactsCsv('First name,Last Name,Company,Position,Email,Email\nA,B,C,D,E,F'), /duplicate columns/);
  assert.throws(() => parseContactsCsv('First name,Last Name,Company,Position\n' + 'A,B,C,D\n'.repeat(1001)), /1,000/);
});

test('CSV import persists position, accepts no email, skips duplicates, preserves existing records and subscription status', async () => {
  const db = await new DataSource({ type: 'sqlite', database: ':memory:', entities: [Contact], synchronize: true }).initialize();
  try {
    const repo = db.getRepository(Contact);
    const service = new ContactsService(repo);
    await assert.rejects(() => service.create({ firstName: 'A', lastName: 'B', company: ' ' }), /required/);
    const manual = await service.create({ firstName: ' A ', lastName: 'B', company: 'C' });
    assert.equal(manual.firstName, 'A');
    assert.equal(manual.sourceType, 'individual');
    await assert.rejects(() => service.create({ firstName: 'A', lastName: 'B', company: 'C', sourceType: 'event' }), /Event name/);
    await assert.rejects(() => service.update(manual.id, { lastName: '' }), /required/);
    await service.update(manual.id, { position: '' });
    await repo.save({ email: 'EXISTING@example.com', firstName: 'Original', isSubscribed: false });
    const csv = 'First name,Last Name,Company,Position,Email\nNew,Person,Acme,Manager,new@example.com\nDuplicate,Person,Acme,Manager,NEW@example.com\nChanged,Person,Acme,Manager,existing@example.com\nNo,Email,Acme,Director,\nOther,Person,Other,Sales,\nBad,Address,Acme,Role,bad\n';
    const report = await service.importCsv(csv, true);
    assert.deepEqual({ imported: report.imported, duplicates: report.duplicates, rejected: report.rejected }, { imported: 3, duplicates: 2, rejected: 1 });
    const saved = await repo.findOneBy({ email: 'new@example.com' });
    assert.equal(saved.position, 'Manager'); assert.equal(saved.isSubscribed, true);
    const original = await repo.findOneBy({ email: 'EXISTING@example.com' });
    assert.equal(original.firstName, 'Original'); assert.equal(original.isSubscribed, false);
    const noEmail = await repo.findOneBy({ firstName: 'No' });
    assert.equal(noEmail.email, null); assert.equal(noEmail.isSubscribed, false);
    const eventReport = await service.importCsv('First name,Last Name,Company,Email\nEvent,Guest,VTIC,event@example.com', true, 'event', 'Technology Summit 2026');
    assert.equal(eventReport.imported, 1);
    const eventContact = await repo.findOneBy({ email: 'event@example.com' });
    assert.equal(eventContact.sourceType, 'event'); assert.equal(eventContact.eventName, 'Technology Summit 2026');
    const mixedReport = await service.importCsv('First name,Last Name,Company,Email,Event Name\nCSV,Guest,VTIC,csv-event@example.com,CSV Expo\nCSV,Individual,VTIC,csv-person@example.com,', true, 'csv');
    assert.equal(mixedReport.imported, 2);
    assert.equal((await repo.findOneBy({ email: 'csv-event@example.com' })).eventName, 'CSV Expo');
    assert.equal((await repo.findOneBy({ email: 'csv-person@example.com' })).sourceType, 'individual');
    const again = await service.importCsv(csv, true);
    assert.equal(again.imported, 0); assert.equal(again.duplicates, 5);
    const four = await service.importCsv('First name,Last Name,Company,Position\nOnly,Four,Company,Engineer', false);
    assert.equal(four.imported, 1);
    await service.importCsv('First name,Last Name,Company,Position,Email\nUnsubscribed,Person,Company,Role,optout@example.com', false);
    assert.equal((await repo.findOneBy({ email: 'optout@example.com' })).isSubscribed, false);
  } finally { await db.destroy(); }
});
