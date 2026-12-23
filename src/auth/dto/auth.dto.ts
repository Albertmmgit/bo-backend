import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
  IsOptional,
  IsIn,
  Matches,
} from 'class-validator';
import { ROLES, RolUsuario, SECCIONES, Seccion } from '../../common/interfaces';

export class LoginDto {
  @IsEmail({}, { message: 'El formato del email no es válido.' })
  @IsNotEmpty({ message: 'El email es obligatorio.' })
  email: string;

  @IsString({ message: 'La contraseña debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'La contraseña es obligatoria.' })
  password: string;
}

export class RegisterDto {
  @IsString({ message: 'El nombre debe ser una cadena de texto.' })
  @IsNotEmpty({ message: 'El nombre es obligatorio.' })
  nombre: string;

  @IsEmail({}, { message: 'El formato del email no es válido.' })
  @IsNotEmpty({ message: 'El email es obligatorio.' })
  email: string;

  @IsOptional()
  @IsString({ message: 'La contraseña debe ser una cadena de texto.' })
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres.' })
  password?: string;

  @IsOptional()
  @IsIn(ROLES, {
    message: 'El rol especificado no es válido.',
  })
  rol?: RolUsuario;

  @IsOptional()
  @IsIn(SECCIONES, { message: 'La sección no es válida.' })
  seccion?: Seccion;

  @IsOptional()
  @IsString()
  tableroId?: string;

  @IsOptional()
  @IsString({ message: 'El color de avatar debe ser una cadena de texto.' })
  @Matches(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, {
    message: 'El color de avatar debe ser un código hexadecimal válido (ej: #1a73e8).',
  })
  avatarColor?: string;
}

export class SolicitarRecuperacionDto {
  @IsEmail({}, { message: 'El formato del email no es válido.' })
  @IsNotEmpty({ message: 'El email es obligatorio.' })
  email: string;
}

export class RestablecerPasswordDto {
  @IsEmail({}, { message: 'El formato del email no es válido.' })
  email: string;

  @IsString({ message: 'El token o código de recuperación es obligatorio.' })
  @IsNotEmpty({ message: 'El token de recuperación no puede estar vacío.' })
  token: string;

  @IsString({ message: 'La nueva contraseña debe ser una cadena de texto.' })
  @MinLength(8, { message: 'La nueva contraseña debe tener al menos 8 caracteres.' })
  nuevaPassword: string;
}

export class CambiarPasswordDto {
  @IsOptional()
  @IsString({ message: 'La contraseña actual debe ser una cadena de texto.' })
  passwordActual?: string;

  @IsString({ message: 'La nueva contraseña debe ser una cadena de texto.' })
  @MinLength(8, { message: 'La nueva contraseña debe tener al menos 8 caracteres.' })
  nuevaPassword: string;
}
