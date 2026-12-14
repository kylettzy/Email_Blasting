import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { randomInt } from 'crypto';
import { UsersService } from '../users/users.service';
import { LoginUserDto } from './dto/login-user.dto';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { User } from '../users/user.entity';

const LONG_INACTIVITY_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const ENGINEMAILER_SEND_URL = 'https://api.enginemailer.com/RESTAPI/V2/Submission/SendEmail';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private config: ConfigService,
    private dataSource: DataSource,
  ) {}

  private get userRepo() {
    return this.dataSource.getRepository(User);
  }

  async validateUser(email: string, password: string): Promise<User> {
    const user = await this.usersService.validateUser(email, password);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return user;
  }

  private async sendOtpViaEngineMailer(toEmail: string, code: string) {
    const apiKey = this.config.get<string>('ENGINEMAILER_API_KEY')?.trim();
    const senderEmail = this.config.get<string>('ENGINEMAILER_SENDER_EMAIL')?.trim();
    const senderName = this.config.get<string>('ENGINEMAILER_SENDER_NAME')?.trim() || 'Visible Marketing';

    if (!apiKey || !senderEmail) {
      throw new ServiceUnavailableException(
        'EngineMailer is not configured. Set ENGINEMAILER_API_KEY and ENGINEMAILER_SENDER_EMAIL.',
      );
    }

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px; background: #f8fafc; border-radius: 16px;">
        <h2 style="margin: 0 0 12px; color: #0f172a; font-size: 20px;">Verify your sign-in</h2>
        <p style="margin: 0 0 24px; color: #475569; font-size: 14px; line-height: 1.6;">
          Use the one-time verification code below to complete your sign-in to <strong>Visible Marketing</strong>. This code expires in 10 minutes.
        </p>
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; text-align: center; letter-spacing: 8px; font-size: 32px; font-weight: 800; color: #4f46e5;">
          ${code}
        </div>
        <p style="margin: 24px 0 0; color: #94a3b8; font-size: 12px;">
          If you did not request this code, you can safely ignore this email.
        </p>
      </div>
    `;

    const response = await fetch(ENGINEMAILER_SEND_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        APIKey: apiKey,
      },
      body: JSON.stringify({
        CampaignName: 'OTP Verification',
        SenderName: senderName,
        SenderEmail: senderEmail,
        ToEmail: toEmail,
        Subject: `Your Visible Marketing verification code: ${code}`,
        SubmittedContent: html,
      }),
      signal: AbortSignal.timeout(20000),
    });

    const data = (await response.json().catch(() => null)) as any;
    const accepted =
      response.ok &&
      data?.Result?.StatusCode === '200' &&
      Boolean(data?.Result?.TransactionID);

    if (!accepted) {
      throw new ServiceUnavailableException(
        data?.Result?.Status || 'Failed to send verification email via EngineMailer.',
      );
    }
  }

  private async issueAndSendOtp(user: User) {
    const code = randomInt(100000, 999999).toString();
    const otpCodeHash = await bcrypt.hash(code, 10);
    const otpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);

    await this.userRepo.update(user.id, {
      otpCodeHash,
      otpExpiresAt,
    });

    await this.sendOtpViaEngineMailer(user.email, code);
  }

  async login(loginUserDto: LoginUserDto, clientIp = 'unknown') {
    const { email, password } = loginUserDto;
    const user = await this.validateUser(email, password);

    const isFirstLogin = !user.lastLoginAt || !user.lastLoginIp;
    const isDifferentNetwork = Boolean(user.lastLoginIp && user.lastLoginIp !== clientIp);
    const isLongTime = Boolean(
      user.lastLoginAt && Date.now() - new Date(user.lastLoginAt).getTime() > LONG_INACTIVITY_MS,
    );

    if (isFirstLogin || isDifferentNetwork || isLongTime) {
      await this.issueAndSendOtp(user);
      return {
        requiresOtp: true,
        email: user.email,
        reason: isFirstLogin
          ? 'first_login'
          : isDifferentNetwork
            ? 'new_network'
            : 'inactivity',
      };
    }

    await this.userRepo.update(user.id, {
      lastLoginIp: clientIp,
      lastLoginAt: new Date(),
    });

    const payload = { email: user.email, sub: user.id };
    return {
      access_token: this.jwtService.sign(payload),
    };
  }

  async register(createUserDto: CreateUserDto) {
    const user = await this.usersService.create(createUserDto);
    await this.issueAndSendOtp(user);
    return {
      requiresOtp: true,
      email: user.email,
      message: 'Verification code sent to your email.',
    };
  }

  async verifyOtp(email: string, code: string, clientIp = 'unknown') {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.userRepo.findOne({ where: { email: normalizedEmail } });
    if (!user || !user.otpCodeHash || !user.otpExpiresAt) {
      throw new BadRequestException('No active verification code found. Please request a new one.');
    }

    if (new Date() > new Date(user.otpExpiresAt)) {
      throw new BadRequestException('Verification code has expired. Please request a new one.');
    }

    const valid = await bcrypt.compare(code.trim(), user.otpCodeHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid verification code.');
    }

    await this.userRepo.update(user.id, {
      isVerified: true,
      otpCodeHash: null,
      otpExpiresAt: null,
      lastLoginIp: clientIp,
      lastLoginAt: new Date(),
    });

    const payload = { email: user.email, sub: user.id };
    return {
      access_token: this.jwtService.sign(payload),
    };
  }

  async resendOtp(email: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.userRepo.findOne({ where: { email: normalizedEmail } });
    if (!user) {
      throw new BadRequestException('Account not found.');
    }
    await this.issueAndSendOtp(user);
    return { sent: true };
  }
}
