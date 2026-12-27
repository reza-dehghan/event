import {
  IsString,
  IsNotEmpty,
  MinLength,
  MaxLength,
  IsEmail,
} from 'class-validator';

export class EnableTowFactorModel {
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(32)
  password!: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  @MaxLength(32)
  confirmPasssword!: string;

  @IsString()
  @MaxLength(100)
  hint!: string;

  @IsString()
  @IsNotEmpty()
  @IsEmail()
  recoveryEmail!: string;
}
