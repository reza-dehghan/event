import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseEnumPipe,
  Patch,
  Post,
  Req,
  UseGuards,
  BadRequestException,
  Get,
  InternalServerErrorException,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import { AuthService } from './auth.service';

import { CredentialsService } from 'src/infra/credentials/credentials.service';
import { TokenModel } from 'src/infra/credentials/models/token.model';

import { AuthModel } from './model/auth.model';
import { SignInModel } from './model/sign-in.model';
import { SignUpModel } from './model/sign-up.model';
import { ForgetPasswprdModel } from './model/forget-password.model';
import { ResetPasswordModel } from './model/reset-password.model';

import { AuthorizationGuard } from 'src/core/guards/authorization.guard';

import { EnableTowFactorModel } from '../auth/model/enable-tow -factor.model';
import { VerifyEmailOtpModel } from '../auth/model/otp.models';
import { VerifyTwoFactorPasswordModel } from './model/verify-two-factor-password.model';
import { ChangeTwoFactorPasswordModel } from './model/change-two-factor-password.model';
import { ChangeRecoveryEmailModel } from './model/change-recovery-email.model';

import { EmailOtpPurpose } from 'src/core/entities/email-otp.entity';

interface AuthenticatedRequest extends Request {
  user: {
    id: string;
  };
}

@Controller('auth')
@ApiTags('auth')
export class AuthController {
  constructor(
    @Inject(AuthService)
    private readonly authService: AuthService,

    @Inject(CredentialsService)
    private readonly credentialsService: CredentialsService,
  ) {}

  // --------------------------- AUTH ---------------------------

  @Post('sign-in')
  @ApiResponse({
    type: AuthModel,
    status: HttpStatus.CREATED,
  })
  public async signIn(@Body() data: SignInModel): Promise<AuthModel> {
    const signedInUser = await this.authService.singIn(data);

    const token = this.credentialsService.generateToken(
      TokenModel.fromUserEntity(signedInUser),
    );

    return new AuthModel(signedInUser, token);
  }

  @Post('sign-up')
  @ApiResponse({
    type: AuthModel,
    status: HttpStatus.OK,
  })
  @HttpCode(HttpStatus.OK)
  public async signUp(@Body() data: SignUpModel): Promise<AuthModel> {
    const signedInUser = await this.authService.singUp(data);

    const token = this.credentialsService.generateToken(
      TokenModel.fromUserEntity(signedInUser),
    );

    return new AuthModel(signedInUser, token);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgetPassword(@Body() data: ForgetPasswprdModel) {
    return this.authService.forgetPassword(data);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() data: ResetPasswordModel) {
    return this.authService.resetPassword(data);
  }

  // --------------------------- 2FA ---------------------------

  /**
   * Enables two-factor authentication.
   */
  @Post('2fa/enable')
  @UseGuards(AuthorizationGuard)
  @HttpCode(HttpStatus.OK)
  enableTwoFactor(
    @Req() req: AuthenticatedRequest,
    @Body() data: EnableTowFactorModel,
  ) {
    return this.authService.enableTwoFactor(data, req.user.id);
  }

  /**
   * Verifies email OTP and completes the requested operation.
   */
  @Post('2fa/email/:purpose/verify')
  @UseGuards(AuthorizationGuard)
  @HttpCode(HttpStatus.OK)
  verifyTwoFactorEmail(
    @Req() req: AuthenticatedRequest,
    @Param('purpose', new ParseEnumPipe(EmailOtpPurpose))
    purpose: EmailOtpPurpose,
    @Body() data: VerifyEmailOtpModel,
  ) {
    return this.authService.verifyTwoFactorEmail(data, req.user.id, purpose);
  }

  /**
   * Verifies the user's two-factor password.
   */
  @Post('2fa/password/verify')
  @UseGuards(AuthorizationGuard)
  @HttpCode(HttpStatus.OK)
  verifyTwoFactorPassword(
    @Req() req: AuthenticatedRequest,
    @Body() data: VerifyTwoFactorPasswordModel,
  ) {
    return this.authService.verifyTwoFactorPassword(req.user.id, data);
  }

  /**
   * Changes the user's two-factor password.
   */
  @Patch('2fa/password')
  @UseGuards(AuthorizationGuard)
  @HttpCode(HttpStatus.OK)
  changeTwoFactorPassword(
    @Req() req: AuthenticatedRequest,
    @Body() data: ChangeTwoFactorPasswordModel,
  ) {
    return this.authService.changeTwoFactorPassword(req.user.id, data);
  }

  /**
   * Disables two-factor authentication.
   */
  @Delete('2fa')
  @UseGuards(AuthorizationGuard)
  @HttpCode(HttpStatus.OK)
  disableTwoFactor(
    @Req() req: AuthenticatedRequest,
    @Body() data: VerifyTwoFactorPasswordModel,
  ) {
    return this.authService.disableTwoFactor(req.user.id, data.password);
  }

  /**
   * Changes the user's recovery email.
   */
  @Patch('2fa/recovery-email')
  @UseGuards(AuthorizationGuard)
  @HttpCode(HttpStatus.OK)
  changeRecoveryEmail(
    @Req() req: AuthenticatedRequest,
    @Body() data: ChangeRecoveryEmailModel,
  ) {
    return this.authService.changeRecoveryEmail(req.user.id, data);
  }

  @Get('test-error/:type')
  public testError(@Param('type') type: string): void {
    switch (type) {
      case '400':
        throw new BadRequestException('Invalid request');

      case '401':
        throw new UnauthorizedException('Invalid credentials');

      case '403':
        throw new ForbiddenException('Access denied');

      case '404':
        throw new NotFoundException('Resource not found');

      case '409':
        throw new ConflictException('Resource already exists');

      case '500':
        throw new InternalServerErrorException('Something went wrong');

      default:
        throw new Error('Unexpected error');
    }
  }
}
