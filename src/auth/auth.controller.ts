import {
  Controller,
  Post,
  Body,
  Get,
  Ip,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import {
  LoginDto,
  RegisterDto,
  SolicitarRecuperacionDto,
  RestablecerPasswordDto,
  CambiarPasswordDto,
} from './dto/auth.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { ConPasswordProvisional } from './decorators/con-password-provisional.decorator';
import { Roles } from './decorators/roles.decorator';
import { CurrentUser } from './decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() loginDto: LoginDto, @Ip() ip: string) {
    return this.authService.login(loginDto, ip);
  }

  @Post('register')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Administrador general')
  @HttpCode(HttpStatus.CREATED)
  register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('recuperar-password')
  @HttpCode(HttpStatus.OK)
  recuperarPassword(@Body() dto: SolicitarRecuperacionDto) {
    return this.authService.solicitarRecuperacion(dto);
  }

  @Post('restablecer-password')
  @HttpCode(HttpStatus.OK)
  restablecerPassword(@Body() dto: RestablecerPasswordDto) {
    return this.authService.restablecerPassword(dto);
  }

  @Post('cambiar-password')
  @UseGuards(JwtAuthGuard)
  @ConPasswordProvisional()
  @HttpCode(HttpStatus.OK)
  cambiarPassword(
    @CurrentUser() user: any,
    @Body() dto: CambiarPasswordDto,
  ) {
    return this.authService.cambiarPassword(user.id, dto);
  }

  @Get('perfil')
  @UseGuards(JwtAuthGuard)
  @ConPasswordProvisional()
  getPerfil(@CurrentUser() user: any) {
    return this.authService.getProfile(user.id);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getMe(@CurrentUser() user: any) {
    return user;
  }

  @Get('verificar-token')
  @UseGuards(JwtAuthGuard)
  verificarToken(@CurrentUser() user: any) {
    return {
      valido: true,
      mensaje: 'Token válido y activo',
      usuario: user,
    };
  }

  // Ejemplo de endpoint exclusivo para Administradores
  @Get('solo-admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Administrador general')
  soloAdmin(@CurrentUser() user: any) {
    return {
      mensaje: 'Bienvenido a la sección restringida para Administradores',
      usuario: user,
    };
  }

  // Ejemplo de endpoint accesible para administradores generales y de sección
  @Get('gestion-taller')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('Administrador general', 'Administrador de sección')
  gestionTaller(@CurrentUser() user: any) {
    return {
      mensaje: 'Acceso autorizado para gestión de taller',
      usuario: user,
    };
  }
}
