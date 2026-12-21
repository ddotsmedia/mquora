import { IsBoolean, IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  totp?: string;

  // Skip the 2FA code on this browser: a token from an earlier sign-in, or a request for a new one.
  @IsOptional()
  @IsString()
  @MaxLength(300)
  deviceToken?: string;

  @IsOptional()
  @IsBoolean()
  rememberDevice?: boolean;
}
