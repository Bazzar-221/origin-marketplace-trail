import {
  Controller, Post, Patch, Body, HttpCode, HttpStatus,
  Req, Res, Get, Query,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { RegisterBuyerDto, RegisterSupplierDto, RegisterWholesaleDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import {
  IsEmail, IsString, MinLength, MaxLength, IsNotEmpty, IsOptional,
} from 'class-validator';

class ForgotPasswordDto {
  @IsEmail() email!: string;
}
class ResetPasswordDto {
  @IsString() @IsNotEmpty() token!: string;
  @IsString() @MinLength(8) @MaxLength(72) newPassword!: string;
}
class VerifyEmailDto {
  @IsString() @IsNotEmpty() token!: string;
}
class ResendVerificationDto {
  @IsEmail() email!: string;
}
class UpdateCredentialsDto {
  @IsString() @IsNotEmpty() currentPassword!: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() @MinLength(8) @MaxLength(72) password?: string;
}
class RefreshDto {
  @IsString() @IsNotEmpty() refreshToken!: string;
}
class AdminMfaBootstrapDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(12) @MaxLength(72) password!: string;
  @IsString() @MinLength(32) bootstrapToken!: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register/buyer')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Register a new buyer account' })
  @ApiResponse({ status: 201, description: 'Account created — verify email to activate.' })
  async registerBuyer(@Body() dto: RegisterBuyerDto, @Req() req: Request) {
    return this.authService.registerBuyer(dto, req.ip);
  }

  @Public()
  @Post('register/supplier')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Register a new supplier account' })
  async registerSupplier(@Body() dto: RegisterSupplierDto, @Req() req: Request) {
    return this.authService.registerSupplier(dto, req.ip);
  }

  @Public()
  @Post('register/wholesale')
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Register a wholesale buyer and business profile' })
  async registerWholesale(@Body() dto: RegisterWholesaleDto) {
    return this.authService.registerWholesale(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Login and receive access + refresh tokens' })
  async login(@Body() dto: LoginDto, @Req() req: Request) {
    return this.authService.login(dto, req.ip, req.headers['user-agent']);
  }

  @Public()
  @Get('admin/config')
  @ApiOperation({ summary: 'Return non-sensitive administrator login configuration' })
  getAdminAuthConfig() {
    return this.authService.getAdminAuthConfig();
  }

  @Public()
  @Post('admin/mfa/bootstrap')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @ApiOperation({ summary: 'One-time enrollment for an existing platform owner; requires deployment bootstrap token' })
  bootstrapAdminMfa(@Body() dto: AdminMfaBootstrapDto) {
    return this.authService.bootstrapPlatformOwnerMfa(dto);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and issue new access token' })
  async refresh(@Body() dto: RefreshDto, @Req() req: Request) {
    return this.authService.refresh(dto.refreshToken, req.ip, req.headers['user-agent']);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke current session and all refresh tokens' })
  async logout(@CurrentUser() user: JwtPayload) {
    await this.authService.logout(user.sub, user.jti);
  }

  @Patch('credentials')
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Change the authenticated user email or password after current password verification' })
  updateCredentials(@CurrentUser() user: JwtPayload, @Body() dto: UpdateCredentialsDto, @Req() req: Request) {
    return this.authService.updateCredentials(user.sub, user.jti, dto, req.ip, req.headers['user-agent']);
  }

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Verify email address using the token from the verification email' })
  async verifyEmail(@Body() dto: VerifyEmailDto, @Req() req: Request) {
    return this.authService.verifyEmail(dto.token, req.ip, req.headers['user-agent']);
  }

  @Public()
  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @ApiOperation({ summary: 'Resend a pending email verification message' })
  async resendVerification(@Body() dto: ResendVerificationDto) {
    return this.authService.resendEmailVerification(dto.email);
  }

  @Post('me/resend-verification')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Resend verification to the authenticated account and report provider acceptance' })
  async resendOwnVerification(@CurrentUser() user: JwtPayload) {
    return this.authService.resendOwnEmailVerification(user.sub);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Request a password reset link' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.authService.forgotPassword(dto.email);
    // Keep the response independent of account existence and SMTP acceptance.
    return { message: 'If an account matches that email, check your inbox for reset instructions if delivery is available.' };
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Reset password using a valid reset token' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    const passwordChangedNotificationSent = await this.authService.resetPassword(dto.token, dto.newPassword);
    return { message: 'Password updated. Please log in.', passwordChangedNotificationSent };
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Return the authenticated user identity' })
  me(@CurrentUser() user: JwtPayload) {
    return { userId: user.sub, email: user.email, role: user.role };
  }
}
