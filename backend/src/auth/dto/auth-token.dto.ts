import { ApiProperty } from '@nestjs/swagger';

export class AuthTokenDto {
  @ApiProperty() accessToken: string;
  @ApiProperty() expiresIn: number;
  @ApiProperty() tokenType: string;
}

export class RefreshTokenDto {
  @ApiProperty()
  refreshToken: string;
}

export class ForgotPasswordDto {
  constructor(public readonly email: string) {}
}

export class ResetPasswordDto {
  constructor(
    public readonly token: string,
    public readonly newPassword: string,
  ) {}
}
