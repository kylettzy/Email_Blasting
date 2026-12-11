import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Automation } from './automation.entity';
import { CreateAutomationDto } from './dto/create-automation.dto';

@Injectable()
export class AutomationsService {
  constructor(
    @InjectRepository(Automation)
    private automationsRepository: Repository<Automation>,
  ) {}

  async create(createAutomationDto: CreateAutomationDto, userId?: number): Promise<Automation> {
    const automation = this.automationsRepository.create({ ...createAutomationDto, ...(userId ? { userId } : {}) });
    return await this.automationsRepository.save(automation);
  }

  async findAll(userId?: number): Promise<Automation[]> {
    return userId ? this.automationsRepository.find({ where: { userId } }) : this.automationsRepository.find();
  }

  async findOne(id: number, userId?: number): Promise<Automation> {
    return this.automationsRepository.findOne({ where: userId ? { id, userId } : { id } });
  }

  async update(id: number, updateAutomationDto: any, userId?: number): Promise<Automation> {
    await this.automationsRepository.update(userId ? { id, userId } : id, updateAutomationDto);
    return this.findOne(id, userId);
  }

  async remove(id: number, userId?: number): Promise<void> {
    await this.automationsRepository.delete(userId ? { id, userId } : id);
  }
}
