import {
  IsBoolean,
  IsEmail,
  IsHexColor,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import {
  ROLES,
  RolUsuario,
  SECCIONES,
  Seccion,
} from '../common/interfaces';
import { Omitible } from '../common/omitible';
import { recortar } from '../common/recortar';

class DatosUsuarioDto {
  @IsOptional()
  @IsIn(SECCIONES, { message: 'La sección no es válida.' })
  seccion?: Seccion | null;

  /** Obligatorio en los usuarios de renting. */
  @IsOptional()
  @IsString()
  tableroId?: string | null;

  @Omitible()
  @IsIn(['Activo', 'Inactivo'], { message: 'El estado no es válido.' })
  estado?: 'Activo' | 'Inactivo';

  @Omitible()
  @IsHexColor({ message: 'El color no es válido.' })
  avatarColor?: string;

  @Omitible()
  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres.' })
  password?: string;

  @Omitible()
  @IsBoolean()
  debeCambiarPassword?: boolean;
}

export class CrearUsuarioDto extends DatosUsuarioDto {
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio.' })
  nombre: string;

  @Transform(recortar)
  @IsEmail({}, { message: 'El correo no es válido.' })
  email: string;

  @IsIn(ROLES, { message: 'El rol no es válido.' })
  rol: RolUsuario;
}

export class ActualizarUsuarioDto extends DatosUsuarioDto {
  @Omitible()
  @Transform(recortar)
  @IsString()
  @IsNotEmpty({ message: 'El nombre es obligatorio.' })
  nombre?: string;

  @Omitible()
  @Transform(recortar)
  @IsEmail({}, { message: 'El correo no es válido.' })
  email?: string;

  @Omitible()
  @IsIn(ROLES, { message: 'El rol no es válido.' })
  rol?: RolUsuario;
}
