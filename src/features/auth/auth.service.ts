import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { UserEntity } from 'src/core/entities/user.entity';
import type { Repository } from 'typeorm';
import type { SignInModel } from './model/sign-in.model';
import type { SignUpModel } from './model/sign-up.model';
import { ForgetPasswprdModel } from './model/forget-password.model';
import { ResetPasswordEntity } from 'src/core/entities/reset-password.entity';
import { createHash, randomBytes } from 'crypto';
import { MailService } from 'src/infra/mail/mail.service';
import { ResetPasswordModel } from './model/reset-password.model';
import * as argon2 from 'argon2';

@Injectable()
export class AuthService {
  @InjectRepository(UserEntity)
  private readonly userRepo!: Repository<UserEntity>;

  @InjectRepository(ResetPasswordEntity)
  private readonly tokenRepo!: Repository<ResetPasswordEntity>;

  constructor(private readonly mailService: MailService) {}

  /**
   * Creates a new user.
   */
  public async singUp(data: SignUpModel) {
    const user = await this.userRepo.save({
      age: data.age,
      name: data.name,
      email: data.email,
      password: await data.getPasswordHash(),
    });

    return user;
  }

  /**
   * Finds and validates a user by email and password.
   */
  public async singIn(data: SignInModel) {
    const user = await this.userRepo.findOne({
      where: {
        email: data.email,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isPasswordValid = await argon2.verify(user.password, data.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Password is wrong, retry...');
    }

    return user;
  }

  /**
   * Generates a password reset token and sends an email.
   *
   * @param data - User email.
   * @returns Success message.
   */
  async forgetPassword(data: ForgetPasswprdModel) {
    const user = await this.userRepo.findOne({
      where: {
        email: data.email,
      },
    });

    if (!user) {
      return {
        message: 'If the account exists, a password reset email will be sent.',
      };
    }

    const token = randomBytes(32).toString('hex');

    const tokenHash = createHash('sha256').update(token).digest('hex');

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await this.tokenRepo.manager.transaction(async (transactionManager) => {
      const resetTokenRepository =
        transactionManager.getRepository(ResetPasswordEntity);

      await resetTokenRepository.delete({
        userId: user.id,
      });

      await resetTokenRepository.save({
        userId: user.id,
        tokenHash,
        expiresAt,
      });
    });

    const resetLink = `https://example.com/reset-password?token=${encodeURIComponent(token)}`;

    await this.mailService.sendPasswordResetEmail(user.email, resetLink);

    return {
      message: 'If the account exists, a password reset email will be sent.',
    };
  }

  /**
   * Resets user password using the reset token.
   *
   * @param data - Reset token and new password.
   * @returns Success message.
   */
  async resetPassword(data: ResetPasswordModel) {
    const { token } = data;

    const tokenHash = createHash('sha256').update(token).digest('hex');

    const passwordHash = await data.getPasswordHash();

    await this.tokenRepo.manager.transaction(async (transactionManager) => {
      const resetTokenRepository =
        transactionManager.getRepository(ResetPasswordEntity);

      const userRepository = transactionManager.getRepository(UserEntity);

      const resetToken = await resetTokenRepository.findOne({
        where: {
          tokenHash,
        },
        lock: {
          mode: 'pessimistic_write',
        },
      });

      if (!resetToken || resetToken.expiresAt <= new Date()) {
        throw new BadRequestException('Invalid or expired token');
      }

      const user = await userRepository.findOne({
        where: {
          id: resetToken.userId,
        },
      });

      if (!user) {
        throw new BadRequestException('Invalid or expired token');
      }

      const result = await userRepository.update(
        { id: user.id },
        { password: passwordHash },
      );

      if (result.affected !== 1) {
        throw new InternalServerErrorException('Failed to update password');
      }

      await resetTokenRepository.delete({
        id: resetToken.id,
      });
    });

    return {
      message: 'Password reset successfully.',
    };
  }
}
