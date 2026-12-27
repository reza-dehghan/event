import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from 'src/core/entities/user.entity';
import { CredentialsModule } from 'src/infra/credentials/credentials.module';
// import { MailService } from 'src/infra/mail/mail.service';
import { ResetPasswordEntity } from 'src/core/entities/reset-password.entity';
import { MailModule } from 'src/infra/mail/mail.module';
import { EmailOtpEntity } from 'src/core/entities/email-otp.entity';
@Module({
  imports: [
    TypeOrmModule.forFeature([UserEntity, ResetPasswordEntity, EmailOtpEntity]),
    CredentialsModule.forFeature(),
    MailModule,
  ],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
