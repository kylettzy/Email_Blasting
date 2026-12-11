import { Controller, Get, Post, Body, Param, Put, Delete, Request, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AutomationsService } from './automations.service';
import { Automation } from './automation.entity';

@UseGuards(AuthGuard('jwt'))
@Controller('automations')
export class AutomationsController {
  constructor(private automationsService: AutomationsService) {}

  @Get()
  findAll(@Request() req): Promise<Automation[]> {
    return this.automationsService.findAll(req.user.userId);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @Request() req): Promise<Automation> {
    return this.automationsService.findOne(+id, req.user.userId);
  }

  @Post()
  create(@Body() createAutomationDto: any, @Request() req): Promise<Automation> {
    return this.automationsService.create(createAutomationDto, req.user.userId);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateAutomationDto: any, @Request() req): Promise<Automation> {
    return this.automationsService.update(+id, updateAutomationDto, req.user.userId);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req): Promise<void> {
    return this.automationsService.remove(+id, req.user.userId);
  }
}
