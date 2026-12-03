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

  async create(createAutomationDto: CreateAutomationDto): Promise<Automation> {
    const automation = this.automationsRepository.create(createAutomationDto);
    return await this.automationsRepository.save(automation);
  }

  async findAll(): Promise<Automation[]> {
    return this.automationsRepository.find();
  }

  async findOne(id: number): Promise<Automation> {
    return this.automationsRepository.findOne({ where: { id } });
  }

  async update(id: number, updateAutomationDto: any): Promise<Automation> {
    await this.automationsRepository.update(id, updateAutomationDto);
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    await this.automationsRepository.delete(id);
  }
}
