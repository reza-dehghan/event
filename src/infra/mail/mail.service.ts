import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private transporter: Transporter;

  constructor(private readonly configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.getOrThrow<string>('SMTP_HOST'),
      port: this.configService.getOrThrow<number>('SMTP_PORT'),
      secure: false,
      auth: {
        user: this.configService.getOrThrow<string>('SMTP_USER'),
        pass: this.configService.getOrThrow<string>('SMTP_PASS'),
      },
    });
  }

  async sendMail(to: string, subject: string, html: string) {
    return await this.transporter.sendMail({
      from: this.configService.getOrThrow<string>('SMTP_FROM'),
      to,
      subject,
      html,
    });
  }

  async sendPasswordResetEmail(email: string, resetLink: string) {
    return this.sendMail(
      email,
      'Password Recovery',
      `
      <h2>Password Recovery</h2>

      <p>Click below to reset your password:</p>

      <a href="${resetLink}">
        Reset Password
      </a>
       

      <p>This link expires in 15 minutes.</p>
    `,
    );
  }

  async sendOtpEmail(email: string, otp: string) {
    return this.sendMail(
      email,
      'Your OTP Verification Code',
      `
      <h2>Your verification code is:</h2>
      <h1>${otp}</h1>
      <p>This code expires in 5 minutes.</p>
    `,
    );
  }
}
