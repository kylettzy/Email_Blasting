import { IsString, IsOptional } from 'class-validator';

export class CreateEmailDto {
  @IsString()
  subject: string;

  @IsString()
  content: string;

  @IsString()
  @IsOptional()
  fromName?: string;

  @IsString()
  @IsOptional()
  fromEmail?: string;
}