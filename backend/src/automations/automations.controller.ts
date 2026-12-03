import { UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Controller, Get, Post, Body, Param, Put, Delete } from '@nestjs/common';
import { AutomationsService } from './automations.service';
import { Automation } from './automation.entity';

@UseGuards(AuthGuard('jwt'))
@Controller('automations')
export class AutomationsController {
  constructor(private automationsService: AutomationsService) {}

  @Get()
  findAll(): Promise<Automation[]> {
    return this.automationsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string): Promise<Automation> {
    return this.automationsService.findOne(+id);
  }

  @Post()
  create(@Body() createAutomationDto: any): Promise<Automation> {
    return this.automationsService.create(createAutomationDto);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateAutomationDto: any): Promise<Automation> {
    return this.automationsService.update(+id, updateAutomationDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string): Promise<void> {
    return this.automationsService.remove(+id);
  }
}
