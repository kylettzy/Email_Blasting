import { Controller, Get, Post, Body, Param, Put, Delete, Request, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CampaignsService } from './campaigns.service';
import { Campaign } from './campaign.entity';

@UseGuards(AuthGuard('jwt'))
@Controller('campaigns')
export class CampaignsController {
  constructor(private campaignsService: CampaignsService) {}

  @Get()
  findAll(@Request() req): Promise<Campaign[]> {
    return this.campaignsService.findAll(req.user.userId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req): Promise<Campaign> {
    return this.campaignsService.findOne(+id, req.user.userId);
  }

  @Post()
  create(@Body() createCampaignDto: any, @Request() req): Promise<Campaign> {
    return this.campaignsService.create(createCampaignDto, req.user.userId);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateCampaignDto: any, @Request() req): Promise<Campaign> {
    return this.campaignsService.update(+id, updateCampaignDto, req.user.userId);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req): Promise<void> {
    return this.campaignsService.remove(+id, req.user.userId);
  }
}
