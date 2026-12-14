import { Controller, Post, Body, UseGuards, Request, Get, Ip } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { LoginUserDto } from './dto/login-user.dto';
import { AuthGuard } from '@nestjs/passport';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  async register(@Body() createUserDto: CreateUserDto) {
    return this.authService.register(createUserDto);
  }

  @Post('login')
  async login(@Body() loginUserDto: LoginUserDto, @Ip() ip: string) {
    return this.authService.login(loginUserDto, ip || 'unknown');
  }

  @Post('verify-otp')
  async verifyOtp(@Body() body: { email: string; code: string }, @Ip() ip: string) {
    return this.authService.verifyOtp(body.email, body.code, ip || 'unknown');
  }

  @Post('resend-otp')
  async resendOtp(@Body() body: { email: string }) {
    return this.authService.resendOtp(body.email);
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('profile')
  getProfile(@Request() req) {
    return req.user;
  }
}
