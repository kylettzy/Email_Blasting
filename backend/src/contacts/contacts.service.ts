import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Contact } from './contact.entity';
import { parseContactsCsv } from './csv';

@Injectable()
export class ContactsService {
  constructor(
    @InjectRepository(Contact)
    private contactsRepository: Repository<Contact>,
  ) {}

  async create(createContactDto: Partial<Contact>, userId?: number): Promise<Contact> {
    this.requireContactFields(createContactDto);
    this.normalizeSource(createContactDto);
    const contact = this.contactsRepository.create({
      ...createContactDto,
      ...(userId ? { userId } : {}),
      email: createContactDto.email?.trim().toLowerCase() || null,
      phone: createContactDto.phone ? String(createContactDto.phone).trim().replace(/[^\d+]/g, '') || null : null,
      isSmsSubscribed: createContactDto.isSmsSubscribed !== undefined ? !!createContactDto.isSmsSubscribed : true,
    });
    return await this.contactsRepository.save(contact);
  }

  async findAll(userId?: number): Promise<Contact[]> {
    return userId ? this.contactsRepository.find({ where: { userId } }) : this.contactsRepository.find();
  }

  async exportCsv(userId: number, sourceType?: string, eventName?: string) {
    const all = await this.findAll(userId);
    let filtered = all;
    if (sourceType === 'individual') {
      filtered = all.filter((c) => c.sourceType !== 'event');
    } else if (sourceType === 'event') {
      filtered = all.filter((c) => c.sourceType === 'event');
      if (eventName && eventName.trim()) {
        const target = eventName.trim().toLowerCase();
        filtered = filtered.filter((c) => (c.eventName || '').trim().toLowerCase() === target);
      }
    }

    const escapeCsv = (value: string | null | undefined): string => {
      const str = value == null ? '' : String(value);
      if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = ['First Name', 'Last Name', 'Company', 'Position', 'Email', 'Phone', 'Event'];
    const lines = [
      headers.join(','),
      ...filtered.map((c) =>
        [
          escapeCsv(c.firstName),
          escapeCsv(c.lastName),
          escapeCsv(c.company),
          escapeCsv(c.position),
          escapeCsv(c.email),
          escapeCsv(c.phone),
          escapeCsv(c.sourceType === 'event' ? c.eventName : ''),
        ].join(','),
      ),
    ];

    const slug =
      sourceType === 'individual'
        ? 'individual'
        : sourceType === 'event'
          ? eventName?.trim()
            ? `event-${eventName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'selected'}`
            : 'events'
          : 'all';

    return {
      csv: lines.join('\r\n'),
      filename: `contacts-${slug}.csv`,
      count: filtered.length,
    };
  }

  async findOne(id: number, userId?: number): Promise<Contact> {
    return this.contactsRepository.findOne({ where: userId ? { id, userId } : { id } });
  }

  async update(id: number, updateContactDto: any, userId?: number): Promise<Contact> {
    const existing = await this.findOne(id, userId);
    if (!existing) throw new NotFoundException('Contact not found.');
    const merged = { ...existing, ...updateContactDto };
    this.requireContactFields(merged);
    this.normalizeSource(merged);
    for (const key of ['firstName', 'lastName', 'company']) {
      if (key in updateContactDto) updateContactDto[key] = merged[key];
    }
    if ('email' in updateContactDto) updateContactDto.email = updateContactDto.email?.trim().toLowerCase() || null;
    if ('phone' in updateContactDto) updateContactDto.phone = updateContactDto.phone ? String(updateContactDto.phone).trim().replace(/[^\d+]/g, '') || null : null;
    if ('isSmsSubscribed' in updateContactDto) updateContactDto.isSmsSubscribed = !!updateContactDto.isSmsSubscribed;
    updateContactDto.sourceType = merged.sourceType;
    updateContactDto.eventName = merged.eventName;
    await this.contactsRepository.update(userId ? { id, userId } : id, updateContactDto);
    return this.findOne(id, userId);
  }

  async remove(id: number, userId?: number): Promise<void> {
    await this.contactsRepository.delete(userId ? { id, userId } : id);
  }

  private requireContactFields(contact: Partial<Contact>) {
    for (const key of ['firstName', 'lastName', 'company']) {
      if (typeof contact[key] !== 'string' || !contact[key].trim()) {
        throw new BadRequestException('First name, Last name, and Company are required.');
      }
      contact[key] = contact[key].trim();
    }
  }

  private normalizeSource(contact: Partial<Contact>) {
    contact.sourceType = contact.sourceType === 'event' ? 'event' : 'individual';
    contact.eventName = String(contact.eventName || '').trim();
    if (contact.sourceType === 'event' && !contact.eventName) throw new BadRequestException('Event name is required for event contacts.');
    if (contact.sourceType === 'individual') contact.eventName = null;
  }

  async importCsv(csv: string, subscribed: boolean, sourceType = 'individual', eventName?: string, allowMissingDetails = false, userId?: number) {
    const parsed = parseContactsCsv(csv, allowMissingDetails);
    if (sourceType === 'event' && !String(eventName || '').trim()) {
      throw new BadRequestException('Event name is required when importing into one event.');
    }
    return this.contactsRepository.manager.transaction(async manager => {
      const repository = manager.getRepository(Contact);
      let imported = 0; let duplicates = 0;
      for (const item of parsed.contacts) {
        const { row, eventName: rowEventName, ...contact } = item;
        const source: Partial<Contact> = sourceType === 'csv'
          ? { sourceType: rowEventName ? 'event' : 'individual', eventName: rowEventName || null }
          : { sourceType, eventName };
        this.normalizeSource(source);
        const query = repository.createQueryBuilder('contact');
        if (contact.email) query.where('LOWER(contact.email) = :email', { email: contact.email });
        else if (contact.phone) query.where('contact.email IS NULL').andWhere('contact.phone = :phone', { phone: contact.phone });
        else query.where('contact.email IS NULL AND contact.phone IS NULL').andWhere('contact.firstName = :firstName AND contact.lastName = :lastName AND contact.company = :company AND contact.position = :position AND contact.sourceType = :sourceType AND COALESCE(contact.eventName, \'\') = :eventName', { ...contact, sourceType: source.sourceType, eventName: source.eventName || '' });
        if (userId) query.andWhere('contact.userId = :userId', { userId });
        if (await query.getOne()) { duplicates++; continue; }
        await repository.save(repository.create({
          ...contact,
          ...source,
          ...(userId ? { userId } : {}),
          isSubscribed: !!contact.email && subscribed,
          isSmsSubscribed: !!contact.phone && subscribed,
        }));
        imported++;
      }
      return { imported, duplicates, rejected: parsed.errors.length, errors: parsed.errors };
    });
  }
}
