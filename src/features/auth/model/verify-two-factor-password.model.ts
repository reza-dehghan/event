import { IsNotEmpty, IsString, MinLength, MaxLength } from 'class-validator';

export class VerifyTwoFactorPasswordModel {
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(32)
  password!: string;
}
