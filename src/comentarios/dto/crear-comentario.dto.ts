import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class CrearComentarioDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'El comentario debe ser un texto.' })
  @IsNotEmpty({ message: 'El comentario no puede estar vacío.' })
  @MaxLength(5000, { message: 'El comentario es demasiado largo.' })
  texto: string;

  // IDs de los usuarios mencionados con @Nombre en el texto
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  menciones?: string[];

  // Si es true, además de la notificación se envía un email a los mencionados
  @IsOptional()
  @IsBoolean()
  enviarEmail?: boolean;
}
