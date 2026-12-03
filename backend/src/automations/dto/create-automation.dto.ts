import { IsString, IsOptional } from 'class-validator';

export class CreateAutomationDto {
  @IsString()
  name: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsOptional()
  isActive?: boolean;
}