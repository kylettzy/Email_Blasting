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

  async create(createCampaignDto: Partial<Campaign>, userId?: number): Promise<Campaign> {
    const campaign = this.campaignsRepository.create({ ...createCampaignDto, ...(userId ? { userId } : {}) });
    return this.campaignsRepository.save(campaign);
  }

  async findAll(userId?: number): Promise<Campaign[]> {
    return userId ? this.campaignsRepository.find({ where: { userId } }) : this.campaignsRepository.find();
  }

  async findOne(id: number, userId?: number): Promise<Campaign> {
    return this.campaignsRepository.findOne({ where: userId ? { id, userId } : { id } });
  }

  async update(id: number, updateCampaignDto: any, userId?: number): Promise<Campaign> {
    await this.campaignsRepository.update(userId ? { id, userId } : id, updateCampaignDto);
    return this.findOne(id, userId);
  }

  async remove(id: number, userId?: number): Promise<void> {
    await this.campaignsRepository.delete(userId ? { id, userId } : id);
  }
}
