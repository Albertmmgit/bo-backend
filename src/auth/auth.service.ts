import {
  Injectable,
  Logger,
  UnauthorizedException,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomInt, randomUUID } from 'crypto';
import { UsuarioEntity } from '../database/entities';
import { EmailService, escaparHtml } from '../notificaciones/email.service';
import { UsuariosService } from '../usuarios/usuarios.service';
import {
  LoginDto,
  RegisterDto,
  SolicitarRecuperacionDto,
  RestablecerPasswordDto,
  CambiarPasswordDto,
} from './dto/auth.dto';
import { JwtPayload } from './jwt.strategy';
import { LimiteIntentos } from './limite-intentos';

const MINUTOS_CODIGO = 15;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly usuariosService: UsuariosService,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
  ) {}

  /** Por persona y ordenador, y por ordenador para quien pruebe con muchas cuentas. */
  private readonly loginPorCuenta = new LimiteIntentos(10);
  private readonly loginPorIp = new LimiteIntentos(100);
  private readonly codigosPedidos = new LimiteIntentos(3);
  private readonly codigosProbados = new LimiteIntentos(5);

  /** Se compara con esta cuando el usuario no existe, para tardar lo mismo. */
  private readonly hashInexistente = bcrypt.hashSync(randomUUID(), 10);

  async validateUser(email: string, pass: string) {
    const user = await this.usuariosService.findByEmail(email);
    const coincide = await bcrypt.compare(
      pass,
      user?.password || this.hashInexistente,
    );
    if (!user || !coincide) return null;

    // Solo a quien sabe la contraseña: a los demás no se les dice que la cuenta existe
    if (user.estado !== 'Activo') {
      throw new UnauthorizedException(
        'El usuario se encuentra inactivo. Contacte al administrador.',
      );
    }
    return user;
  }

  async login(loginDto: LoginDto, ip: string) {
    const cuenta = `${loginDto.email.toLowerCase().trim()} ${ip}`;
    this.loginPorCuenta.contar(cuenta);
    this.loginPorIp.contar(ip);

    const user = await this.validateUser(loginDto.email, loginDto.password);
    if (!user) {
      throw new UnauthorizedException(
        'Credenciales inválidas. Compruebe el email y la contraseña.',
      );
    }
    this.loginPorCuenta.olvidar(cuenta);
    this.loginPorIp.descontar(ip);

    await this.usuariosService.actualizarUltimoAcceso(user.id);

    return {
      access_token: this.firmar(user),
      token_type: 'Bearer',
      expires_in: '8h',
      debeCambiarPassword: user.debeCambiarPassword ?? false,
      user: this.usuariosService.sanitize(user),
    };
  }

  private firmar(user: UsuarioEntity): string {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      rol: user.rol,
      nombre: user.nombre,
      version: user.versionSesion,
    };
    return this.jwtService.sign(payload);
  }

  async register(registerDto: RegisterDto) {
    if (!registerDto.email || !registerDto.nombre) {
      throw new BadRequestException('Nombre y email son obligatorios.');
    }

    const existente = await this.usuariosService.findByEmail(registerDto.email);
    if (existente) {
      throw new BadRequestException(
        `El correo ${registerDto.email} ya está registrado en el sistema.`,
      );
    }

    // Si el admin no especifica contraseña, se asigna la contraseña por defecto "123456"
    const rawPassword = registerDto.password || '123456';

    const nuevoUsuario = await this.usuariosService.create({
      nombre: registerDto.nombre,
      email: registerDto.email,
      password: rawPassword,
      rol: registerDto.rol || 'Usuario de sección',
      seccion: registerDto.seccion,
      estado: 'Activo',
      avatarColor: registerDto.avatarColor,
      debeCambiarPassword: true, // Siempre debe cambiarla en su primer inicio
    });

    return {
      message:
        'Usuario generado con éxito. Deberá cambiar su contraseña en el primer ingreso.',
      debeCambiarPassword: true,
      user: nuevoUsuario,
    };
  }

  /** Responde siempre lo mismo, para no revelar qué correos tienen cuenta. */
  async solicitarRecuperacion({ email }: SolicitarRecuperacionDto) {
    this.codigosPedidos.contar(email.toLowerCase().trim());

    const user = await this.usuariosService.findByEmail(email);
    if (user?.estado === 'Activo') {
      const codigo = randomInt(100_000, 1_000_000).toString();
      await this.usuariosService.setRecoveryToken(
        user.id,
        codigo,
        new Date(Date.now() + MINUTOS_CODIGO * 60_000),
      );
      this.comunicarCodigo(user, codigo);
    }
    return {
      message: this.emailService.disponible
        ? 'Si el correo tiene una cuenta, recibirás un código de 6 dígitos.'
        : 'El envío de correos no está configurado. Pide el código al administrador del sistema.',
      email,
    };
  }

  private comunicarCodigo(user: UsuarioEntity, codigo: string): void {
    if (!this.emailService.disponible) {
      // Sin correo, solo puede darlo quien administra el servidor
      this.logger.warn(`Código de recuperación de ${user.email}: ${codigo}`);
      return;
    }
    const aviso = `Caduca en ${MINUTOS_CODIGO} minutos. Si no lo has pedido tú, no hagas nada: tu contraseña no cambia.`;
    // Sin await: esperar al correo revelaría que la cuenta existe
    void this.emailService.enviar(user, {
      asunto: 'Código para recuperar tu contraseña',
      texto: `Hola ${user.nombre}:\n\nTu código es ${codigo}\n\n${aviso}\n`,
      html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;color:#1d1d1f">
            <p>Hola ${escaparHtml(user.nombre)}:</p>
            <p>Tu código para recuperar la contraseña es:</p>
            <p style="font-size:28px;font-weight:bold;letter-spacing:4px">${codigo}</p>
            <p>${aviso}</p>
          </div>`,
    });
  }

  async restablecerPassword(dto: RestablecerPasswordDto) {
    const cuenta = dto.email.toLowerCase().trim();
    this.codigosProbados.contar(cuenta);

    const user = await this.usuariosService.findByEmail(cuenta);
    if (
      user?.estado !== 'Activo' ||
      !user.tokenRecuperacion ||
      user.tokenRecuperacion !== dto.token.trim() ||
      !user.expiracionRecuperacion ||
      new Date(user.expiracionRecuperacion) < new Date()
    ) {
      throw new BadRequestException(
        'El código no es válido o ha caducado. Puedes pedir uno nuevo.',
      );
    }

    // Antes de guardar la contraseña, para que no se pueda usar dos veces
    await this.usuariosService.clearRecoveryToken(user.id);
    const hashed = await bcrypt.hash(dto.nuevaPassword, 10);
    await this.usuariosService.setPassword(user.id, hashed, false);
    this.codigosProbados.olvidar(cuenta);

    return {
      success: true,
      message:
        'Contraseña restablecida exitosamente. Ya puedes iniciar sesión con tu nueva contraseña.',
    };
  }

  async cambiarPassword(userId: string, dto: CambiarPasswordDto) {
    if (!dto.nuevaPassword || dto.nuevaPassword.length < 8) {
      throw new BadRequestException(
        'La nueva contraseña debe tener un mínimo de 8 caracteres.',
      );
    }

    const user = await this.usuariosService.findById(userId);
    if (!user) {
      throw new NotFoundException('Usuario no encontrado.');
    }

    // Si no es primer ingreso obligatorio, exigir y verificar la contraseña actual
    if (!user.debeCambiarPassword) {
      if (!dto.passwordActual) {
        throw new BadRequestException(
          'Debe ingresar su contraseña actual para poder actualizarla.',
        );
      }
      if (user.password) {
        const coincide = await bcrypt.compare(
          dto.passwordActual,
          user.password,
        );
        if (!coincide) {
          throw new BadRequestException(
            'La contraseña actual ingresada no es correcta.',
          );
        }
      }
    }

    if (await bcrypt.compare(dto.nuevaPassword, user.password)) {
      throw new BadRequestException(
        'La nueva contraseña debe ser distinta de la actual.',
      );
    }

    const hashed = await bcrypt.hash(dto.nuevaPassword, 10);
    await this.usuariosService.setPassword(user.id, hashed, false);

    const actualizado = await this.usuariosService.findById(userId);

    return {
      success: true,
      message: 'Contraseña actualizada correctamente. Bienvenido al sistema.',
      // El token anterior ya no vale
      access_token: this.firmar(actualizado!),
      user: this.usuariosService.sanitize(actualizado!),
    };
  }

  async getProfile(userId: string) {
    const user = await this.usuariosService.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado.');
    }
    return this.usuariosService.sanitize(user);
  }
}
