import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Controller, Get, Post, Body, Param, Put, Delete } from '@nestjs/common';
import { CampaignsService } from './campaigns.service';
import { Campaign } from './campaign.entity';

@UseGuards(AuthGuard('jwt'))
@Controller('campaigns')
export class CampaignsController {
  constructor(private campaignsService: CampaignsService) {}

  @Get()
  findAll(): Promise<Campaign[]> {
    return this.campaignsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<Campaign> {
    return this.campaignsService.findOne(+id);
  }

  @Post()
  create(@Body() createCampaignDto: any): Promise<Campaign> {
    return this.campaignsService.create(createCampaignDto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateCampaignDto: any): Promise<Campaign> {
    return this.campaignsService.update(+id, updateCampaignDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string): Promise<void> {
    return this.campaignsService.remove(+id);
  }
}
