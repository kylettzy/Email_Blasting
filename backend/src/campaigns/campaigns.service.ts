import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Campaign } from './campaign.entity';

@Injectable()
export class CampaignsService {
  constructor(
    @InjectRepository(Campaign)
    private campaignsRepository: Repository<Campaign>,
  ) {}

  async create(createCampaignDto: Partial<Campaign>): Promise<Campaign> {
    const campaign = this.campaignsRepository.create(createCampaignDto);
    return this.campaignsRepository.save(campaign);
  }

  async findAll(): Promise<Campaign[]> {
    return this.campaignsRepository.find();
  }

  async findOne(id: number): Promise<Campaign> {
    return this.campaignsRepository.findOne({ where: { id } });
  }

  async update(id: number, updateCampaignDto: any): Promise<Campaign> {
    await this.campaignsRepository.update(id, updateCampaignDto);
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    await this.campaignsRepository.delete(id);
  }
}
