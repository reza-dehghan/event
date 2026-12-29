import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  BadRequestException,
  InternalServerErrorException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { UserEntity } from 'src/core/entities/user.entity';
import { IsNull, type Repository, MoreThanOrEqual } from 'typeorm';
import type { SignInModel } from './model/sign-in.model';
import type { SignUpModel } from './model/sign-up.model';
import { ForgetPasswprdModel } from './model/forget-password.model';
import { ResetPasswordEntity } from 'src/core/entities/reset-password.entity';
import { createHash, createHmac, randomBytes, randomInt } from 'crypto';
import { MailService } from 'src/infra/mail/mail.service';
import { ResetPasswordModel } from './model/reset-password.model';
import * as argon2 from 'argon2';
import { EmailOtpEntity } from 'src/core/entities/email-otp.entity';
import { ConfigService } from '@nestjs/config';
import { VerifyEmailOtpModel } from './model/otp.models';
import { timingSafeEqual } from 'node:crypto';
import { EnableTowFactorModel } from './model/enable-tow -factor.model';
import { EmailOtpPurpose } from 'src/core/entities/email-otp.entity';
import { VerifyTwoFactorPasswordModel } from 'src/features/auth/model/verify-two-factor-password.model';
import { ChangeTwoFactorPasswordModel } from 'src/features/auth/model/change-two-factor-password.model';
import { ChangeRecoveryEmailModel } from 'src/features/auth/model/change-recovery-email.model';
import { I18nService } from 'nestjs-i18n';
import type { I18nTranslations } from 'src/infra/i18n/i18n.generated';
@Injectable()
export class AuthService {
  @InjectRepository(UserEntity)
  private readonly userRepo!: Repository<UserEntity>;

  @InjectRepository(ResetPasswordEntity)
  private readonly tokenRepo!: Repository<ResetPasswordEntity>;
  @InjectRepository(EmailOtpEntity)
  private readonly emailOtpRepo!: Repository<EmailOtpEntity>;

