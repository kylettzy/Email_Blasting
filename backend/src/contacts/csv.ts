import { BadRequestException } from '@nestjs/common';
import { isEmail } from 'class-validator';

// RFC-style quoted CSV: escaped quotes, embedded commas/newlines, CRLF, and BOM.
export function parseContactsCsv(source: string, allowMissingDetails = false) {
  if (Buffer.byteLength(source, 'utf8') > 1024 * 1024) throw new BadRequestException('CSV must be 1 MB or smaller.');
  source = source.replace(/^\uFEFF/, '');
  const rows: string[][] = []; let row: string[] = []; let field = ''; let quoted = false; let closed = false;
  const finishField = () => { row.push(field.trim()); field = ''; closed = false; };
  const finishRow = () => { finishField(); if (row.some(value => value)) rows.push(row); row = []; if (rows.length > 1001) throw new BadRequestException('Import up to 1,000 contacts at a time.'); };
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else field += c;
    } else if (c === ',') finishField();
    else if (c === '\n' || c === '\r') { if (c === '\r' && source[i + 1] === '\n') i++; finishRow(); }
    else if (c === '"') { if (field.trim() || closed) throw new BadRequestException('Invalid quote in CSV.'); field = ''; quoted = true; }
    else if (closed) { if (!/\s/.test(c)) throw new BadRequestException('Unexpected text after closing quote.'); }
    else field += c;
  }
  if (quoted) throw new BadRequestException('CSV contains an unclosed quoted field.');
  if (field || row.length || closed) finishRow();
  if (rows.length < 2) throw new BadRequestException('CSV must contain a header and at least one contact.');
  const aliases = {
    firstname: 'firstName',
    lastname: 'lastName',
    company: 'company',
    position: 'position',
    email: 'email',
    emailaddress: 'email',
    phone: 'phone',
    phonenumber: 'phone',
    mobile: 'phone',
    mobilenumber: 'phone',
    tel: 'phone',
    cell: 'phone',
    contactnumber: 'phone',
    event: 'eventName',
    eventname: 'eventName',
  };
  const headers = rows[0].map(value => aliases[value.toLowerCase().replace(/[\s_-]/g, '')] as string | undefined);
  const known = headers.filter(Boolean);
  if (known.length === 0) throw new BadRequestException('CSV must contain at least one recognized contact column.');
  if (!allowMissingDetails) {
    for (const required of ['firstName', 'lastName', 'company']) {
      if (!headers.includes(required)) throw new BadRequestException(`Missing column: ${required}. Use First name, Last Name, Company, and optionally Position, Email, and Phone.`);
    }
  }
  if (new Set(known).size !== known.length) throw new BadRequestException('CSV contains duplicate columns.');
  const contacts: { row: number; firstName: string; lastName: string; company: string; position: string; email: string | null; phone: string | null; eventName: string }[] = [];
  const errors: { row: number; message: string }[] = [];
  rows.slice(1).forEach((values, index) => {
    const number = index + 2;
    if (values.length !== headers.length) { errors.push({ row: number, message: 'Column count does not match the header.' }); return; }
    const item = { row: number, firstName: '', lastName: '', company: '', position: '', email: null as string | null, phone: null as string | null, eventName: '' };
    headers.forEach((key, i) => { if (key) item[key] = values[i]; });
    item.email = item.email?.trim().toLowerCase() || null;
    item.phone = item.phone ? String(item.phone).trim().replace(/[^\d+]/g, '') || null : null;
    if (!allowMissingDetails && (!item.firstName || !item.lastName || !item.company)) { errors.push({ row: number, message: 'First name, Last name, and Company are required.' }); return; }
    if (allowMissingDetails && !item.firstName && !item.lastName && !item.company && !item.position && !item.email && !item.phone) { errors.push({ row: number, message: 'Row has no contact details.' }); return; }
    if (values.some(value => value.length > 500)) { errors.push({ row: number, message: 'Fields must be 500 characters or fewer.' }); return; }
    if (item.email && !isEmail(item.email)) { errors.push({ row: number, message: 'Invalid email address.' }); return; }
    contacts.push(item);
  });
  return { contacts, errors };
}

