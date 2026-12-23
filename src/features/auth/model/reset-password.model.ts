import { IsString } from 'class-validator';
import { PasswordModel } from './password.model';
import { ApiProperty } from '@nestjs/swagger';

export class ResetPasswordModel extends PasswordModel {
  @ApiProperty({ type: 'string', required: true })
  @IsString()
  token!: string;
}
