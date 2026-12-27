import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ChangeTwoFactorPasswordModel {
  @IsString()
  @IsNotEmpty()
  currentPassword!: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(32)
  newPassword!: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(32)
  confirmNewPassword!: string;
}
