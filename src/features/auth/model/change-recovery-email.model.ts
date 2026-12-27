import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class ChangeRecoveryEmailModel {
  @IsString()
  @IsNotEmpty()
  password!: string;

  @IsEmail()
  @IsNotEmpty()
  newRecoveryEmail!: string;
}