  constructor(
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
    private readonly i18nService: I18nService<I18nTranslations>,
  ) {}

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
      throw new NotFoundException(this.i18nService.t('common.notFound'));
    }

    const isPasswordValid = await argon2.verify(user.password, data.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException(
        this.i18nService.t('auth.invalidPassword'),
      );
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
        message: this.i18nService.t('auth.passwordResetEmailSent'),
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
      message: this.i18nService.t('auth.passwordResetEmailSent'),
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
        throw new BadRequestException(
          this.i18nService.t('auth.invalidOrExpiredToken'),
        );
      }

      const user = await userRepository.findOne({
        where: {
          id: resetToken.userId,
        },
      });

      if (!user) {
        throw new BadRequestException(
          this.i18nService.t('auth.invalidOrExpiredToken'),
        );
      }

      const result = await userRepository.update(
        { id: user.id },
        { password: passwordHash },
      );

      if (result.affected !== 1) {
        throw new InternalServerErrorException(
          this.i18nService.t('common.internalServerError'),
        );
      }

      await resetTokenRepository.delete({
        id: resetToken.id,
      });
    });

    return {
      message: this.i18nService.t('auth.passwordResetSuccessfully'),
    };
  }
  // ---------------------------------------2FA-------------------------------------------

  /**
   * Generates and sends an email OTP.
   *
   * @param userId - The user's ID.
   * @param email - The recipient's email address.
   * @param purpose - The OTP purpose.
   */
  async generateEmailOtp(
    userId: string,
    email: string,
    purpose: EmailOtpPurpose,
    pendingData?: {
      passwordHash: string;
      hint: string;
    },
  ): Promise<void> {
    const user = await this.userRepo.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException(this.i18nService.t('auth.userNotFound'));
    }

    // Check OTP request limit (5 requests per hour).
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

    const requestCount = await this.emailOtpRepo.count({
      where: {
        userId,
        purpose,
        createdAt: MoreThanOrEqual(oneHourAgo),
      },
    });

    if (requestCount >= 5) {
      throw new HttpException(
        this.i18nService.t('auth.otpRequestLimitExceeded'),
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // Delete previous unverified OTPs with the same purpose.
    await this.emailOtpRepo.delete({
      userId,
      purpose,
      verifiedAt: IsNull(),
    });

    // Generate six-digit OTP.
    const otp = randomInt(100000, 1000000).toString();

    const secret = this.configService.getOrThrow<string>('OTP_SECRET');

    const codeHash = createHmac('sha256', secret).update(otp).digest('hex');

    // Create OTP record.
    const otpRecord = this.emailOtpRepo.create({
      userId,
      email,
      purpose,
      codeHash,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      verifiedAt: null,
      pendingPasswordHash: pendingData?.passwordHash ?? null,
      pendingHint: pendingData?.hint ?? null,
    });

    await this.emailOtpRepo.save(otpRecord);

    try {
      await this.mailService.sendOtpEmail(email, otp);
    } catch (error) {
      // Remove OTP if email delivery fails.
      await this.emailOtpRepo.delete({
        id: otpRecord.id,
      });

      throw error;
    }
  }

  async enableTwoFactor(data: EnableTowFactorModel, userId: string) {
    // 1. Find user
    const user = await this.userRepo.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException(this.i18nService.t('auth.userNotFound'));
    }

    // 2. Check 2FA status
    if (user.twoFactorEnabled) {
      throw new BadRequestException(
        this.i18nService.t('auth.twoFactorAlreadyEnabled'),
      );
    }

    // 3. Compare passwords
    if (data.password !== data.confirmPasssword) {
      throw new BadRequestException(
        this.i18nService.t('auth.passwordsDoNotMatch'),
      );
    }

    // 4. Hash password with Argon2id
    const passwordHash = await argon2.hash(data.password, {
      type: argon2.argon2id,
    });

    // 5. Generate and send OTP
    await this.generateEmailOtp(
      userId,
      data.recoveryEmail,
      EmailOtpPurpose.ENABLE_2FA,
      {
        passwordHash,
        hint: data.hint,
      },
    );

    return {
      message: this.i18nService.t('auth.otpSentToRecoveryEmail'),
    };
  }

  async verifyTwoFactorEmail(
    data: VerifyEmailOtpModel,
    userId: string,
    purpose: EmailOtpPurpose,
  ) {
    return this.userRepo.manager
      .transaction(async (manager) => {
        const userRepo = manager.getRepository(UserEntity);
        const emailOtpRepo = manager.getRepository(EmailOtpEntity);

        // 1. Find user
        const user = await userRepo.findOne({
          where: { id: userId },
          lock: { mode: 'pessimistic_write' },
        });

        if (!user) {
          throw new NotFoundException(this.i18nService.t('auth.userNotFound'));
        }

        // 2. Check 2FA status based on purpose
        if (purpose === EmailOtpPurpose.ENABLE_2FA && user.twoFactorEnabled) {
          throw new BadRequestException(
            this.i18nService.t('auth.twoFactorAlreadyEnabled'),
          );
        }

        if (
          purpose === EmailOtpPurpose.CHANGE_RECOVERY_EMAIL &&
          !user.twoFactorEnabled
        ) {
          throw new BadRequestException(
            this.i18nService.t('auth.twoFactorNotEnabled'),
          );
        }

        // 3. Find latest unverified OTP
        const otpRecord = await emailOtpRepo.findOne({
          where: {
            userId,
            purpose,
            verifiedAt: IsNull(),
          },
          order: {
            createdAt: 'DESC',
          },
          lock: { mode: 'pessimistic_write' },
        });

        if (!otpRecord) {
          throw new BadRequestException(this.i18nService.t('auth.otpNotFound'));
        }

        // 4. Check expiration
        if (otpRecord.expiresAt.getTime() <= Date.now()) {
          throw new BadRequestException(this.i18nService.t('auth.otpExpired'));
        }

        // 5. Check maximum attempts
        if (otpRecord.attempts >= 5) {
          throw new BadRequestException(
            this.i18nService.t('auth.otpMaxAttemptsExceeded'),
          );
        }

        // 6. Generate HMAC hash
        const secret = this.configService.getOrThrow<string>('OTP_SECRET');

        const submittedHash = createHmac('sha256', secret)
          .update(data.code)
          .digest('hex');

        const submittedBuffer = Buffer.from(submittedHash, 'hex');
        const storedBuffer = Buffer.from(otpRecord.codeHash, 'hex');

        const isValid =
          submittedBuffer.length === storedBuffer.length &&
          timingSafeEqual(submittedBuffer, storedBuffer);

        // 7. Handle invalid OTP
        if (!isValid) {
          otpRecord.attempts += 1;

          await emailOtpRepo.update(
            { id: otpRecord.id },
            { attempts: otpRecord.attempts },
          );

          return { status: 'invalid' as const };
        }

        // 8. Perform operation based on purpose
        if (purpose === EmailOtpPurpose.ENABLE_2FA) {
          if (!otpRecord.pendingPasswordHash || !otpRecord.pendingHint) {
            throw new BadRequestException(
              this.i18nService.t('auth.twoFactorSetupIncomplete'),
            );
          }

          await userRepo.update(
            { id: userId },
            {
              twoFactorPasswordHash: otpRecord.pendingPasswordHash,
              twoFactorHint: otpRecord.pendingHint,
              recoveryEmail: otpRecord.email,
              recoveryEmailVerified: true,
              twoFactorEnabled: true,
            },
          );
        } else if (purpose === EmailOtpPurpose.CHANGE_RECOVERY_EMAIL) {
          await userRepo.update(
            { id: userId },
            {
              recoveryEmail: otpRecord.email,
              recoveryEmailVerified: true,
            },
          );
        }

        // 9. Mark OTP as verified
        await emailOtpRepo.update(
          { id: otpRecord.id },
          {
            verifiedAt: new Date(),
          },
        );

        return { status: 'success' as const };
      })
      .then((result) => {
        if (result.status === 'invalid') {
          throw new BadRequestException(this.i18nService.t('auth.invalidOtp'));
        }

        return {
          message:
            purpose === EmailOtpPurpose.ENABLE_2FA
              ? this.i18nService.t('auth.twoFactorEnabledSuccessfully')
              : this.i18nService.t('auth.recoveryEmailChangedSuccessfully'),
        };
      });
  }

  /**
   * Verifies the user's two-factor authentication password.
   *
   * @param userId - The user's ID.
   * @param password - The submitted two-factor password.
   */
  async verifyTwoFactorPassword(
    userId: string,
    data: VerifyTwoFactorPasswordModel,
  ): Promise<{ message: string }> {
    // 1. Find user
    const user = await this.userRepo.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException(this.i18nService.t('auth.userNotFound'));
    }

    // 2. Check whether 2FA is enabled
    if (!user.twoFactorEnabled) {
      throw new BadRequestException(
        this.i18nService.t('auth.twoFactorNotEnabled'),
      );
    }

    // 3. Check whether the 2FA password hash exists
    if (!user.twoFactorPasswordHash) {
      throw new BadRequestException(
        this.i18nService.t('auth.twoFactorPasswordNotConfigured'),
      );
    }

    // 4. Verify the submitted password
    const isValid = await argon2.verify(
      user.twoFactorPasswordHash,
      data.password,
    );

    if (!isValid) {
      throw new UnauthorizedException(
        this.i18nService.t('auth.invalidTwoFactorPassword'),
      );
    }

    // 5. Return success
    return {
      message: this.i18nService.t('auth.twoFactorPasswordVerifiedSuccessfully'),
    };
  }

  /**
   * Changes the user's two-factor authentication password.
   *
   * @param userId - The user's ID.
   * @param data - The current and new two-factor passwords.
   */
  async changeTwoFactorPassword(
    userId: string,
    data: ChangeTwoFactorPasswordModel,
  ): Promise<{ message: string }> {
    // 1. Find user
    const user = await this.userRepo.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException(this.i18nService.t('auth.userNotFound'));
    }

    // 2. Check whether 2FA is enabled
    if (!user.twoFactorEnabled) {
      throw new BadRequestException(
        this.i18nService.t('auth.twoFactorNotEnabled'),
      );
    }

    // 3. Check whether the current 2FA password hash exists
    if (!user.twoFactorPasswordHash) {
      throw new BadRequestException(
        this.i18nService.t('auth.twoFactorPasswordNotConfigured'),
      );
    }

    // 4. Verify current password
    const isCurrentPasswordValid = await argon2.verify(
      user.twoFactorPasswordHash,
      data.currentPassword,
    );

    if (!isCurrentPasswordValid) {
      throw new UnauthorizedException(
        this.i18nService.t('auth.invalidCurrentTwoFactorPassword'),
      );
    }

    // 5. Check whether new password and confirmation match
    if (data.newPassword !== data.confirmNewPassword) {
      throw new BadRequestException(
        this.i18nService.t('auth.newPasswordsDoNotMatch'),
      );
    }

    // 6. Check whether the new password is different from the current password
    const isSamePassword = await argon2.verify(
      user.twoFactorPasswordHash,
      data.newPassword,
    );

    if (isSamePassword) {
      throw new BadRequestException(
        this.i18nService.t('auth.newPasswordMustBeDifferent'),
      );
    }

    // 7. Hash new password
    const newPasswordHash = await argon2.hash(data.newPassword, {
      type: argon2.argon2id,
    });

    // 8. Update 2FA password
    await this.userRepo.update(
      { id: userId },
      {
        twoFactorPasswordHash: newPasswordHash,
      },
    );

    // 9. Return success
    return {
      message: this.i18nService.t('auth.twoFactorPasswordChangedSuccessfully'),
    };
  }

  /**
   * Disables two-factor authentication for the user.
   *
   * @param userId - The user's ID.
   * @param password - The current two-factor password.
   */
  async disableTwoFactor(
    userId: string,
    password: string,
  ): Promise<{ message: string }> {
    // 1. Find user
    const user = await this.userRepo.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException(this.i18nService.t('auth.userNotFound'));
    }

    // 2. Check whether 2FA is enabled
    if (!user.twoFactorEnabled) {
      throw new BadRequestException(
        this.i18nService.t('auth.twoFactorNotEnabled'),
      );
    }

    // 3. Check whether the 2FA password hash exists
    if (!user.twoFactorPasswordHash) {
      throw new BadRequestException(
        this.i18nService.t('auth.twoFactorPasswordNotConfigured'),
      );
    }

    // 4. Verify current 2FA password
    const isValid = await argon2.verify(user.twoFactorPasswordHash, password);

    if (!isValid) {
      throw new UnauthorizedException(
        this.i18nService.t('auth.invalidTwoFactorPassword'),
      );
    }

    // 5. Disable 2FA and clear related information
    await this.userRepo.update(
      { id: userId },
      {
        twoFactorEnabled: false,
        twoFactorPasswordHash: null,
        twoFactorHint: null,
        recoveryEmail: null,
        recoveryEmailVerified: false,
      },
    );

    // 6. Return success
    return {
      message: this.i18nService.t('auth.twoFactorDisabledSuccessfully'),
    };
  }

  /**
   * Sends an OTP to verify a new recovery email.
   *
   * @param userId - The user's ID.
   * @param data - The current 2FA password and new recovery email.
   */
  async changeRecoveryEmail(
    userId: string,
    data: ChangeRecoveryEmailModel,
  ): Promise<{ message: string }> {
    // 1. Find user
    const user = await this.userRepo.findOne({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException(this.i18nService.t('auth.userNotFound'));
    }

    // 2. Check whether 2FA is enabled
    if (!user.twoFactorEnabled) {
      throw new BadRequestException(this.i18nService.t('auth.userNotFound'));
    }

    // 3. Check whether the 2FA password hash exists
    if (!user.twoFactorPasswordHash) {
      throw new BadRequestException(
        this.i18nService.t('auth.twoFactorPasswordNotConfigured'),
      );
    }

    // 4. Verify current 2FA password
    const isValid = await argon2.verify(
      user.twoFactorPasswordHash,
      data.password,
    );

    if (!isValid) {
      throw new UnauthorizedException(
        this.i18nService.t('auth.invalidTwoFactorPassword'),
      );
    }

    // 5. Check whether the new email is different
    if (user.recoveryEmail === data.newRecoveryEmail) {
      throw new BadRequestException(
        this.i18nService.t('auth.recoveryEmailMustBeDifferent'),
      );
    }

    // 6. Generate and send OTP to the new recovery email
    await this.generateEmailOtp(
      userId,
      data.newRecoveryEmail,
      EmailOtpPurpose.CHANGE_RECOVERY_EMAIL,
    );

    return {
      message: this.i18nService.t('auth.otpSentToNewRecoveryEmail'),
    };
  }
}
