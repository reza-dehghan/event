import { IsEmail } from 'class-validator';

export class ForgetPasswprdModel {
  @IsEmail()
  email!: string;
}
