import { Controller, Post, Get, Body, UseGuards, UsePipes, Request } from '@nestjs/common';
import { AuthService } from './auth.service';
import { ZodPipe } from '@steadyself/common';
import { JwtAuthGuard } from './jwt-auth.guard';
import { z } from 'zod';

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

const RefreshSchema = z.object({
  refreshToken: z.string(),
});

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  @UsePipes(new ZodPipe(RegisterSchema))
  async register(@Body() body: z.infer<typeof RegisterSchema>) {
    return this.authService.register(body.email, body.password);
  }

  @Post('login')
  @UsePipes(new ZodPipe(LoginSchema))
  async login(@Body() body: z.infer<typeof LoginSchema>) {
    return this.authService.login(body.email, body.password);
  }

  @Post('refresh')
  @UsePipes(new ZodPipe(RefreshSchema))
  async refresh(@Body() body: z.infer<typeof RefreshSchema>) {
    return this.authService.refresh(body.refreshToken);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getProfile(@Request() req: any) {
    return this.authService.getProfile(req.user.userId);
  }
}
