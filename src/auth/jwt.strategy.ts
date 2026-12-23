import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { claveJwt } from './clave-jwt';
import { UsuariosService } from '../usuarios/usuarios.service';

export interface JwtPayload {
  sub: string;
  email: string;
  rol: string;
  nombre: string;
  /** Cambia con la contraseña: las sesiones anteriores dejan de valer. */
  version: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly usuariosService: UsuariosService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: claveJwt(),
    });
  }

  async validate(payload: JwtPayload) {
    const usuario = await this.usuariosService.findById(payload.sub);
    if (!usuario || usuario.estado !== 'Activo') {
      throw new UnauthorizedException(
        'El usuario no existe o se encuentra inactivo.',
      );
    }
    if (payload.version !== usuario.versionSesion) {
      throw new UnauthorizedException(
        'La contraseña ha cambiado. Vuelve a iniciar sesión.',
      );
    }
    return this.usuariosService.sanitize(usuario);
  }
}
