import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MinLength, MaxLength } from 'class-validator';
import * as argon2 from 'argon2';

export abstract class PasswordModel {
  @ApiProperty({
    type: 'string',
    example: 'example123',
    minLength: 8,
    maxLength: 32,
    required: true,
    description: 'The password of the user',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(32)
  password!: string;

  async getPasswordHash(): Promise<string> {
    return argon2.hash(this.password, {
      type: argon2.argon2id,
    });
  }
}
